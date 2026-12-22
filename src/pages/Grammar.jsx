import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useData, useManifest } from '../lib/data'
import { recordAnswer, update, useStore } from '../lib/store'
import { useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { LevelBadge, Loading, MCQ, PageHeader, ScoreSummary, SpeakButton } from '../components/ui'

export function GrammarList() {
  const { data: m, error } = useManifest()
  const lessons = useStore((s) => s.lessons)
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="✏️ Ngữ pháp TOEIC" subtitle={`${m.grammar.length} chủ điểm — học theo thứ tự, mỗi bài có lý thuyết tiếng Việt + 15 câu luyện kiểu Part 5`} />
      <div className="grid-2">
        {m.grammar.map((g) => {
          const l = lessons[g.id]
          return (
            <Link key={g.id} to={`/grammar/${g.id}`} className={'card lesson-card' + (l ? ' done' : '')}>
              <div className="row-between">
                <span className="muted">{g.id.toUpperCase()}</span>
                <LevelBadge level={g.level} />
              </div>
              <b>{g.title_vi}</b>
              <small className="muted">{g.title}</small>
              {g.summary_vi && <small>{g.summary_vi}</small>}
              {l && <small className="ok-text">✓ Đã học · điểm cao nhất {l.best}/{g.exercises}</small>}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

function Exercises({ lesson, onFinish }) {
  const [chosen, setChosen] = useState({})
  const [round, setRound] = useState(0)
  const ex = lesson.exercises
  const n = Object.keys(chosen).length
  const correct = Object.entries(chosen).filter(([i, c]) => ex[i].answer === c).length
  return (
    <div key={round}>
      {ex.map((e, i) => (
        <div className="card" key={i}>
          <MCQ numberLabel={i + 1} q={e.q} options={e.options} answer={e.answer} explain={e.explain_vi} chosen={chosen[i]}
            onChoose={(c, ok) => {
              recordAnswer(`${lesson.id}-ex${i}`, ok)
              const next = { ...chosen, [i]: c }
              setChosen(next)
              if (Object.keys(next).length === ex.length) {
                const score = Object.entries(next).filter(([k, v]) => ex[k].answer === v).length
                onFinish(score)
              }
            }} />
        </div>
      ))}
      {n === ex.length && <ScoreSummary correct={correct} total={ex.length} onRetry={() => { setChosen({}); setRound(round + 1); window.scrollTo(0, 0) }} />}
      {n < ex.length && <p className="muted center">Đã làm {n}/{ex.length} câu · đúng {correct}</p>}
    </div>
  )
}

export function GrammarLesson() {
  const { id } = useParams()
  const { data: m } = useManifest()
  const entry = m?.grammar.find((g) => g.id === id)
  const { data: lesson, error } = useData(entry?.file)
  const task = useTask()
  const [showEx, setShowEx] = useState(false)
  if (!lesson) return <Loading error={error || (m && !entry && new Error('Không có bài ' + id))} />
  const idx = m.grammar.findIndex((g) => g.id === id)
  const next = m.grammar[idx + 1]
  const prev = m.grammar[idx - 1]
  return (
    <div>
      <PageHeader back="/grammar" title={`${lesson.id.toUpperCase()} · ${lesson.title_vi}`} subtitle={lesson.title}><LevelBadge level={lesson.level} /></PageHeader>
      {lesson.summary_vi && <div className="card callout-static">🎯 {lesson.summary_vi}</div>}
      {lesson.sections.map((s, i) => (
        <section className="card" key={i}>
          <h2>{s.heading}</h2>
          <Markdown text={s.content} />
          {s.examples?.length > 0 && (
            <div className="examples">
              {s.examples.map((ex, j) => (
                <div className="example-row" key={j}>
                  <SpeakButton text={ex.en} small />
                  <div><div className="en">{ex.en}</div><div className="muted">{ex.vi}</div></div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
      {lesson.toeic_tips?.length > 0 && (
        <section className="card tips">
          <h2>💡 Mẹo làm bài TOEIC</h2>
          <ul>{lesson.toeic_tips.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul>
        </section>
      )}
      <h2 className="section-title">📝 Bài tập ({lesson.exercises.length} câu)</h2>
      {!showEx ? (
        <div className="card center"><button className="btn" onClick={() => setShowEx(true)}>Bắt đầu làm bài tập</button></div>
      ) : (
        <Exercises lesson={lesson} onFinish={(score) => {
          update((s) => {
            const l = s.lessons[lesson.id] || { best: 0 }
            l.done = Date.now()
            l.best = Math.max(l.best || 0, score)
            s.lessons[lesson.id] = l
          })
          task.complete()
        }} />
      )}
      <div className="row-between nav-lessons">
        {prev ? <Link className="btn ghost" to={`/grammar/${prev.id}`}>← {prev.title_vi}</Link> : <span />}
        {next && <Link className="btn ghost" to={`/grammar/${next.id}`}>{next.title_vi} →</Link>}
      </div>
    </div>
  )
}
