import React, { useState } from 'react'
import { useData, useManifest } from '../lib/data'
import { dayIndexFromStart, useStore } from '../lib/store'
import { taskKey } from '../lib/tasks'
import { Loading, PageHeader, Progress } from '../components/ui'
import { DayTasks } from './Dashboard'

export default function Roadmap() {
  const { data: roadmap, error } = useData('roadmap.json')
  const { data: manifest } = useManifest()
  const s = useStore()
  const idx = dayIndexFromStart(s.settings.startDate)
  const curWeek = Math.min(12, Math.max(1, Math.floor(idx / 7) + 1))
  const [openWeek, setOpenWeek] = useState(curWeek)
  if (!roadmap) return <Loading error={error} />

  let lastPhase = null
  return (
    <div>
      <PageHeader title="🗺️ Lộ trình 12 tuần" subtitle={roadmap.title_vi} />
      <div className="card"><p>{roadmap.intro_vi}</p></div>
      {roadmap.weeks.map((w) => {
        const keys = w.days.flatMap((d) => d.tasks.map((_, i) => taskKey(w.week, ((d.day - 1) % 7) + 1, i)))
        const done = keys.filter((k) => s.tasks[k]).length
        const phaseHeader = w.phase !== lastPhase
        lastPhase = w.phase
        return (
          <React.Fragment key={w.week}>
            {phaseHeader && (
              <div className="phase-head">
                <h2>{w.phase_vi}</h2>
                <p className="muted">{w.goal_vi}</p>
              </div>
            )}
            <div className={'card week' + (w.week === curWeek ? ' current' : '')}>
              <button className="week-head" onClick={() => setOpenWeek(openWeek === w.week ? 0 : w.week)}>
                <span><b>Tuần {w.week}</b> · {w.title_vi} {w.week === curWeek && <span className="badge">Tuần này</span>}</span>
                <span className="week-prog"><Progress value={done} max={keys.length} /> <small>{done}/{keys.length}</small></span>
              </button>
              {openWeek === w.week && (
                <div className="days">
                  {w.days.map((d) => (
                    <div key={d.day} className={'day' + (d.day === idx + 1 ? ' today' : '')}>
                      <h4>Ngày {d.day} · {d.title_vi} {d.day === idx + 1 && <span className="badge">Hôm nay</span>}</h4>
                      <DayTasks week={w} day={d} manifest={manifest} compact />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </React.Fragment>
        )
      })}
    </div>
  )
}
