import { useSyncExternalStore } from 'react'

/**
 * Toàn bộ tiến độ học lưu trong localStorage (không cần database).
 * Có thể export / import ra file JSON ở trang Cài đặt.
 */
const KEY = 'toeic900.progress.v1'

// ngày theo giờ máy (không phải UTC) — tránh lệch ngày trước 7h sáng ở Việt Nam
export const localDate = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const today = () => localDate()

const DEFAULT = {
  version: 1,
  settings: {
    startDate: today(),
    accent: 'auto', // auto = theo đề, hoặc US/UK/AU/CA
    rate: 0.95,
    dailyNewWords: 30,
    voices: {}, // { US: voiceURI, ... }
  },
  tasks: {}, // "w1d1-0": timestamp
  srs: {}, // "word": { box, due, seen, lapses }
  answers: {}, // itemId: { c: correctCount, w: wrongCount, last: ts, ok: lastWasCorrect }
  lessons: {}, // grammarId: { done: ts, score }
  tests: [], // { id, type, date, raw: {...}, scores: {...} }
  writing: {}, // itemId: { text, ts, self }
  activity: {}, // "YYYY-MM-DD": số hoạt động
  notes: '',
}

let state = load()
const listeners = new Set()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULT)
    const s = JSON.parse(raw)
    return { ...structuredClone(DEFAULT), ...s, settings: { ...DEFAULT.settings, ...(s.settings || {}) } }
  } catch {
    return structuredClone(DEFAULT)
  }
}

function save(touch = true) {
  if (touch) state.updatedAt = Date.now()
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota */ }
  listeners.forEach((l) => l())
}

/** Thay toàn bộ state (dùng khi đồng bộ cloud) — không đổi updatedAt. */
export function replaceState(next) {
  state = { ...structuredClone(DEFAULT), ...next, settings: { ...DEFAULT.settings, ...(next.settings || {}) } }
  save(false)
}

export const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

export function update(fn) {
  const next = structuredClone(state)
  fn(next)
  next.activity[today()] = (next.activity[today()] || 0) + 1
  state = next
  save()
}

export function updateSilent(fn) {
  const next = structuredClone(state)
  fn(next)
  state = next
  save()
}

export const getState = () => state

export function useStore(selector = (s) => s) {
  return selector(useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state))
}

/* ---------- Câu hỏi ---------- */
export function recordAnswer(id, correct) {
  update((s) => {
    const a = s.answers[id] || { c: 0, w: 0 }
    if (correct) a.c++
    else a.w++
    a.ok = correct
    a.last = Date.now()
    s.answers[id] = a
  })
}

/** ~1/3 ngân hàng câu LR để dành thêm cho bài kiểm tra tuần (ngoài kho riêng data/exam): bài luyện chỉ dùng tới khi không còn câu nào khác. */
export function isReserved(id) {
  const k = /^(?:l[1-4]|r5|r6|r7[sm])-(\d+)$/.exec(id)
  return !!k && Number(k[1]) % 3 === 0
}

/** Chọn item để luyện: chưa làm trước, rồi câu sai gần nhất, rồi câu lâu chưa làm; câu để dành cho đề xếp cuối. */
export function pickItems(items, count, { level } = {}) {
  const ans = state.answers
  let pool = level ? items.filter((i) => !i.level || i.level === Number(level)) : items
  const score = (it) => {
    const a = ans[it.id] || (it.questions && ans[it.id + ':0'])
    if (!a) return (isReserved(it.id) ? 3 : 0) + (it.level || 1) * 0.01
    if (a.ok === false) return 1 + (a.last || 0) / 1e14
    return 2 + (a.last || 0) / 1e14
  }
  pool = [...pool].sort((x, y) => score(x) - score(y))
  return count ? pool.slice(0, count) : pool
}

/* ---------- Roadmap ---------- */
export function toggleTask(key) {
  update((s) => {
    if (s.tasks[key]) delete s.tasks[key]
    else s.tasks[key] = Date.now()
  })
}

export function dayIndexFromStart(startDate) {
  const d0 = new Date(startDate + 'T00:00:00')
  const d1 = new Date(today() + 'T00:00:00')
  return Math.floor((d1 - d0) / 86400000) // 0-based
}

export function streak(activity) {
  let n = 0
  const d = new Date()
  if (!activity[localDate(d)]) d.setDate(d.getDate() - 1)
  while (activity[localDate(d)]) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/* ---------- Flashcard SRS (Leitner 6 hộp) ---------- */
const INTERVALS = [0, 1, 2, 4, 8, 16, 32] // ngày theo hộp

export function srsGrade(word, grade) {
  // grade: 0 = quên, 1 = khó, 2 = nhớ, 3 = dễ
  update((s) => {
    const c = s.srs[word] || { box: 0, seen: 0, lapses: 0 }
    c.seen++
    if (grade === 0) { c.box = 1; c.lapses++ }
    else if (grade === 1) c.box = Math.max(1, c.box)
    else if (grade === 2) c.box = Math.min(6, c.box + 1)
    else c.box = Math.min(6, c.box + 2)
    const due = new Date()
    due.setDate(due.getDate() + (grade === 0 ? 0 : INTERVALS[c.box]))
    c.due = due.toISOString().slice(0, 10)
    s.srs[word] = c
  })
}

export const isDue = (c) => c && c.due <= today()
export const isMastered = (c) => c && c.box >= 4

/* ---------- Backup ---------- */
export function exportProgress() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `toeic-progress-${today()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function importProgress(json) {
  const s = typeof json === 'string' ? JSON.parse(json) : json
  if (!s || typeof s !== 'object' || !s.settings) throw new Error('File không hợp lệ')
  state = { ...structuredClone(DEFAULT), ...s }
  save()
}

export function resetProgress() {
  state = structuredClone(DEFAULT)
  save()
}

export { today }
