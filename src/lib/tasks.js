import { useSearchParams } from 'react-router-dom'
import { getState, update } from './store'

export const TYPE_META = {
  vocab: { icon: '📚', label: 'Từ vựng' },
  grammar: { icon: '✏️', label: 'Ngữ pháp' },
  listening: { icon: '🎧', label: 'Listening' },
  reading: { icon: '📖', label: 'Reading' },
  speaking: { icon: '🎤', label: 'Speaking' },
  writing: { icon: '📝', label: 'Writing' },
  review: { icon: '🔁', label: 'Ôn tập' },
  test: { icon: '🏁', label: 'Thi thử' },
}

export const PART_NAMES = {
  listening: { 1: 'Part 1 – Mô tả tranh', 2: 'Part 2 – Hỏi đáp', 3: 'Part 3 – Hội thoại', 4: 'Part 4 – Bài nói ngắn' },
  reading: { 5: 'Part 5 – Điền câu', 6: 'Part 6 – Điền đoạn văn', '7s': 'Part 7 – Đọc đoạn đơn', '7m': 'Part 7 – Đọc nhiều đoạn' },
  speaking: {
    'read-aloud': 'Q1-2 Đọc to đoạn văn', 'describe-picture': 'Q3-4 Mô tả tranh', 'respond-questions': 'Q5-7 Trả lời câu hỏi',
    'respond-info': 'Q8-10 Trả lời dựa trên thông tin', 'express-opinion': 'Q11 Nêu quan điểm',
  },
  writing: { 'picture-sentence': 'Q1-5 Viết câu theo tranh', 'email-response': 'Q6-7 Trả lời email', 'opinion-essay': 'Q8 Bài luận quan điểm' },
  test: { 'mini-lr': 'Mini test LR (50 câu)', 'full-lr': 'Full test LR (200 câu)', sw: 'Thi thử Speaking & Writing' },
}

export const taskKey = (week, day, idx) => `w${week}d${day}-${idx}`

export function taskLink(t, key) {
  const q = new URLSearchParams()
  if (t.count) q.set('count', t.count)
  if (t.level) q.set('level', t.level)
  if (key) q.set('task', key)
  const qs = q.toString() ? '?' + q.toString() : ''
  switch (t.type) {
    case 'vocab': return `/vocab/${t.ref}${qs}`
    case 'grammar': return `/grammar/${t.ref}${qs}`
    case 'listening': return `/listening/${t.ref}${qs}`
    case 'reading': return `/reading/${t.ref}${qs}`
    case 'speaking': return `/speaking/${t.ref}${qs}`
    case 'writing': return `/writing/${t.ref}${qs}`
    case 'review': {
      if (!t.ref) return `/vocab/review${qs}`
      q.set('mode', 'quiz')
      return `/vocab/${t.ref}?${q.toString()}`
    }
    case 'test': return `/test/${t.ref}${qs}`
    default: return '/'
  }
}

export function taskLabel(t, manifest) {
  if (t.label_vi) return t.label_vi
  const n = t.count ? ` · ${t.count} ${t.type === 'listening' && (t.ref === '3' || t.ref === '4') ? 'bài' : t.type === 'reading' && t.ref !== '5' ? 'bài' : 'câu'}` : ''
  if (t.type === 'vocab') {
    const v = manifest?.vocab?.find((x) => x.id === t.ref)
    return `Học từ vựng: ${v ? v.title_vi : t.ref}`
  }
  if (t.type === 'grammar') {
    const g = manifest?.grammar?.find((x) => x.id === t.ref)
    return `Ngữ pháp: ${g ? g.title_vi : t.ref}`
  }
  return (PART_NAMES[t.type]?.[t.ref] || t.ref) + n
}

/** Dùng trong trang luyện tập: ?task=w1d1-0 → khi xong gọi complete() để tick roadmap. */
export function useTask() {
  const [sp] = useSearchParams()
  const key = sp.get('task')
  return {
    key,
    count: Number(sp.get('count')) || 0,
    level: sp.get('level') || '',
    complete() {
      if (key && !getState().tasks[key]) update((s) => { s.tasks[key] = Date.now() })
    },
  }
}
