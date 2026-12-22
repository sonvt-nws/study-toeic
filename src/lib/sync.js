/**
 * Đồng bộ tiến độ học nhiều thiết bị qua GitHub Gist bí mật — không cần server/database.
 * Chỉ lưu tiến độ học (1 file JSON). Token (chỉ quyền "gist") lưu trong localStorage của trình duyệt này
 * và chỉ gửi tới api.github.com.
 */
import { getState, replaceState, subscribe } from './store'

const CFG = 'toeic900.sync.v3'
const FILE = 'toeic900-progress.json'
const API = 'https://api.github.com'
const PUSH_DELAY = 20000 // gom thay đổi 20 giây rồi mới lưu
const PULL_MIN_GAP = 30000 // khi quay lại tab, tải về tối đa 1 lần/30 giây

export const getCfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {} } catch { return {} } }
const cfgListeners = new Set()
const setCfg = (c) => { localStorage.setItem(CFG, JSON.stringify(c)); cfgListeners.forEach((l) => l(c)) }
export const onCfg = (l) => { cfgListeners.add(l); return () => cfgListeners.delete(l) }
export const connected = (cfg = getCfg()) => !!(cfg.token && cfg.gistId)

async function gh(path, token, opts = {}) {
  let r
  try {
    r = await fetch(API + path, {
      cache: 'no-store',
      ...opts,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...(opts.headers || {}) },
    })
  } catch {
    throw new Error('Không kết nối được GitHub (mất mạng?). Tiến độ vẫn lưu trên máy, sẽ đồng bộ lại khi có mạng.')
  }
  if (r.status === 401) throw new Error('Token không hợp lệ hoặc đã hết hạn — tạo token mới và kết nối lại.')
  if (r.status === 403 || r.status === 404) throw new Error('Token chưa có quyền "gist" (khi tạo token nhớ tick ô gist).')
  if (!r.ok) throw new Error(`GitHub lỗi ${r.status}`)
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

/* ---------- Gist ---------- */
async function findOrCreateGist(token) {
  for (let page = 1; page <= 5; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`, token)
    const g = list.find((x) => x.files && x.files[FILE])
    if (g) return g.id
    if (list.length < 100) break
  }
  const g = await gh('/gists', token, {
    method: 'POST',
    body: JSON.stringify({ public: false, description: 'TOEIC 900+ — tiến độ học (tự động, đừng xoá)', files: { [FILE]: { content: JSON.stringify(getState()) } } }),
  })
  return g.id
}
async function pull({ token, gistId }) {
  const g = await gh(`/gists/${gistId}`, token)
  const f = g.files?.[FILE]
  if (!f) return null
  const text = f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content
  return JSON.parse(text)
}
const patchBody = (data) => JSON.stringify({ files: { [FILE]: { content: JSON.stringify(data) } } })
async function push({ token, gistId }, data = getState()) {
  await gh(`/gists/${gistId}`, token, { method: 'PATCH', body: patchBody(data) })
}

/* ---------- Đồng bộ ---------- */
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
    const remote = await pull(cfg)
    const merged = merge(getState(), remote)
    replaceState(merged)
    if (!remote || JSON.stringify(merged) !== JSON.stringify(remote)) await push(cfg, merged)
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

/** Ghi đè bản trên gist bằng bản hiện tại (dùng sau khi xoá tiến độ). */
export async function overwriteRemote() {
  const cfg = getCfg()
  if (connected(cfg)) await push(cfg)
}

/** Gọi 1 lần khi mở app: tải về + gộp, tự lưu sau khi học, khi rời tab, và tải lại khi quay lại. */
let started = false
export function startAutoSync() {
  if (started) return
  started = true
  ;['toeic900.sync.v1', 'toeic900.sync.v2'].forEach((k) => localStorage.removeItem(k)) // cấu hình cũ
  let timer = null
  const pushNow = () => {
    clearTimeout(timer); timer = null
    return push(getCfg())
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
      const body = patchBody(getState())
      // keepalive giúp request chạy tiếp khi đóng tab (chỉ áp dụng cho body < 64 KB)
      fetch(`${API}/gists/${cfg.gistId}`, { method: 'PATCH', keepalive: body.length < 60000, headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' }, body }).catch(() => {})
    } else if (Date.now() - lastPull > PULL_MIN_GAP) {
      syncNow()
    }
  })
  syncNow()
}
