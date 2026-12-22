// Kiểm tra toàn bộ dữ liệu JSON: parse được, id duy nhất, đáp án hợp lệ, ảnh tồn tại, roadmap tham chiếu đúng.
// Chạy: npm run validate
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PUB = fileURLToPath(new URL('../public/', import.meta.url))
const DATA = join(PUB, 'data')
const errors = []
const warn = []
const ids = new Map()
const err = (f, m) => errors.push(`${f}: ${m}`)

function read(rel) {
  try { return JSON.parse(readFileSync(join(DATA, rel), 'utf8')) } catch (e) { err(rel, 'JSON lỗi: ' + e.message); return null }
}
function uniq(f, id) {
  if (!id) return err(f, 'thiếu id')
  if (ids.has(id)) err(f, `id trùng "${id}" (đã có ở ${ids.get(id)})`)
  ids.set(id, f)
}
function mcq(f, label, q, n) {
  if (!Array.isArray(q.options)) return err(f, `${label}: thiếu options`)
  if (n && q.options.length !== n) err(f, `${label}: cần ${n} options, có ${q.options.length}`)
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(f, `${label}: answer không hợp lệ (${q.answer})`)
  if (new Set(q.options).size !== q.options.length) warn.push(`${f}: ${label}: options trùng nhau`)
}
function img(f, p) {
  if (p && !existsSync(join(PUB, p))) err(f, `ảnh không tồn tại: ${p}`)
}
function audioRefs(f, obj) {
  // mọi trường *audio* trỏ tới file phải tồn tại
  JSON.stringify(obj, (k, v) => { if (typeof v === 'string' && /audio$/.test(k) && v && !existsSync(join(PUB, v))) err(f, `audio không tồn tại: ${v}`); return v })
}
const files = (d) => (existsSync(join(DATA, d)) ? readdirSync(join(DATA, d)).filter((x) => x.endsWith('.json')) : [])

const words = new Map()
for (const f of files('vocab')) {
  const j = read('vocab/' + f); if (!j) continue
  uniq(f, j.id)
  audioRefs(f, j)
  j.words?.forEach((w, i) => {
    for (const k of ['word', 'meaning_vi', 'example']) if (!w[k]) err(f, `từ #${i} thiếu ${k}`)
    const key = w.word?.toLowerCase()
    if (words.has(key)) warn.push(`từ "${w.word}" lặp ở ${f} và ${words.get(key)}`)
    words.set(key, f)
  })
}
for (const f of files('grammar')) {
  const j = read('grammar/' + f); if (!j) continue
  uniq(f, j.id)
  if (!j.sections?.length) err(f, 'thiếu sections')
  j.exercises?.forEach((e, i) => mcq(f, `bài tập ${i + 1}`, e, 4))
}
function checkListening(f, j) {
  audioRefs(f, j)
  j.items.forEach((it) => {
    uniq(f, it.id)
    if (j.part <= 2) { mcq(f, it.id, it, j.part === 1 ? 4 : 3); if (j.part === 1) img(f, it.image) }
    else {
      if (!it.script?.length) err(f, it.id + ': thiếu script')
      it.questions?.forEach((q, k) => mcq(f, `${it.id} Q${k + 1}`, q, 4))
    }
  })
}
function checkReading(f, j) {
  j.items.forEach((it) => {
    uniq(f, it.id)
    if (j.part === 5) mcq(f, it.id, it, 4)
    else {
      if (!it.passages?.length) err(f, it.id + ': thiếu passages')
      it.questions?.forEach((q, k) => mcq(f, `${it.id} Q${k + 1}`, q, 4))
    }
  })
}
for (const f of files('listening')) { const j = read('listening/' + f); if (j) checkListening(f, j) }
for (const f of files('reading')) { const j = read('reading/' + f); if (j) checkReading(f, j) }
// kho riêng của bài kiểm tra tuần: câu nghe bắt buộc phải có audio
for (const f of files('exam')) {
  const j = read('exam/' + f); if (!j) continue
  if (!['1', '2', '3', '4', '5', '6', '7s', '7m'].includes(j.key)) err(f, `key lạ ${j.key}`)
  if (j.part <= 4) { checkListening(f, j); j.items.forEach((it) => { if (!it.audio) err(f, it.id + ': thiếu audio') }) } else checkReading(f, j)
}
for (const d of ['speaking', 'writing']) {
  for (const f of files(d)) {
    const j = read(`${d}/${f}`); if (!j) continue
    audioRefs(f, j)
    j.items.forEach((it) => { uniq(f, it.id); img(f, it.image) })
  }
}
const realRefs = []
for (const f of files('listening-real')) {
  const j = read('listening-real/' + f); if (!j) continue
  audioRefs(f, j)
  j.items.forEach((it) => { realRefs.push('real/' + it.id); uniq(f, it.id); it.questions?.forEach((q, k) => mcq(f, `${it.id} Q${k + 1}`, q, 4)) })
}
const strat = existsSync(join(DATA, 'strategies.json')) ? read('strategies.json') : null
if (!strat) warn.push('chưa có strategies.json')

// roadmap
const m = read('manifest.json')
const r = read('roadmap.json')
if (m && r) {
  const refs = {
    vocab: new Set(m.vocab.map((x) => x.id)), grammar: new Set(m.grammar.map((x) => x.id)),
    listening: new Set([...m.listening.map((x) => String(x.key)), ...realRefs]), reading: new Set(m.reading.map((x) => x.key)),
    speaking: new Set(m.speaking.map((x) => x.id)), writing: new Set(m.writing.map((x) => x.id)),
    review: null, test: new Set(['mini-lr', 'full-lr', 'full-l', 'full-r', 'sw', 'week']),
  }
  r.weeks.forEach((w) => {
    if (!w.exam || !(w.exam.pass > 0)) return err('roadmap.json', `tuần ${w.week}: thiếu bài kiểm tra`)
    if (!w.days.at(-1).tasks.some((t) => t.ref === 'week' && t.week === w.week)) err('roadmap.json', `tuần ${w.week}: buổi cuối không có bài kiểm tra`)
    Object.keys(w.exam.parts).forEach((k) => { if (!refs.listening.has(k) && !refs.reading.has(k)) err('roadmap.json', `tuần ${w.week}: đề có part lạ ${k}`) })
  })
  r.weeks.forEach((w) => w.days.forEach((d) => d.tasks.forEach((t) => {
    const set = refs[t.type]
    if (t.type === 'review') { if (t.test && !refs.test.has(t.test)) err('roadmap.json', `buổi ${d.day}: không có đề ${t.test}`); if (t.ref && !refs.vocab.has(t.ref)) err('roadmap.json', `buổi ${d.day}: không có vocab ${t.ref}`); return }
    if (!set) return err('roadmap.json', `buổi ${d.day}: loại không rõ ${t.type}`)
    if (!set.has(String(t.ref))) err('roadmap.json', `buổi ${d.day}: không tìm thấy ${t.type} "${t.ref}"`)
  })))
}

warn.slice(0, 30).forEach((w) => console.warn('⚠️ ', w))
if (warn.length > 30) console.warn(`… và ${warn.length - 30} cảnh báo khác`)
if (errors.length) {
  errors.forEach((e) => console.error('❌', e))
  console.error(`\n${errors.length} lỗi.`)
  process.exit(1)
}
console.log(`✅ Dữ liệu hợp lệ: ${ids.size} id, ${words.size} từ vựng, ${warn.length} cảnh báo.`)
