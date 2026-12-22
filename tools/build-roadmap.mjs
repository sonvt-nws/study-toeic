// Sinh public/data/roadmap.json — lộ trình 12 tuần (84 ngày) từ mất gốc đến 900+ (LR) & 180+ (SW).
// Chạy: node tools/build-roadmap.mjs  (tự chạy trong `npm run build`)
import { writeFileSync } from 'node:fs'

const pad = (n) => String(n).padStart(2, '0')
const V = (n) => 'v' + pad(n)
const G = (n) => 'g' + pad(n)

const PHASES = {
  1: { name: 'Giai đoạn 1 · Xây nền (Tuần 1–3)', goal: 'Nắm từ loại, thì, cấu trúc câu; 360 từ vựng nền tảng; làm quen Part 1, 2, 5; luyện phát âm qua đọc to.' },
  2: { name: 'Giai đoạn 2 · Kỹ năng LR (Tuần 4–7)', goal: 'Hoàn thành ngữ pháp TOEIC; chinh phục Part 3, 4, 6, 7; bắt đầu Speaking/Writing có template. Mục tiêu ~600–700.' },
  3: { name: 'Giai đoạn 3 · Nâng cao & SW (Tuần 8–10)', goal: 'Từ vựng nâng cao, đọc đa đoạn, Part 5 bẫy khó; Speaking Q8–11, Writing email & essay. Mục tiêu ~800.' },
  4: { name: 'Giai đoạn 4 · Luyện đề (Tuần 11–12)', goal: 'Full test có bấm giờ, phân tích lỗi, ôn trọng tâm phần yếu. Mục tiêu 900+ LR, 180+ SW.' },
}

const WEEK_TITLES = [
  'Từ loại & cấu trúc câu', 'Các thì cơ bản', 'Danh từ, đại từ, tính/trạng từ', 'Giới từ, liên từ, bị động',
  'V-ing/To V, phân từ, mệnh đề quan hệ', 'Mệnh đề danh ngữ, điều kiện, giả định', 'Từ loại Part 5, đảo ngữ, từ chỉ lượng',
  'Đọc đa đoạn & Speaking Q5–10', 'Từ vựng nâng cao & bài luận', 'Tổng ôn & mini test', 'Full test LR #1–#2', 'Full test LR & SW #3, nước rút',
]

// Phân bổ ngữ pháp: 24 bài trong 48 ngày học của tuần 1–8 (mỗi bài 2 ngày: học + làm bài tập).
// Từ vựng: 30 chủ đề trong 60 ngày học của tuần 1–10 (mỗi chủ đề 2 ngày: học mới + ôn/quiz), rồi v31–v40 mỗi ngày 1 chủ đề.
function lrTasks(week) {
  if (week <= 2) return [
    { type: 'listening', ref: '1', count: 6 },
    { type: 'listening', ref: '2', count: 10 },
    { type: 'reading', ref: '5', count: 10 },
  ]
  if (week <= 3) return [
    { type: 'listening', ref: '2', count: 15 },
    { type: 'listening', ref: '3', count: 1 },
    { type: 'reading', ref: '5', count: 15 },
  ]
  if (week <= 5) return [
    { type: 'listening', ref: '2', count: 10 },
    { type: 'listening', ref: '3', count: 2 },
    { type: 'listening', ref: '4', count: 1 },
    { type: 'reading', ref: '5', count: 15 },
    { type: 'reading', ref: '6', count: 1 },
  ]
  if (week <= 7) return [
    { type: 'listening', ref: '3', count: 3 },
    { type: 'listening', ref: '4', count: 2 },
    { type: 'reading', ref: '5', count: 15 },
    { type: 'reading', ref: '6', count: 1 },
    { type: 'reading', ref: '7s', count: 2 },
  ]
  return [
    { type: 'listening', ref: '2', count: 10 },
    { type: 'listening', ref: '3', count: 3 },
    { type: 'listening', ref: '4', count: 3 },
    { type: 'reading', ref: '5', count: 20 },
    { type: 'reading', ref: '7s', count: 2 },
    { type: 'reading', ref: '7m', count: 1 },
  ]
}

function swTask(week, day) {
  if (week <= 3) return [{ type: 'speaking', ref: 'read-aloud', count: 1 }]
  if (week <= 5) return day % 2 ? [{ type: 'speaking', ref: 'describe-picture', count: 1 }] : [{ type: 'writing', ref: 'picture-sentence', count: 5 }]
  if (week <= 7) return day % 2 ? [{ type: 'speaking', ref: 'respond-questions', count: 1 }] : [{ type: 'writing', ref: 'email-response', count: 1 }]
  if (week <= 8) return day % 2 ? [{ type: 'speaking', ref: 'respond-info', count: 1 }] : [{ type: 'writing', ref: 'email-response', count: 1 }]
  return day % 2 ? [{ type: 'speaking', ref: 'express-opinion', count: 1 }] : [{ type: 'writing', ref: 'opinion-essay', count: 1 }]
}

