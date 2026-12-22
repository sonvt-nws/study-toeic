// Sinh public/data/roadmap.json — lộ trình ~8 tháng (34 tuần · 238 buổi), mỗi buổi 30–60 phút,
// từ mất gốc đến 900+ (LR) & 180+ (SW). Tiến độ tính theo BUỔI đã học, không theo ngày lịch:
// hôm nào rảnh học vượt nhiều buổi, hôm nào bận nghỉ — lộ trình chỉ chờ bạn.
// Chạy: node tools/build-roadmap.mjs  (tự chạy trong `npm run build`)
import { writeFileSync } from 'node:fs'

const pad = (n) => String(n).padStart(2, '0')
const V = (n) => 'v' + pad(n)
const G = (n) => 'g' + pad(n)
const WEEKS = 34
const VOCAB_TOPICS = 40
const GRAMMAR = 24

const PHASES = {
  1: { name: 'Giai đoạn 1 · Xây nền (Tuần 1–8)', goal: 'Từ loại, các thì, cấu trúc câu; ~400 từ vựng nền tảng; làm quen Part 1, 2, 5; đọc to để luyện phát âm.' },
  2: { name: 'Giai đoạn 2 · Kỹ năng LR (Tuần 9–18)', goal: 'Học hết ngữ pháp TOEIC; làm quen Part 3, 4, 6, 7; Speaking/Writing theo khung mẫu. Mục tiêu ~600–700.' },
  3: { name: 'Giai đoạn 3 · Nâng cao & SW (Tuần 19–27)', goal: 'Từ vựng nâng cao, đọc nhiều đoạn, bẫy Part 5; Speaking Q8–11, viết email và bài luận. Mục tiêu ~800.' },
  4: { name: 'Giai đoạn 4 · Luyện đề (Tuần 28–34)', goal: 'Mỗi tuần 1 đề Listening + 1 đề Reading có bấm giờ, chữa kỹ câu sai, luyện phần yếu. Mục tiêu 900+ LR, 180+ SW.' },
}
const phaseOf = (w) => (w <= 8 ? 1 : w <= 18 ? 2 : w <= 27 ? 3 : 4)

const L = (ref, count) => ({ type: 'listening', ref, count })
const R = (ref, count) => ({ type: 'reading', ref, count })
const S = (ref, count = 1) => ({ type: 'speaking', ref, count })
const W = (ref, count = 1) => ({ type: 'writing', ref, count })
const FLASH = { type: 'review', label_vi: 'Ôn flashcard đến hạn (~5–10 phút)' }

// Bài luyện ngắn (~10 phút) xoay vòng theo giai đoạn
const SMALL = {
  a: [L('1', 3), R('5', 5), L('2', 5), R('5', 5)], // tuần 1–4
  b: [L('2', 6), R('5', 6), L('3', 1), R('5', 6)], // tuần 5–8
  2: [L('3', 1), R('5', 8), L('4', 1), R('7s', 1), L('2', 8), R('6', 1)],
  3: [L('3', 2), R('7m', 1), L('4', 2), R('5', 10), R('7s', 2), R('6', 2)],
}
const smallSet = (w) => (w <= 4 ? SMALL.a : w <= 8 ? SMALL.b : SMALL[phaseOf(w)])
const rot = {}
const nextSmall = (w) => { const set = smallSet(w); const k = set === SMALL.a ? 'a' : set === SMALL.b ? 'b' : phaseOf(w); rot[k] = (rot[k] || 0) + 1; return set[(rot[k] - 1) % set.length] }

// Speaking/Writing theo tuần: [buổi nói, buổi viết]
function sw(w) {
  if (w <= 6) return [S('read-aloud'), S('read-aloud')]
  if (w <= 10) return [S('describe-picture'), W('picture-sentence', 5)]
  if (w <= 14) return [S('respond-questions'), W('email-response')]
  if (w <= 18) return [S('respond-info'), W('email-response')]
  return [S('express-opinion'), W('opinion-essay')]
}

const WEEK_TITLES = {
  1: 'Từ loại & cấu trúc câu', 2: 'Thì hiện tại & quá khứ', 3: 'Thì hoàn thành & tương lai', 4: 'Hòa hợp chủ–vị, danh từ & mạo từ',
  5: 'Đại từ, tính từ & trạng từ', 6: 'So sánh & giới từ', 7: 'Liên từ & câu bị động', 8: 'V-ing/To V & phân từ',
  9: 'Mệnh đề quan hệ & danh ngữ', 10: 'Câu điều kiện & giả định', 11: 'Động từ khuyết thiếu & từ loại Part 5', 12: 'Đảo ngữ & từ chỉ lượng',
}
const weekTitle = (w) => WEEK_TITLES[w] || { 2: 'Luyện kỹ năng LR', 3: 'Nâng cao & Speaking/Writing', 4: `Luyện đề #${w - 27}` }[phaseOf(w)]

// Ước lượng phút cho mỗi nhiệm vụ — dùng để giữ mỗi buổi trong khoảng 30–60 phút
export function minutes(t) {
  switch (t.type) {
    case 'vocab': return 12
    case 'grammar': return 22
    case 'review': return t.label_vi?.startsWith('Chữa') ? 25 : 7
    case 'speaking': return 12
    case 'writing': return t.ref === 'opinion-essay' ? 30 : t.ref === 'email-response' ? 15 : 12
    case 'test': return { 'full-l': 45, 'full-r': 75, sw: 80 }[t.ref] || 40
    case 'listening': return t.ref.startsWith('real') ? 12 : t.ref === '1' ? t.count * 1.2 : t.ref === '2' ? t.count : t.count * 5
    case 'reading': return t.ref === '5' ? t.count : t.ref === '6' ? t.count * 8 : t.ref === '7s' ? t.count * 7 : t.count * 12
    default: return 10
  }
}
const total = (tasks) => Math.round(tasks.reduce((a, t) => a + minutes(t), 0))

