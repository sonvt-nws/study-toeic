import React, { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Row, Space, Tag, Typography } from 'antd'
import { AudioOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons'
import { useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, useStore } from '../lib/store'
import { createRecognizer, playFile, recognitionSupported, speak, stop } from '../lib/tts'
import { PART_NAMES, useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { Collapse, Empty, LevelBadge, Loading, PageHeader, SceneImage, SpeakButton, Timer } from '../components/ui'

const { Text, Paragraph, Title } = Typography

function useRecorder() {
  const rec = useRef(null)
  const sr = useRef(null)
  const chunks = useRef([])
  const [url, setUrl] = useState(null)
  const [text, setText] = useState('')
  const [err, setErr] = useState(null)
  const start = async () => {
    setUrl(null); setText(''); chunks.current = []
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      r.ondataavailable = (e) => chunks.current.push(e.data)
      r.onstop = () => { setUrl(URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }))); stream.getTracks().forEach((t) => t.stop()) }
      r.start()
      rec.current = r
    } catch (e) { setErr('Không truy cập được micro: ' + e.message) }
    if (recognitionSupported()) { try { sr.current = createRecognizer(setText); sr.current?.start() } catch { /* ignore */ } }
  }
  const stopRec = () => {
    try { if (rec.current?.state === 'recording') rec.current.stop() } catch { /* ignore */ }
    try { sr.current?.stop() } catch { /* ignore */ }
    rec.current = null
  }
  useEffect(() => () => stopRec(), [])
  return { start, stop: stopRec, url, text, err }
}

const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean)
const readAccuracy = (target, said) => { const t = words(target); const s = new Set(words(said)); return t.length ? Math.round((t.filter((w) => s.has(w)).length / t.length) * 100) : 0 }
const say = (text, audio) => (audio ? playFile(audio) : speak(text))

