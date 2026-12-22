/**
 * Đồng bộ tiến độ nhiều thiết bị qua GitHub Gist (bí mật) — không cần server/database.
 * Token (chỉ quyền "gist") lưu trong localStorage của trình duyệt này, không gửi đi đâu khác ngoài api.github.com.
 */
import { getState, replaceState, subscribe } from './store'

const CFG = 'toeic900.sync.v1'
const FILE = 'toeic900-progress.json'
const API = 'https://api.github.com'

export const getCfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {} } catch { return {} } }
const setCfg = (c) => { localStorage.setItem(CFG, JSON.stringify(c)); cfgListeners.forEach((l) => l(c)) }
const cfgListeners = new Set()
export const onCfg = (l) => { cfgListeners.add(l); return () => cfgListeners.delete(l) }

async function gh(path, token, opts = {}) {
  let r
  try {
    r = await fetch(API + path, {
      ...opts,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...(opts.headers || {}) },
    })
  } catch {
    throw new Error('Không kết nối được GitHub (mất mạng?). Tiến độ vẫn lưu trên máy, sẽ đồng bộ lại khi có mạng.')
  }
  if (r.status === 401) throw new Error('Token không hợp lệ hoặc đã hết hạn.')
  if (r.status === 404) throw new Error('Không tìm thấy gist — token có quyền "gist" chưa?')
  if (!r.ok) throw new Error(`GitHub API lỗi ${r.status}`)
  return r.json()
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

async function findOrCreateGist(token) {
  for (let page = 1; page <= 5; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`, token)
    const g = list.find((x) => x.files && x.files[FILE])
    if (g) return g.id
    if (list.length < 100) break
  }
  const g = await gh('/gists', token, {
    method: 'POST',
    body: JSON.stringify({ public: false, description: 'TOEIC 900+ — tiến độ học (tự động)', files: { [FILE]: { content: JSON.stringify(getState()) } } }),
  })
  return g.id
}

async function pull({ token, gistId }) {
  const g = await gh(`/gists/${gistId}`, token)
  const f = g.files?.[FILE]
  if (!f) return null
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
  return JSON.parse(text)
}

async function push({ token, gistId }, data = getState()) {
  await gh(`/gists/${gistId}`, token, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(data) } } }) })
}

let busy = false
let ready = false
export async function syncNow() {
  const cfg = getCfg()
  if (!cfg.token || !cfg.gistId || busy) return
  busy = true
  setCfg({ ...cfg, status: 'syncing', error: null })
  try {
    const merged = merge(getState(), await pull(cfg))
    replaceState(merged)
    await push(cfg, merged)
    ready = true
    setCfg({ ...getCfg(), status: 'ok', last: Date.now(), error: null })
  } catch (e) {
    setCfg({ ...getCfg(), status: 'error', error: e.message })
  } finally {
    busy = false
  }
}

export async function connect(token) {
  token = token.trim()
  const user = await gh('/user', token)
  const gistId = await findOrCreateGist(token)
  setCfg({ token, gistId, login: user.login })
  await syncNow()
}

export function disconnect() {
  localStorage.removeItem(CFG)
  ready = false
  cfgListeners.forEach((l) => l({}))
}

/** Gọi 1 lần khi mở app: kéo về + gộp, rồi tự đẩy lên sau mỗi thay đổi (gom 10 giây). */
let started = false
export function startAutoSync() {
  if (started) return
  started = true
  let timer
  subscribe(() => {
    if (!ready || !getCfg().token) return
    clearTimeout(timer)
    timer = setTimeout(() => push(getCfg()).then(() => setCfg({ ...getCfg(), status: 'ok', last: Date.now() })).catch((e) => setCfg({ ...getCfg(), status: 'error', error: e.message })), 10000)
  })
  document.addEventListener('visibilitychange', () => {
    const cfg = getCfg()
    if (document.visibilityState === 'hidden' && ready && cfg.token) {
      clearTimeout(timer)
      fetch(`${API}/gists/${cfg.gistId}`, { method: 'PATCH', keepalive: true, headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(getState()) } } }) }).catch(() => {})
    } else if (document.visibilityState === 'visible') syncNow()
  })
  syncNow()
}

/** Ghi đè bản trên cloud bằng bản hiện tại (dùng sau khi xóa tiến độ). */
export async function overwriteRemote() {
  const cfg = getCfg()
  if (cfg.token && cfg.gistId) await push(cfg)
}