let day = 0
let voa = 0 // mỗi tuần lẻ 1 bài VOA khác nhau
let vocabPart = 0 // 0..119 (40 chủ đề × 3 phần)
const nextVocab = () => {
  if (vocabPart >= VOCAB_TOPICS * 3) return null
  const t = { type: 'vocab', ref: V(Math.floor(vocabPart / 3) + 1), part: (vocabPart % 3) + 1 }
  vocabPart++
  return t
}

const weeks = []
for (let w = 1; w <= WEEKS; w++) {
  const phase = phaseOf(w)
  const days = []
  const gA = 2 * w - 1, gB = 2 * w // 2 bài ngữ pháp mỗi tuần, tuần 1–12
  const hasGrammar = gB <= GRAMMAR
  const [speak, write] = sw(w)
  for (let d = 1; d <= 7; d++) {
    day++
    let tasks = []
    let title
    if (phase === 4) {
      const n = w - 27 // đề số n
      tasks = {
        1: [{ type: 'test', ref: 'full-l', label_vi: `Đề Listening #${n} – 100 câu, bấm giờ 45 phút` }],
        2: [{ type: 'review', test: 'full-l', label_vi: 'Chữa đề Listening: nghe lại từng câu sai, đọc transcript' }, FLASH],
        3: [R('7m', 2), R('7s', 2), FLASH],
        4: [R('5', 20), R('6', 2), S('express-opinion')],
        5: [{ type: 'test', ref: 'full-r', label_vi: `Đề Reading #${n} – 100 câu, bấm giờ 75 phút (buổi dài nhất tuần)` }],
        6: [{ type: 'review', test: 'full-r', label_vi: 'Chữa đề Reading: ghi lại từ mới & lý do sai' }, L('3', 2), L('4', 2)],
        7: w === 31 || w === WEEKS
          ? [{ type: 'test', ref: 'sw', label_vi: 'Thi thử Speaking & Writing (~80 phút, chia 2 lần cũng được)' }]
          : [S('respond-info'), W(w % 2 ? 'opinion-essay' : 'email-response'), FLASH],
      }[d]
      title = { 1: 'Đề Listening', 2: 'Chữa đề Listening', 3: 'Đọc Part 7', 4: 'Part 5–6 & nói', 5: 'Đề Reading', 6: 'Chữa đề Reading', 7: w === 31 || w === WEEKS ? 'Thi thử SW' : 'Speaking & Writing' }[d]
    } else if (d === 7) {
      tasks.push(FLASH)
      if (w % 2 === 0) { tasks.push({ type: 'test', ref: 'mini-lr', label_vi: 'Mini test LR ~50 câu (40 phút) – đo tiến bộ' }); title = 'Mini test 2 tuần' }
      else { tasks.push({ type: 'listening', ref: `real/voa-${String(++voa).padStart(3, '0')}` }); tasks.push(phase === 1 ? S('read-aloud') : speak); title = 'Ôn nhẹ cuối tuần' }
    } else if (d === 6) {
      // buổi Speaking/Writing, không học từ mới
      tasks.push(FLASH, speak, write)
      title = 'Speaking & Writing'
    } else {
      const v = nextVocab()
      if (v) tasks.push(v)
      else tasks.push(FLASH)
      if (hasGrammar && d <= 4) {
        const g = d <= 2 ? gA : gB
        const redo = d % 2 === 0
        tasks.push({ type: 'grammar', ref: G(g), ...(redo ? { label_vi: `Làm lại bài tập ngữ pháp ${G(g)} (mục tiêu ≥ 13/15)` } : {}) })
        if (redo) tasks.push(FLASH)
        tasks.push(nextSmall(w))
        title = redo ? 'Củng cố ngữ pháp' : 'Bài ngữ pháp mới'
      } else {
        tasks.push(nextSmall(w))
        tasks.push(nextSmall(w))
        if (phase >= 2 && d === 3) tasks.push(speak)
        if (v && d % 2 === 0) tasks.push(FLASH)
        title = 'Luyện kỹ năng'
      }
    }
    if (phase < 4) while (total(tasks) < 30) tasks.push(nextSmall(w)) // buổi nhẹ → thêm 1 bài luyện ngắn
    days.push({ day, title_vi: title, minutes: total(tasks), tasks: tasks.map((t) => JSON.parse(JSON.stringify(t))) })
  }
  weeks.push({ week: w, phase, phase_vi: PHASES[phase].name, title_vi: weekTitle(w), goal_vi: PHASES[phase].goal, days })
}
if (vocabPart < VOCAB_TOPICS * 3) throw new Error(`Chưa xếp hết từ vựng: ${vocabPart}/${VOCAB_TOPICS * 3}`)

const roadmap = {
  title_vi: `Lộ trình ~8 tháng (${WEEKS} tuần · ${day} buổi): mất gốc → TOEIC 900+ (LR) & 180+ (SW)`,
  intro_vi: 'Mỗi buổi 30–60 phút. Tiến độ tính theo buổi, không theo ngày: rảnh thì học vượt nhiều buổi, bận thì nghỉ — mở lại là học tiếp đúng buổi đang dở. Mỗi buổi ~10 từ mới; buổi thứ 7 của mỗi tuần là buổi ôn nhẹ / mini test. Bấm vào nhiệm vụ để làm — làm xong tự động đánh dấu.',
  totalDays: day,
  phases: PHASES,
  weeks,
}
writeFileSync(new URL('../public/data/roadmap.json', import.meta.url), JSON.stringify(roadmap, null, 2))
console.log('roadmap.json:', weeks.length, 'tuần,', day, 'buổi')
