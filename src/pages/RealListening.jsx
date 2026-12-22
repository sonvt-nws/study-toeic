import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Card, Col, List, Row, Segmented, Space, Tag, Typography } from 'antd'
import { CheckCircleTwoTone } from '@ant-design/icons'
import { asset, useData } from '../lib/data'
import { recordAnswer, useStore } from '../lib/store'
import { useTask } from '../lib/tasks'
import { Collapse, LevelBadge, Loading, MCQ, PageHeader } from '../components/ui'

const { Text, Paragraph } = Typography
const FILE = 'listening-real/voa.json'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export function RealList() {
  const { data, error } = useData(FILE)
  const answers = useStore((s) => s.answers)
  if (!data) return <Loading error={error} />
  return (
    <div>
      <PageHeader back="/listening" title="🎙️ Nghe giọng người thật" subtitle={data.title_vi} />
      <Alert className="mb" type="success" showIcon message={data.license_vi} description="Bài nghe dài hơn đề thật, rất tốt để luyện tai với tốc độ và ngữ điệu tự nhiên. Câu hỏi đọc hiểu do chúng tôi soạn theo kiểu Part 3/4." />
      <List grid={{ gutter: 16, xs: 1, md: 2, xxl: 3 }} dataSource={data.items} renderItem={(it) => {
        const done = answers[`${it.id}:0`]
        return (
          <List.Item>
            <Link to={`/listening/real/${it.id}`}>
              <Card hoverable size="small">
                <Space style={{ width: '100%', justifyContent: 'space-between' }}><Tag bordered={false} color="orange">{it.series}</Tag><LevelBadge level={it.level} /></Space>
                <div style={{ margin: '6px 0' }}><b>{it.title}</b></div>
                <Text type="secondary" style={{ fontSize: 13 }}>{it.summary_vi}</Text>
                <div style={{ marginTop: 6 }}><Space><Tag>⏱ {mmss(it.duration_sec || 0)}</Tag><Tag>{it.questions?.length || 0} câu hỏi</Tag>{done && <CheckCircleTwoTone twoToneColor="#52c41a" />}</Space></div>
              </Card>
            </Link>
          </List.Item>
        )
      }} />
    </div>
  )
}

export function RealItem() {
  const { id } = useParams()
  const { data, error } = useData(FILE)
  const [chosen, setChosen] = useState({})
  const [rate, setRate] = useState(1)
  const task = useTask()
  if (!data) return <Loading error={error} />
  const idx = data.items.findIndex((x) => x.id === id)
  const it = data.items[idx]
  if (!it) return <Alert type="error" message="Không có bài này" />
  const next = data.items[idx + 1]
  const all = it.questions.every((_, i) => chosen[i] !== undefined)
  return (
    <div className="stack">
      <PageHeader back="/listening/real" title={it.title} subtitle={`${it.series} · ${mmss(it.duration_sec || 0)}`}><LevelBadge level={it.level} /></PageHeader>
      <Card>
        <div className="audio-row">
          <audio controls preload="metadata" src={asset(it.audio)} ref={(a) => { if (a) a.playbackRate = rate }} style={{ flex: 1, minWidth: 260 }} />
          <Segmented size="small" value={rate} onChange={setRate} options={[{ label: '0.75×', value: 0.75 }, { label: '1×', value: 1 }, { label: '1.25×', value: 1.25 }]} />
        </div>
        <Text type="secondary" style={{ fontSize: 12 }}>Nguồn: <a href={it.source_url} target="_blank" rel="noreferrer">{it.credit}</a> · public domain</Text>
      </Card>
      {it.vocab?.length > 0 && (
        <Card size="small" title="📌 Từ vựng nên biết trước khi nghe">
          <Space wrap>{it.vocab.map((v) => <Tag key={v.word} style={{ padding: '3px 8px', fontSize: 13 }}><b>{v.word}</b> — {v.meaning_vi}</Tag>)}</Space>
        </Card>
      )}
      <Card title="❓ Câu hỏi">
        {it.questions.map((q, qi) => (
          <MCQ key={qi} numberLabel={qi + 1} q={q.q || q.question} options={q.options} answer={q.answer} explain={q.explain_vi} chosen={chosen[qi]}
            onChoose={(c, ok) => { recordAnswer(`${it.id}:${qi}`, ok); const next = { ...chosen, [qi]: c }; setChosen(next); if (Object.keys(next).length >= it.questions.length) task.complete() }} />
        ))}
      </Card>
      <Collapse title="📜 Transcript (mở sau khi làm xong câu hỏi)" open={all}>
        {String(it.transcript).split(/\n\n+/).map((p, i) => <Paragraph key={i}>{p}</Paragraph>)}
        {it.summary_vi && <Alert type="info" message={it.summary_vi} />}
      </Collapse>
      <Row justify="end"><Col>{next && <Link to={`/listening/real/${next.id}`}><Button type="primary">Bài tiếp: {next.title} →</Button></Link>}</Col></Row>
    </div>
  )
}