const weeks = []
let studyDay = 0 // đếm ngày học (không tính ngày ôn tập Chủ nhật)
for (let w = 1; w <= 12; w++) {
  const phase = w <= 3 ? 1 : w <= 7 ? 2 : w <= 10 ? 3 : 4
  const days = []
  globalThis.advVocab ??= 0
  for (let d = 1; d <= 7; d++) {
    const tasks = []
    let title
    if (phase === 4) {
      // Tuần 11–12: luyện đề
      const plan = {
        1: [{ type: 'test', ref: 'full-lr', label_vi: 'Full test LR 200 câu (bấm giờ 120 phút)' }],
        2: [{ type: 'review', label_vi: 'Chữa đề: đọc lại giải thích mọi câu sai, ghi từ mới' }, { type: 'reading', ref: '5', count: 30 }],
        3: [{ type: 'listening', ref: '3', count: 4 }, { type: 'listening', ref: '4', count: 4 }, { type: 'speaking', ref: 'express-opinion', count: 2 }],
        4: [{ type: 'reading', ref: '7m', count: 3 }, { type: 'writing', ref: 'opinion-essay', count: 1 }],
        5: [{ type: 'test', ref: 'sw', label_vi: 'Thi thử Speaking & Writing đầy đủ' }],
        6: [{ type: 'test', ref: 'mini-lr', label_vi: 'Mini test LR 50 câu' }, { type: 'reading', ref: '6', count: 2 }],
        7: [{ type: 'review', label_vi: 'Ôn flashcard đến hạn + xem lại "Cấu trúc & mẹo"' }],
      }[d]
      tasks.push(...plan)
      // tuần 11–12: mỗi ngày (trừ ngày nghỉ) học 1 chủ đề từ vựng nâng cao v31–v40
      if (d !== 7 && globalThis.advVocab < 10) tasks.unshift({ type: 'vocab', ref: V(31 + globalThis.advVocab++) })
      title = d === 1 ? 'Full test LR' : d === 5 ? 'Thi thử SW' : d === 7 ? 'Nghỉ nhẹ & ôn' : 'Chữa đề & luyện phần yếu'
    } else if (d === 7) {
      tasks.push({ type: 'review', label_vi: 'Ôn tất cả flashcard đến hạn' })
      tasks.push({ type: 'test', ref: 'mini-lr', label_vi: 'Mini test LR 50 câu – đo tiến bộ tuần' })
      if (w >= 4) tasks.push({ type: 'speaking', ref: w >= 8 ? 'express-opinion' : 'read-aloud', count: 1 })
      title = 'Ôn tập & kiểm tra tuần'
    } else {
      studyDay++
      // từ vựng
      if (studyDay <= 60) {
        const topic = Math.ceil(studyDay / 2)
        if (studyDay % 2) tasks.push({ type: 'vocab', ref: V(topic), label_vi: undefined })
        else tasks.push({ type: 'review', label_vi: `Ôn flashcard + quiz chủ đề ${V(topic)}` , ref: V(topic) })
      } else {
        tasks.push({ type: 'review', label_vi: 'Ôn flashcard đến hạn' })
      }
      // ngữ pháp
      if (studyDay <= 48) {
        const g = Math.ceil(studyDay / 2)
        tasks.push({ type: 'grammar', ref: G(g), label_vi: studyDay % 2 ? undefined : `Làm lại bài tập ngữ pháp ${G(g)} (mục tiêu ≥ 13/15)` })
      }
      tasks.push(...lrTasks(w))
      tasks.push(...swTask(w, d))
      title = `Ngày học ${studyDay}`
    }
    days.push({ day: (w - 1) * 7 + d, title_vi: title, tasks: tasks.map((t) => JSON.parse(JSON.stringify(t))) })
  }
  weeks.push({ week: w, phase, phase_vi: PHASES[phase].name, title_vi: WEEK_TITLES[w - 1], goal_vi: PHASES[phase].goal, days })
}

const roadmap = {
  title_vi: 'Lộ trình 12 tuần: mất gốc → TOEIC 900+ (LR) & 180+ (SW)',
  intro_vi: 'Mỗi ngày ~2–3 giờ. Học đúng thứ tự, đánh dấu ✓ khi xong (bấm vào nhiệm vụ để làm — làm xong tự động đánh dấu). Muốn rút xuống 2 tháng: gộp 2 ngày ôn (ngày 7) và học 7 ngày/tuần. Chậm hơn kế hoạch không sao — quan trọng là đều đặn mỗi ngày.',
  phases: PHASES,
  weeks,
}
writeFileSync(new URL('../public/data/roadmap.json', import.meta.url), JSON.stringify(roadmap, null, 2))
console.log('roadmap.json:', weeks.length, 'tuần,', weeks.reduce((a, w) => a + w.days.length, 0), 'ngày')
