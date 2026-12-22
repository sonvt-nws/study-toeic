// Quét public/data/* và sinh public/data/manifest.json (danh mục file cho app).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../public/data/', import.meta.url))
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'))
const list = (dir) => (existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.json')).sort() : [])

const m = { generated: new Date().toISOString(), vocab: [], grammar: [], listening: [], reading: [], speaking: [], writing: [], exam: [] }

for (const f of list('vocab')) {
  const j = read('vocab/' + f)
  m.vocab.push({ id: j.id, file: 'vocab/' + f, title: j.title, title_vi: j.title_vi, level: j.level, count: j.words.length })
}
for (const f of list('grammar')) {
  const j = read('grammar/' + f)
  m.grammar.push({ id: j.id, file: 'grammar/' + f, title: j.title, title_vi: j.title_vi, level: j.level, summary_vi: j.summary_vi, exercises: j.exercises?.length || 0 })
}
for (const f of list('listening')) {
  const j = read('listening/' + f)
  m.listening.push({ part: j.part, key: String(j.part), file: 'listening/' + f, title: j.title, title_vi: j.title_vi, count: j.items.length })
}
for (const f of list('reading')) {
  const j = read('reading/' + f)
  const key = j.part === 7 ? (f.includes('multi') ? '7m' : '7s') : String(j.part)
  m.reading.push({ part: j.part, key, set: j.set, file: 'reading/' + f, title: j.title, title_vi: j.title_vi, count: j.items.length,
    questions: j.items.reduce((a, it) => a + (it.questions ? it.questions.length : 1), 0) })
}
for (const skill of ['speaking', 'writing']) {
  for (const f of list(skill)) {
    const j = read(skill + '/' + f)
    m[skill].push({ id: j.id, file: skill + '/' + f, title: j.title, title_vi: j.title_vi, questions: j.questions, count: j.items.length })
  }
}
// kho riêng cho bài kiểm tra tuần: không xuất hiện trong bài luyện tập hay thi thử
for (const f of list('exam')) {
  const j = read('exam/' + f)
  m.exam.push({ part: j.part, key: j.key, file: 'exam/' + f, count: j.items.length, questions: j.items.reduce((a, it) => a + (it.questions?.length || 1), 0) })
}
m.listening.sort((a, b) => a.part - b.part)
m.reading.sort((a, b) => a.key.localeCompare(b.key) || (a.set || 0) - (b.set || 0))
const ORDER = ['read-aloud', 'describe-picture', 'respond-questions', 'respond-info', 'express-opinion', 'picture-sentence', 'email-response', 'opinion-essay']
for (const s of ['speaking', 'writing']) m[s].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
writeFileSync(join(ROOT, 'manifest.json'), JSON.stringify(m, null, 2))
const c = (k) => m[k].reduce((a, x) => a + (x.count || 0), 0)
console.log(`manifest.json: ${m.vocab.length} chủ đề (${c('vocab')} từ), ${m.grammar.length} bài ngữ pháp, listening ${c('listening')} item, reading ${c('reading')} item, speaking ${c('speaking')}, writing ${c('writing')}, đề kiểm tra ${m.exam.reduce((a, x) => a + x.questions, 0)} câu`)
