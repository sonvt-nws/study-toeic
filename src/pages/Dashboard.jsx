import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData, useManifest } from '../lib/data'
import { dayIndexFromStart, isDue, isMastered, streak, toggleTask, useStore } from '../lib/store'
import { taskKey, taskLabel, taskLink, TYPE_META } from '../lib/tasks'
import { Loading, Progress } from '../components/ui'

export function DayTasks({ week, day, manifest, compact }) {
  const tasks = useStore((s) => s.tasks)
  const dayOfWeek = ((day.day - 1) % 7) + 1
  return (
    <ul className={'task-list' + (compact ? ' compact' : '')}>
      {day.tasks.map((t, i) => {
        const key = taskKey(week.week, dayOfWeek, i)
        const done = !!tasks[key]
        const meta = TYPE_META[t.type] || {}
        return (
          <li key={key} className={done ? 'done' : ''}>
            <button className="check" onClick={() => toggleTask(key)} aria-label="Đánh dấu hoàn thành">{done ? '✓' : ''}</button>
            <Link to={taskLink(t, key)} className="task-link">
              <span className="task-icon">{meta.icon}</span>
              <span className="task-type">{meta.label}</span>
              <span className="task-label">{taskLabel(t, manifest)}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default function Dashboard() {
  const { data: roadmap, error } = useData('roadmap.json')
  const { data: manifest } = useManifest()
  const s = useStore()
  const idx = dayIndexFromStart(s.settings.startDate)

  const stats = useMemo(() => {
    const ans = Object.values(s.answers)
    const c = ans.reduce((a, x) => a + x.c, 0)
    const w = ans.reduce((a, x) => a + x.w, 0)
    const cards = Object.values(s.srs)
    return {
      answered: c + w,
      acc: c + w ? Math.round((c / (c + w)) * 100) : 0,
      due: cards.filter(isDue).length,
      learned: cards.length,
      mastered: cards.filter(isMastered).length,
    }
  }, [s.answers, s.srs])

  if (!roadmap) return <Loading error={error} />
  const allDays = roadmap.weeks.flatMap((w) => w.days.map((d) => ({ w, d })))
  const totalTasks = allDays.reduce((a, x) => a + x.d.tasks.length, 0)
  const doneTasks = Object.keys(s.tasks).length
  const cur = allDays[Math.max(0, Math.min(idx, allDays.length - 1))]
  // ngày đầu tiên còn việc chưa xong (gợi ý nếu bị chậm)
  const firstOpen = allDays.find(({ w, d }) => d.tasks.some((_, i) => !s.tasks[taskKey(w.week, ((d.day - 1) % 7) + 1, i)]))
  const lastTest = [...s.tests].reverse().find((t) => t.type !== 'sw')

  return (
    <div>
      <section className="hero card">
        <div>
          <h1>Chào bạn 👋</h1>
          <p className="muted">
            {idx < 0 ? `Lộ trình bắt đầu từ ${s.settings.startDate}.` : idx >= allDays.length ? 'Bạn đã đi hết lộ trình 12 tuần — tiếp tục luyện đề nhé!' : <>Hôm nay là <b>ngày {idx + 1}/84</b> · Tuần {cur.w.week} · {cur.w.phase_vi}</>}
          </p>
          <Progress value={doneTasks} max={totalTasks} />
          <small className="muted">{doneTasks}/{totalTasks} nhiệm vụ hoàn thành</small>
        </div>
        <div className="stat-grid">
          <div className="stat"><b>{streak(s.activity)}🔥</b><span>ngày liên tiếp</span></div>
          <div className="stat"><b>{stats.learned}</b><span>từ đã học</span></div>
          <div className="stat"><b>{stats.acc}%</b><span>độ chính xác ({stats.answered} câu)</span></div>
          <div className="stat"><b>{lastTest ? lastTest.scores.total : '—'}</b><span>điểm thi thử gần nhất</span></div>
        </div>
      </section>

      {stats.due > 0 && (
        <Link to="/vocab/review" className="card callout">🔁 Có <b>{stats.due}</b> flashcard đến hạn ôn hôm nay → Ôn ngay</Link>
      )}

      <section className="card">
        <div className="row-between">
          <h2>📅 Nhiệm vụ hôm nay — {cur.d.title_vi}</h2>
          <Link to="/roadmap" className="btn ghost">Xem cả lộ trình</Link>
        </div>
        <p className="muted">{cur.w.title_vi}</p>
        <DayTasks week={cur.w} day={cur.d} manifest={manifest} />
        {firstOpen && firstOpen.d.day < cur.d.day && (
          <p className="note">⏳ Bạn còn việc chưa xong từ <b>ngày {firstOpen.d.day}</b>. Có thể làm bù, hoặc đổi ngày bắt đầu trong Cài đặt để lộ trình khớp với tiến độ thật.</p>
        )}
      </section>

      <section className="grid-4">
        {[
          ['/listening', '🎧', 'Listening', '4 part · 100 câu/45 phút'],
          ['/reading', '📖', 'Reading', '3 part · 100 câu/75 phút'],
          ['/speaking', '🎤', 'Speaking', '11 câu · ~20 phút'],
          ['/writing', '📝', 'Writing', '8 câu · ~60 phút'],
        ].map(([to, i, t, d]) => (
          <Link key={to} to={to} className="card skill-card">
            <span className="skill-icon">{i}</span>
            <b>{t}</b>
            <small className="muted">{d}</small>
          </Link>
        ))}
      </section>

      <section className="card">
        <h2>🧭 Phương pháp học</h2>
        <ul>
          <li><b>Từ vựng mỗi ngày</b>: học 30 từ mới bằng flashcard, hệ thống tự nhắc ôn theo lịch lặp lại ngắt quãng (1-2-4-8-16 ngày).</li>
          <li><b>Ngữ pháp trước, đề sau</b>: tuần 1–8 học hết 24 chủ điểm — đây là nền để làm Part 5/6 nhanh và chính xác.</li>
          <li><b>Nghe chủ động</b>: nghe → trả lời → đọc transcript → nghe lại & nhại theo (shadowing) từng câu.</li>
          <li><b>Speaking/Writing theo template</b>: học khung câu trả lời, ghi âm, so với bài mẫu.</li>
          <li><b>Đo tiến bộ hằng tuần</b> bằng mini test, tuần 11–12 làm full test có bấm giờ.</li>
        </ul>
      </section>
    </div>
  )
}
