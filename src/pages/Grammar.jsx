import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Row, Space, Tag, Typography } from 'antd'
import { CheckCircleTwoTone } from '@ant-design/icons'
import { useData, useManifest } from '../lib/data'
import { recordAnswer, update, useStore } from '../lib/store'
import { useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { LevelBadge, Loading, MCQ, PageHeader, ScoreSummary, SpeakButton } from '../components/ui'

const { Text, Title } = Typography

export function GrammarList() {
  const { data: m, error } = useManifest()
  const lessons = useStore((s) => s.lessons)
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="✏️ Ngữ pháp TOEIC" subtitle={`${m.grammar.length} chủ điểm — học theo thứ tự, mỗi bài có lý thuyết tiếng Việt + 15 câu luyện kiểu Part 5`} />
      <Row gutter={[16, 16]}>
        {m.grammar.map((g) => {
          const l = lessons[g.id]
          return (
            <Col key={g.id} xs={24} md={12}>
              <Link to={`/grammar/${g.id}`}>
                <Card hoverable size="small" style={l ? { borderLeft: '4px solid #52c41a' } : undefined}>
                  <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Tag bordered={false} color="orange">{g.id.toUpperCase()}</Tag>
                    <LevelBadge level={g.level} />
                  </Space>
                  <div style={{ marginTop: 6 }}><b>{g.title_vi}</b></div>
                  <Text type="secondary" style={{ fontSize: 13 }}>{g.title}</Text>
                  {g.summary_vi && <div><Text style={{ fontSize: 13 }}>{g.summary_vi}</Text></div>}
                  {l && <div><CheckCircleTwoTone twoToneColor="#52c41a" /> <Text type="success">Đã học · cao nhất {l.best}/{g.exercises}</Text></div>}
                </Card>
              </Link>
            </Col>
          )
        })}
      </Row>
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
    <div key={round} className="stack">
      {ex.map((e, i) => (
        <Card key={i} size="small">
          <MCQ numberLabel={i + 1} q={e.q} options={e.options} answer={e.answer} explain={e.explain_vi} chosen={chosen[i]}
            onChoose={(c, ok) => {
              recordAnswer(`${lesson.id}-ex${i}`, ok)
              const next = { ...chosen, [i]: c }
              setChosen(next)
              if (Object.keys(next).length === ex.length) onFinish(Object.entries(next).filter(([k, v]) => ex[k].answer === v).length)
            }} />
        </Card>
      ))}
      {n === ex.length ? <ScoreSummary correct={correct} total={ex.length} onRetry={() => { setChosen({}); setRound(round + 1); window.scrollTo(0, 0) }} />
        : <Text type="secondary" style={{ display: 'block', textAlign: 'center' }}>Đã làm {n}/{ex.length} câu · đúng {correct}</Text>}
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
    <div className="stack">
      <PageHeader back="/grammar" title={`${lesson.id.toUpperCase()} · ${lesson.title_vi}`} subtitle={lesson.title}><LevelBadge level={lesson.level} /></PageHeader>
      {lesson.summary_vi && <Alert type="warning" showIcon message={lesson.summary_vi} />}
      {lesson.sections.map((s, i) => (
        <Card key={i} title={s.heading}>
          <Markdown text={s.content} />
          {s.examples?.length > 0 && (
            <div className="examples">
              {s.examples.map((ex, j) => (
                <div className="example-row" key={j}>
                  <SpeakButton text={ex.en} small />
                  <div><div className="en">{ex.en}</div><Text type="secondary">{ex.vi}</Text></div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ))}
      {lesson.toeic_tips?.length > 0 && (
        <Card title="💡 Mẹo làm bài TOEIC" style={{ background: 'var(--orange-soft)' }}>
          <ul>{lesson.toeic_tips.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul>
        </Card>
      )}
      <Title level={4} className="section-title">📝 Bài tập ({lesson.exercises.length} câu)</Title>
      {!showEx ? <Card style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={() => setShowEx(true)}>Bắt đầu làm bài tập</Button></Card> : (
        <Exercises lesson={lesson} onFinish={(score) => {
          update((s) => { const l = s.lessons[lesson.id] || { best: 0 }; l.done = Date.now(); l.best = Math.max(l.best || 0, score); s.lessons[lesson.id] = l })
          task.complete()
        }} />
      )}
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        {prev ? <Link to={`/grammar/${prev.id}`}><Button>← {prev.title_vi}</Button></Link> : <span />}
        {next && <Link to={`/grammar/${next.id}`}><Button>{next.title_vi} →</Button></Link>}
      </Space>
    </div>
  )
}