function Turn({ question, questionAudio, readQuestion, prep, response, onDone, autoStart, showText, repeatQuestion }) {
  const [phase, setPhase] = useState(autoStart ? 'listen' : 'idle')
  const rec = useRecorder()
  useEffect(() => {
    if (phase !== 'listen') return
    let alive = true
    ;(async () => {
      if (readQuestion && question) {
        await say(question, questionAudio)
        if (repeatQuestion) { await new Promise((r) => setTimeout(r, 600)); await say(question, questionAudio) }
      }
      if (alive) setPhase(prep ? 'prep' : 'speak')
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  useEffect(() => { if (phase === 'speak') rec.start(); if (phase === 'done') rec.stop() }, [phase]) // eslint-disable-line
  useEffect(() => { if (phase === 'done') onDone?.({ url: rec.url, text: rec.text }) }, [phase, rec.url]) // eslint-disable-line
  return (
    <div className="turn">
      {(showText || phase === 'done') && question && <div className="turn-q">{question}</div>}
      {phase === 'idle' && <Button type="primary" icon={<AudioOutlined />} onClick={() => setPhase('listen')}>Bắt đầu</Button>}
      {phase === 'listen' && <div className="phase">🔊 Đang đọc câu hỏi…</div>}
      {phase === 'prep' && <div className="phase prep">🧠 Chuẩn bị <Timer seconds={prep} onEnd={() => setPhase('speak')} /> <Button size="small" onClick={() => setPhase('speak')}>Nói luôn</Button></div>}
      {phase === 'speak' && (
        <div className="phase speak">
          <span className="rec-dot" /> Đang ghi âm — hãy nói! <Timer seconds={response} onEnd={() => setPhase('done')} />
          <Button size="small" icon={<StopOutlined />} onClick={() => setPhase('done')}>Dừng</Button>
          {rec.text && <div className="live-text">“{rec.text}”</div>}
        </div>
      )}
      {rec.err && <Alert type="error" showIcon message={rec.err} style={{ marginTop: 8 }} />}
      {phase === 'done' && (
        <div className="phase done">
          {rec.url ? <audio controls src={rec.url} /> : <Text type="secondary">(không có bản ghi)</Text>}
          {rec.text && <div className="live-text">Máy nghe được: “{rec.text}”</div>}
          <Button size="small" icon={<ReloadOutlined />} onClick={() => setPhase('idle')}>Làm lại</Button>
        </div>
      )}
    </div>
  )
}

export function SpeakingSession({ task, item, exam, onFinish }) {
  const [step, setStep] = useState(task.id === 'respond-info' ? 'read' : 'main')
  const [results, setResults] = useState({})
  const [sub, setSub] = useState(0)
  const subs = item.sub_questions || []
  const multi = subs.length > 0
  const finished = multi ? Object.keys(results).length >= subs.length : !!results[0]
  useEffect(() => { if (finished) onFinish?.(results) }, [finished]) // eslint-disable-line
  const showSample = !exam && finished
  const respSecs = [].concat(task.response_seconds ?? [15, 15, 30])

  return (
    <Card size="small" className="mb" title={<Text type="secondary" style={{ fontWeight: 400 }}>{item.id}</Text>} extra={<LevelBadge level={item.level} />}>
      {item.prompt && <div className={task.id === 'read-aloud' ? 'read-text' : 'prompt'}>{item.prompt}</div>}
      {task.id !== 'read-aloud' && item.prompt && !exam && <SpeakButton text={item.prompt} audio={item.prompt_audio} label="Nghe đề" small />}
      {item.image && <SceneImage src={item.image} alt="Tranh mô tả" />}
      {item.context && <pre className="context">{item.context}</pre>}
      {step === 'read' && <div className="phase prep">📄 Đọc thông tin (45 giây) <Timer seconds={task.reading_seconds || 45} onEnd={() => setStep('main')} /> <Button size="small" onClick={() => setStep('main')}>Bắt đầu nghe câu hỏi</Button></div>}
      {step === 'main' && !multi && (
        <Turn prep={task.prep_seconds} response={respSecs[0]} autoStart={exam}
          question={task.id === 'express-opinion' ? item.prompt : null} questionAudio={item.prompt_audio} readQuestion={task.id === 'express-opinion'}
          onDone={(r) => setResults({ 0: r })} />
      )}
      {step === 'main' && multi && subs.map((q, k) => k <= sub && (
        <div key={k} className="sub-q">
          <b>Câu {k + 1}</b>
          <Turn question={q.q} questionAudio={q.q_audio} readQuestion prep={q.prep_seconds ?? 3} response={q.response_seconds ?? respSecs[k] ?? 15}
            autoStart={k > 0 || exam} showText={false} repeatQuestion={task.id === 'respond-info' && k === 2}
            onDone={(r) => { setResults((x) => ({ ...x, [k]: r })); if (k === sub && k < subs.length - 1) setTimeout(() => setSub(k + 1), 800) }} />
          {showSample && q.sample && <div className="sample"><b>Mẫu:</b> {q.sample} <SpeakButton text={q.sample} audio={q.sample_audio} small /></div>}
        </div>
      ))}
      {task.id === 'read-aloud' && results[0]?.text && <Alert style={{ marginTop: 10 }} type="info" showIcon message={<>Độ khớp từ (ước lượng bằng nhận diện giọng nói): <b>{readAccuracy(item.prompt, results[0].text)}%</b></>} />}
      {showSample && (item.sample || item.pronunciation_notes_vi) && (
        <div className="sample-block">
          {item.sample && <><Title level={5}>📗 Bài mẫu</Title><p>{item.sample} <SpeakButton text={item.sample} audio={item.sample_audio} small label="Nghe mẫu" /></p></>}
          {item.sample_vi && <Paragraph type="secondary">{item.sample_vi}</Paragraph>}
          {item.pronunciation_notes_vi?.length > 0 && <><Title level={5}>🗣 Ghi chú phát âm</Title><ul>{item.pronunciation_notes_vi.map((n, i) => <li key={i}><Markdown text={n} /></li>)}</ul></>}
        </div>
      )}
    </Card>
  )
}

export function SpeakingHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  if (!m) return <Loading error={error} />
  const ORDER = ['read-aloud', 'describe-picture', 'respond-questions', 'respond-info', 'express-opinion']
  return (
    <div>
      <PageHeader title="🎤 Speaking" subtitle="11 câu · ~20 phút · 0–200 điểm. Bấm giờ đúng như đề, ghi âm để tự nghe lại và so với bài mẫu." />
      {!recognitionSupported() && <Alert className="mb" type="info" showIcon message="Trình duyệt này không có nhận diện giọng nói — vẫn ghi âm được. Dùng Chrome/Edge để xem chữ máy nghe được." />}
      <Row gutter={[16, 16]}>
        {m.speaking.map((t) => {
          const s = strat?.parts?.find((x) => x.key === 'S' + (ORDER.indexOf(t.id) + 1))
          return (
            <Col key={t.id} xs={24} md={12}>
              <Card title={PART_NAMES.speaking[t.id] || t.title_vi} extra={<Tag color="orange" bordered={false}>{t.count} đề</Tag>} style={{ height: '100%' }}>
                <Paragraph type="secondary">{t.title}{s?.format_vi ? ' — ' + s.format_vi : ''}</Paragraph>
                <Link to={`/speaking/${t.id}`}><Button type="primary">Luyện tập</Button></Link>
              </Card>
            </Col>
          )
        })}
      </Row>
    </div>
  )
}

export function SpeakingPractice() {
  const { task: taskId } = useParams()
  const { data: m } = useManifest()
  const entry = m?.speaking.find((s) => s.id === taskId)
  const { data: task, error } = useData(entry?.file)
  const t = useTask()
  const [idx, setIdx] = useState(0)
  const answers = useStore((s) => s.answers)
  const [order, setOrder] = useState(null)
  useEffect(() => { if (task) setOrder(pickItems(task.items, 0)) }, [task])
  if (!task || !order) return <Loading error={error} />
  if (!order.length) return <Empty>Chưa có đề.</Empty>
  const item = order[idx % order.length]
  return (
    <div>
      <PageHeader back="/speaking" title={PART_NAMES.speaking[task.id] || task.title_vi} subtitle={`${task.title} · chuẩn bị ${task.prep_seconds ?? 3}s · trả lời ${[].concat(task.response_seconds ?? [15, 30]).join('/')}s`} />
      <Collapse title="📋 Tiêu chí chấm, chiến lược & mẫu câu">
        {task.scoring_vi && <><b>Tiêu chí chấm:</b><ul>{task.scoring_vi.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {task.strategy_vi && <><b>Chiến lược:</b><ul>{task.strategy_vi.map((x, i) => <li key={i}><Markdown text={x} /></li>)}</ul></>}
        {task.templates?.length > 0 && <><b>Mẫu câu:</b><ul>{task.templates.map((x, i) => <li key={i}><i>{x.label_vi}:</i> {x.en}</li>)}</ul></>}
      </Collapse>
      <div style={{ height: 12 }} />
      <SpeakingSession key={item.id + idx} task={task} item={item} onFinish={() => { recordAnswer(item.id, true); t.complete() }} />
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Text type="secondary">Đề {(idx % order.length) + 1}/{order.length} {answers[item.id] ? '· đã luyện' : ''}</Text>
        <Button type="primary" onClick={() => { stop(); setIdx(idx + 1) }}>Đề tiếp →</Button>
      </Space>
    </div>
  )
}
