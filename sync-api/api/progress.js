/**
 * API lưu tiến độ học (chỉ tiến độ, không gì khác) vào Vercel Blob.
 *
 *   GET  /api/progress  → { data, updatedAt }   (data = null nếu chưa có)
 *   PUT  /api/progress  ← body: JSON tiến độ   → { ok, updatedAt }
 *
 * Bảo mật (nhiều lớp):
 *  1. Bắt buộc header  Authorization: Bearer <SYNC_SECRET>  — so sánh hằng thời gian, sai thì chờ 1 giây.
 *  2. Blob lưu ở chế độ PRIVATE (hoặc Public với tên file không đoán được) và nội dung được MÃ HOÁ AES-256-GCM
 *     bằng khoá dẫn xuất từ SYNC_SECRET → kể cả lộ file blob cũng không đọc được.
 *  3. BLOB_READ_WRITE_TOKEN chỉ nằm trong biến môi trường Vercel, không bao giờ gửi ra trình duyệt.
 *  4. CORS chỉ cho phép các origin trong ALLOWED_ORIGINS; giới hạn kích thước 2 MB; kiểm tra định dạng.
 *
 * Biến môi trường:
 *  SYNC_SECRET            (bắt buộc) chuỗi ngẫu nhiên ≥ 32 ký tự (tạo bằng: openssl rand -hex 32)
 *  BLOB_READ_WRITE_TOKEN  (Vercel tự thêm khi nối Blob store vào project)
 *  ALLOWED_ORIGINS        (tuỳ chọn) mặc định "https://sonvt-nws.github.io,http://localhost:5179"
 *  BLOB_ACCESS            (tuỳ chọn) "private" (mặc định) hoặc "public" nếu Blob store của bạn là loại Public.
 *                         Với store Public, tên file là chuỗi băm từ SYNC_SECRET (không đoán được) và nội dung vẫn mã hoá.
 */
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import { get, put } from '@vercel/blob'

const MAX_BYTES = 2 * 1024 * 1024
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://sonvt-nws.github.io,http://localhost:5179')
  .split(',').map((s) => s.trim()).filter(Boolean)
const SECRET = process.env.SYNC_SECRET || ''
const ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private'
// tên file không đoán được (quan trọng khi store là Public)
const PATHNAME = 'toeic900/' + createHash('sha256').update('toeic900-path:' + SECRET).digest('hex').slice(0, 32) + '.enc'

/* ---------- mã hoá ---------- */
const KEY = SECRET.length >= 32 ? Buffer.from(hkdfSync('sha256', SECRET, 'toeic900-salt', 'toeic900-progress-v1', 32)) : null
function encrypt(obj) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', KEY, iv)
  const body = Buffer.concat([c.update(gzipSync(JSON.stringify(obj))), c.final()])
  return Buffer.concat([Buffer.from('T9v1'), iv, c.getAuthTag(), body]) // magic | iv(12) | tag(16) | data
}
function decrypt(buf) {
  if (buf.subarray(0, 4).toString() !== 'T9v1') throw new Error('bad format')
  const d = createDecipheriv('aes-256-gcm', KEY, buf.subarray(4, 16))
  d.setAuthTag(buf.subarray(16, 32))
  return JSON.parse(gunzipSync(Buffer.concat([d.update(buf.subarray(32)), d.final()])).toString())
}

/* ---------- xác thực ---------- */
const sha = (s) => createHash('sha256').update(String(s)).digest()
function secretOk(header) {
  const m = /^Bearer (.+)$/.exec(header || '')
  return !!(m && KEY && timingSafeEqual(sha(m[1]), sha(SECRET)))
}

function cors(req, res) {
  const origin = req.headers.origin
  const ok = !origin || ORIGINS.includes(origin)
  if (origin && ok) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Max-Age', '86400')
  }
  return ok
}

async function readStream(stream) {
  const chunks = []
  for await (const c of stream) chunks.push(Buffer.from(c))
  return Buffer.concat(chunks)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const allowed = cors(req, res)
  if (req.method === 'OPTIONS') return res.status(allowed ? 204 : 403).end()
  if (!allowed) return res.status(403).json({ error: 'Origin không được phép.' })
  if (!KEY || !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(500).json({ error: 'Server chưa cấu hình: thiếu SYNC_SECRET (≥ 32 ký tự) hoặc chưa nối Blob store.' })
  }
  if (!secretOk(req.headers.authorization)) {
    await new Promise((r) => setTimeout(r, 1000)) // làm chậm dò khoá
    return res.status(401).json({ error: 'Khoá đồng bộ không đúng.' })
  }

  try {
    if (req.method === 'GET') {
      const r = await get(PATHNAME, { access: ACCESS, useCache: false })
      if (!r || !r.stream) return res.status(200).json({ data: null, updatedAt: 0 })
      const data = decrypt(await readStream(r.stream))
      return res.status(200).json({ data, updatedAt: data.updatedAt || 0 })
    }

    if (req.method === 'PUT') {
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? null)
      if (Buffer.byteLength(body) > MAX_BYTES) return res.status(413).json({ error: 'Dữ liệu quá lớn.' })
      let data
      try { data = JSON.parse(body) } catch { return res.status(400).json({ error: 'JSON không hợp lệ.' }) }
      if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.answers !== 'object') {
        return res.status(400).json({ error: 'Không phải dữ liệu tiến độ TOEIC 900+.' })
      }
      await put(PATHNAME, encrypt(data), {
        access: ACCESS, addRandomSuffix: false, allowOverwrite: true, contentType: 'application/octet-stream',
        cacheControlMaxAge: 60,
      })
      return res.status(200).json({ ok: true, updatedAt: data.updatedAt || 0 })
    }

    res.setHeader('Allow', 'GET, PUT, OPTIONS')
    return res.status(405).json({ error: 'Method không hỗ trợ.' })
  } catch (e) {
    console.error('blob error', e?.name, e?.message)
    return res.status(502).json({ error: 'Lỗi đọc/ghi Blob.' })
  }
}
