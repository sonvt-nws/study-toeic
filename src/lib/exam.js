/** Ghép đề kiểm tra cuối tuần theo `exam` của từng tuần trong roadmap.json. */
import { loadPartItems, shuffle } from './data'
import { getState, isReserved } from './store'

export const nQ = (e) => (e.item.questions ? e.item.questions.length : 1)
export const answerOf = (e, qi) => (e.item.questions ? e.item.questions[qi].answer : e.item.answer)
export const isL = (part) => /^[1-4]$/.test(String(part))
export const examKey = (week) => `exam-w${week}`

const seenOf = (it) => { const a = getState().answers; return a[it.id] || a[it.id + ':0'] }

/** Thứ tự ưu tiên: câu để dành cho đề → câu chưa làm → câu làm lâu nhất. */
function rank(items, easyFirst) {
  const score = (it) => {
    const a = seenOf(it)
    if (a) return 100 + (a.last || 0) / 1e13
    return (isReserved(it.id) ? 0 : 10) + (easyFirst ? it.level || 1 : 0)
  }
  return shuffle(items).map((it) => [score(it), it]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
}

export async function buildWeekExam(m, exam) {
  const out = { L: [], R: [] }
  for (const [part, n] of Object.entries(exam.parts)) {
    let all
    if (isL(part)) all = await loadPartItems(m, 'listening', part)
    else all = (await Promise.all(m.reading.filter((r) => r.key === part).map((f) => loadPartItems({ reading: [f] }, 'reading', f.part)))).flat()
    if (exam.maxLevel) all = all.filter((i) => (i.level || 1) <= exam.maxLevel)
    let picked
    if (part === '5' && exam.cats) {
      // một nửa là dạng mới học tuần này, còn lại là các dạng đã học trước đó + từ vựng
      const focus = rank(all.filter((i) => exam.focus.includes(i.category)), exam.maxLevel).slice(0, Math.ceil(n / 2))
      const rest = rank(all.filter((i) => exam.cats.includes(i.category) && !focus.includes(i)), exam.maxLevel).slice(0, n - focus.length)
      picked = shuffle([...focus, ...rest])
    } else picked = rank(all, exam.maxLevel).slice(0, n)
    const k = isL(part) ? 'L' : 'R'
    picked.forEach((item) => out[k].push({ kind: k, part: isL(part) ? Number(part) : part, item }))
  }
  return out
}

/** Chấm: { c, n, pct, byPart: {part: {c,n}}, wrong: [...] } — câu bỏ trống tính sai. */
export function grade(sections, ans) {
  const r = { c: 0, n: 0, byPart: {}, wrong: [] }
  for (const k of ['L', 'R']) {
    sections[k].forEach((e, idx) => {
      const a = ans[`${k}-${idx}`] || {}
      const bp = (r.byPart[e.part] = r.byPart[e.part] || { c: 0, n: 0 })
      let bad = false
      for (let qi = 0; qi < nQ(e); qi++) {
        r.n++; bp.n++
        if (a[qi] === answerOf(e, qi)) { r.c++; bp.c++ } else bad = true
      }
      if (bad) r.wrong.push({ kind: k, part: e.part, id: e.item.id, ans: a })
    })
  }
  r.pct = r.n ? Math.floor((r.c / r.n) * 100) : 0
  return r
}
