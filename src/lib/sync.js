/**
 * Đồng bộ tiến độ học nhiều thiết bị qua API riêng trên Vercel (thư mục sync-api/, lưu vào Vercel Blob
 * private + mã hoá). Chỉ đồng bộ tiến độ học. Địa chỉ API và khoá lưu trong localStorage của trình duyệt này
 * và chỉ gửi tới đúng API đó.
 */
import { getState, replaceState, subscribe } from './store'

const CFG = 'toeic900.sync.v2'
const PUSH_DELAY = 5 * 60 * 1000 // gom thay đổi 5 phút/lần (gói Blob miễn phí: 2.000 lượt ghi/tháng)
const PULL_MIN_GAP = 60 * 1000 // tải về tối đa 1 lần/phút khi chuyển qua lại tab

export const getCfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {} } catch { return {} } }
const cfgListeners = new Set()
const setCfg = (c) => { localStorage.setItem(CFG, JSON.stringify(c)); cfgListeners.forEach((l) => l(c)) }
export const onCfg = (l) => { cfgListeners.add(l); return () => cfgListeners.delete(l) }
export const connected = (cfg = getCfg()) => !!(cfg.url && cfg.secret)
const endpoint = (cfg) => cfg.url + '/api/progress'
const headers = (cfg) => ({ Authorization: `Bearer ${cfg.secret}`, 'Content-Type': 'application/json' })

async function api(cfg, method, body) {
  let r
  try {
    r = await fetch(endpoint(cfg), { method, headers: headers(cfg), body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new Error('Không kết nối được API (mất mạng, sai địa chỉ, hoặc trang này chưa có trong ALLOWED_ORIGINS). Tiến độ vẫn lưu trên máy.')
  }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Máy chủ lỗi ${r.status}`)
  return j
}

/* ---------- Gộp hai bản tiến độ: không mất dữ liệu của máy nào ---------- */
const newer = (a, b, key) => ((b?.[key] || 0) > (a?.[key] || 0) ? b : a)
function mergeMap(a = {}, b = {}, pick) {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? pick(out[k], v) : v
  return out
}
export function merge(local, remote) {
  if (!remote) return local
  const base = (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local
  return {
    ...base,
    settings: base.settings,
    tasks: mergeMap(local.tasks, remote.tasks, (x, y) => Math.min(x, y)),
    answers: mergeMap(local.answers, remote.answers, (x, y) => newer(x, y, 'last')),
    srs: mergeMap(local.srs, remote.srs, (x, y) => ((y.seen || 0) > (x.seen || 0) ? y : x)),
    lessons: mergeMap(local.lessons, remote.lessons, (x, y) => newer(x, y, 'done')),
    writing: mergeMap(local.writing, remote.writing, (x, y) => newer(x, y, 'ts')),
    activity: mergeMap(local.activity, remote.activity, (x, y) => Math.max(x, y)),
    tests: [...new Map([...(remote.tests || []), ...(local.tests || [])].map((t) => [t.id || t.date, t])).values()].sort((x, y) => (x.date > y.date ? 1 : -1)),
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  }
}

let busy = false
let ready = false
let lastPull = 0
export async function syncNow() {
  const cfg = getCfg()
  if (!connected(cfg) || busy) return
  busy = true
  setCfg({ ...cfg, status: 'syncing', error: null })
  try {
    lastPull = Date.now()
    const { data } = await api(cfg, 'GET')
    const merged = merge(getState(), data)
    replaceState(merged)
    // chỉ ghi khi bản gộp khác bản trên server (tiết kiệm lượt ghi)
    if (!data || JSON.stringify(merged) !== JSON.stringify(data)) await api(cfg, 'PUT', merged)
    ready = true
    setCfg({ ...getCfg(), status: 'ok', last: Date.now(), error: null })
  } catch (e) {
    setCfg({ ...getCfg(), status: 'error', error: e.message })
  } finally {
    busy = false
  }
}

export async function connect(url, secret) {
  url = url.trim().replace(/\/+$/, '')
  if (!/^https:\/\/|^http:\/\/localhost/.test(url)) throw new Error('Địa chỉ phải bắt đầu bằng https://')
  const cfg = { url, secret: secret.trim() }
  await api(cfg, 'GET') // kiểm tra địa chỉ + khoá
  setCfg({ ...cfg, host: new URL(url).host })
  await syncNow()
}

export function disconnect() {
  localStorage.removeItem(CFG)
  ready = false
  cfgListeners.forEach((l) => l({}))
}

/** Ghi đè bản trên server bằng bản hiện tại (dùng sau khi xoá tiến độ). */
export async function overwriteRemote() {
  const cfg = getCfg()
  if (connected(cfg)) await api(cfg, 'PUT', getState())
}

/** Gọi 1 lần khi mở app: tải về + gộp, rồi tự lưu lên sau thay đổi, khi rời trang, và tải lại khi quay lại. */
let started = false
export function startAutoSync() {
  if (started) return
  started = true
  localStorage.removeItem('toeic900.sync.v1') // cấu hình GitHub Gist cũ (không còn dùng)
  let timer = null
  const pushNow = () => {
    clearTimeout(timer); timer = null
    return api(getCfg(), 'PUT', getState())
      .then(() => setCfg({ ...getCfg(), status: 'ok', last: Date.now(), error: null }))
      .catch((e) => setCfg({ ...getCfg(), status: 'error', error: e.message }))
  }
  subscribe(() => {
    if (busy || !ready || !connected() || timer) return
    timer = setTimeout(pushNow, PUSH_DELAY)
  })
  document.addEventListener('visibilitychange', () => {
    const cfg = getCfg()
    if (!connected(cfg)) return
    if (document.visibilityState === 'hidden') {
      if (!ready || !timer) return // không có thay đổi chưa lưu
      clearTimeout(timer); timer = null
      const body = JSON.stringify(getState())
      // keepalive giúp request chạy tiếp khi đóng tab, nhưng chỉ cho body < 64 KB
      fetch(endpoint(cfg), { method: 'PUT', headers: headers(cfg), body, keepalive: body.length < 60000 }).catch(() => {})
    } else if (Date.now() - lastPull > PULL_MIN_GAP) {
      syncNow()
    }
  })
  syncNow()
}
