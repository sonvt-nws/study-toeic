/** Ghép đề kiểm tra cuối tuần theo `exam` của từng tuần trong roadmap.json. */
import { loadMany, shuffle } from './data'
import { getState, isReserved } from './store'

export const nQ = (e) => (e.item.questions ? e.item.questions.length : 1)
export const answerOf = (e, qi) => (e.item.questions ? e.item.questions[qi].answer : e.item.answer)
export const isL = (part) => /^[1-4]$/.test(String(part))
export const examKey = (week) => `exam-w${week}`

const seenOf = (it) => { const a = getState().answers; return a[it.id] || a[it.id + ':0'] }

/** Mọi item của một part: kho riêng của đề (data/exam, đánh dấu _exam) + ngân hàng luyện tập. */
export async function loadAllItems(m, part) {
  const key = String(part)
  const files = [...(m.exam || []).filter((f) => f.key === key).map((f) => [f.file, true]), ...m[isL(key) ? 'listening' : 'reading'].filter((f) => f.key === key).map((f) => [f.file, false])]
  const js = await loadMany(files.map((f) => f[0]))
  return js.flatMap((j, i) => j.items.map((it) => ({ ...it, _exam: files[i][1] })))
}

/** Thứ tự ưu tiên: kho riêng của đề → câu để dành → câu chưa làm → câu làm lâu nhất. */
function rank(items, easyFirst) {
  const score = (it) => {
    const a = seenOf(it)
    if (a) return 100 + (a.last || 0) / 1e13
    return (it._exam ? 0 : isReserved(it.id) ? 10 : 20) + (easyFirst ? it.level || 1 : 0)
  }
  return shuffle(items).map((it) => [score(it), it]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
}

/** Kho riêng có hạn: mỗi đề chỉ lấy phần của mình để các tuần sau vẫn còn câu mới. Phần còn lại lấy từ câu để dành. */
function ration(ranked, n, demand) {
  const fresh = ranked.filter((i) => i._exam && !seenOf(i))
  const quota = Math.min(n, Math.ceil((fresh.length * n) / Math.max(demand, n)))
  const own = new Set(fresh.slice(0, quota))
  const tier = (i) => (seenOf(i) ? 3 : i._exam ? 1 : isReserved(i.id) ? 0 : 2) // sort ổn định nên vẫn giữ thứ tự của rank()
  const rest = ranked.filter((i) => !own.has(i)).sort((a, b) => tier(a) - tier(b))
  return shuffle([...own, ...rest.slice(0, n - own.size)])
}

/** upcoming: `exam` của tuần này và các tuần sau (để chia kho riêng). */
export async function buildWeekExam(m, exam, upcoming = [exam]) {
  const out = { L: [], R: [] }
  for (const [part, n] of Object.entries(exam.parts)) {
    let all = await loadAllItems(m, part)
    if (exam.maxLevel) all = all.filter((i) => (i.level || 1) <= exam.maxLevel)
    let picked
    if (part === '5' && exam.cats) {
      // một nửa là dạng mới học tuần này, còn lại là các dạng đã học trước đó + từ vựng
      const focus = rank(all.filter((i) => exam.focus.includes(i.category)), exam.maxLevel).slice(0, Math.ceil(n / 2))
      const rest = rank(all.filter((i) => exam.cats.includes(i.category) && !focus.includes(i)), exam.maxLevel).slice(0, n - focus.length)
      picked = shuffle([...focus, ...rest])
    } else picked = ration(rank(all, exam.maxLevel), n, upcoming.reduce((a, e) => a + (part === '5' && e.cats ? 0 : e.parts[part] || 0), 0))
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
