import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, Card, Checkbox, Col, Input, Row, Space, Tag, Typography } from 'antd'
import { useData, useManifest } from '../lib/data'
import { getState, pickItems, recordAnswer, updateSilent, useStore } from '../lib/store'
import { PART_NAMES, useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { Collapse, Empty, LevelBadge, Loading, PageHeader, SceneImage, Timer } from '../components/ui'

const { Text, Paragraph, Title } = Typography
const countWords = (t) => (String(t).trim().match(/\b[\w'-]+\b/g) || []).length

const CHECKLIST = {
  'picture-sentence': ['Dùng đủ CẢ HAI từ cho sẵn (được đổi dạng từ)', 'Câu đúng ngữ pháp, có chủ ngữ + động từ', 'Nội dung khớp với tranh', 'Viết hoa đầu câu, có dấu chấm'],
  'email-response': ['Có lời chào & ký tên phù hợp', 'Làm ĐỦ các nhiệm vụ đề yêu cầu (đếm số câu hỏi/đề xuất)', 'Mỗi ý 1–2 câu, có từ nối (First, Also, Finally)', 'Giọng văn lịch sự, đúng ngữ pháp', '≥ 100 từ'],
  'opinion-essay': ['Mở bài nêu rõ quan điểm', '2–3 đoạn thân bài, mỗi đoạn 1 lý do + ví dụ cụ thể', 'Từ nối đa dạng, câu phức', 'Kết bài nhắc lại quan điểm', '≥ 300 từ', 'Soát lỗi chính tả, thì, mạo từ'],
}

export function WritingEditor({ task, item, exam, onSubmit }) {
  const saved = getState().writing[item.id]
  const [text, setText] = useState(saved?.text || '')
  const [submitted, setSubmitted] = useState(false)
  const [checks, setChecks] = useState([])
  const minutes = task.id === 'picture-sentence' ? 2 : task.minutes || 10
  useEffect(() => {
    const id = setTimeout(() => updateSilent((s) => { s.writing[item.id] = { ...(s.writing[item.id] || {}), text, ts: Date.now() } }), 500)
    return () => clearTimeout(id)
  }, [text, item.id])
  const wc = countWords(text)
  const kwOk = item.keywords?.map((k) => new RegExp('\\b' + k.slice(0, Math.max(3, k.length - 2)), 'i').test(text))
  const list = CHECKLIST[task.id] || []
  return (
    <Card size="small" className="mb" title={<Text type="secondary" style={{ fontWeight: 400 }}>{item.id}</Text>} extra={<LevelBadge level={item.level} />}>
      {item.image && <SceneImage src={item.image} alt="Tranh" />}
      {item.keywords && <div className="keywords">Từ cho sẵn: {item.keywords.map((k, i) => <Tag key={k} color={kwOk?.[i] ? 'success' : 'orange'} style={{ fontSize: 14, padding: '2px 10px' }}>{k}</Tag>)}</div>}
      {item.prompt && <pre className="email-prompt">{item.prompt}</pre>}
      {item.directions && <Paragraph style={{ background: 'var(--orange-soft)', padding: '8px 12px', borderRadius: 8 }}><b>Directions:</b> {item.directions}</Paragraph>}
      <Space style={{ width: '100%', justifyContent: 'space-between', margin: '6px 0' }}>
        <Timer seconds={minutes * 60} running={!submitted} label="Còn" />
        <Tag color={task.id === 'opinion-essay' && wc >= 300 ? 'success' : 'default'}>{wc} từ</Tag>
      </Space>
      <Input.TextArea value={text} onChange={(e) => setText(e.target.value)} disabled={submitted && exam} spellCheck={false}
        autoSize={{ minRows: task.id === 'picture-sentence' ? 2 : task.id === 'email-response' ? 8 : 14 }}
        placeholder={task.id === 'picture-sentence' ? 'Viết 1 câu dùng cả hai từ…' : 'Bắt đầu viết…'} style={{ fontSize: 15 }} />
      <div style={{ marginTop: 10 }}>
        {!submitted ? <Button type="primary" onClick={() => { setSubmitted(true); onSubmit?.(text) }}>Nộp bài & xem mẫu</Button> : !exam && (
          <>
            <div className="checklist">
              <b>Tự chấm theo tiêu chí:</b>
              <Checkbox.Group value={checks} onChange={setChecks} style={{ display: 'flex', flexDirection: 'column', gap: 4 }} options={list.map((c, i) => ({ label: c, value: i }))} />
              <Text type="secondary">Đạt {checks.length}/{list.length}</Text>
            </div>
            <div className="sample-block">
              <Title level={5}>📗 Bài mẫu</Title>
              {(item.samples || []).map((s, i) => <pre key={i} className="sample-text">{s}</pre>)}
              {item.notes_vi && <Markdown text={item.notes_vi} />}
            </div>
            <Button style={{ marginTop: 10 }} onClick={() => setSubmitted(false)}>Sửa lại bài</Button>
          </>
        )}
      </div>
    </Card>
  )
}

export function WritingHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="📝 Writing" subtitle="8 câu · ~60 phút · 0–200 điểm. Bản nháp tự lưu, tự chấm theo checklist và so sánh bài mẫu." />
      <Row gutter={[16, 16]}>
        {m.writing.map((t, k) => {
          const s = strat?.parts?.find((x) => x.key === 'W' + (k + 1))
          return (
            <Col key={t.id} xs={24} md={8}>
              <Card title={PART_NAMES.writing[t.id] || t.title_vi} extra={<Tag color="orange" bordered={false}>{t.count} đề</Tag>} style={{ height: '100%' }}>
                <Paragraph type="secondary">{t.title}{s?.format_vi ? ' — ' + s.format_vi : ''}</Paragraph>
                <Link to={`/writing/${t.id}`}><Button type="primary">Luyện tập</Button></Link>
              </Card>
            </Col>
          )
        })}
      </Row>
    </div>
  )
}

export function WritingPractice() {
  const { task: taskId } = useParams()
  const { data: m } = useManifest()
  const entry = m?.writing.find((s) => s.id === taskId)
  const { data: task, error } = useData(entry?.file)
  const t = useTask()
  const answers = useStore((s) => s.answers)
  const [order, setOrder] = useState(null)
  const [idx, setIdx] = useState(0)
  useEffect(() => { if (task) setOrder(pickItems(task.items, 0)) }, [task])
  if (!task || !order) return <Loading error={error} />
  if (!order.length) return <Empty>Chưa có đề.</Empty>
  const per = task.id === 'picture-sentence' ? (t.count || 5) : 1
  const batch = Array.from({ length: per }, (_, k) => order[(idx + k) % order.length])
  return (
    <div>
      <PageHeader back="/writing" title={PART_NAMES.writing[task.id] || task.title_vi} subtitle={task.title} />
      <Collapse title="📋 Tiêu chí chấm, chiến lược & mẫu câu">
        {task.scoring_vi && <><b>Tiêu chí chấm:</b><ul>{task.scoring_vi.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {task.strategy_vi && <><b>Chiến lược:</b><ul>{task.strategy_vi.map((x, i) => <li key={i}><Markdown text={x} /></li>)}</ul></>}
        {task.templates?.length > 0 && <><b>Mẫu câu:</b><ul>{task.templates.map((x, i) => <li key={i}><i>{x.label_vi}:</i> {x.en}</li>)}</ul></>}
      </Collapse>
      <div style={{ height: 12 }} />
      {batch.map((item) => <WritingEditor key={item.id + idx} task={task} item={item} onSubmit={() => { recordAnswer(item.id, true); t.complete() }} />)}
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Text type="secondary">{answers[batch[0].id] ? 'Đã luyện đề này' : ''}</Text>
        <Button type="primary" onClick={() => setIdx(idx + per)}>Đề tiếp →</Button>
      </Space>
    </div>
  )
}
