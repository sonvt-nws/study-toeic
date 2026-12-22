import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { asset, useData, useManifest } from '../lib/data'
import { getState, pickItems, recordAnswer, updateSilent, useStore } from '../lib/store'
import { PART_NAMES, useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { Collapse, Empty, LevelBadge, Loading, PageHeader, Timer } from '../components/ui'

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
  const [checks, setChecks] = useState({})
  const minutes = task.id === 'picture-sentence' ? 2 : task.minutes || 10
  useEffect(() => {
    const id = setTimeout(() => updateSilent((s) => { s.writing[item.id] = { ...(s.writing[item.id] || {}), text, ts: Date.now() } }), 500)
    return () => clearTimeout(id)
  }, [text, item.id])
  const wc = countWords(text)
  const kwOk = item.keywords?.map((k) => new RegExp('\\b' + k.slice(0, Math.max(3, k.length - 2)), 'i').test(text))
  const list = CHECKLIST[task.id] || []
  return (
    <div className="card writing-item">
      <div className="row-between"><span className="muted">{item.id}</span><LevelBadge level={item.level} /></div>
      {item.image && <img className="scene" src={asset(item.image)} alt="Tranh" />}
      {item.keywords && <div className="keywords">Từ cho sẵn: {item.keywords.map((k, i) => <span key={k} className={'kw' + (kwOk?.[i] ? ' ok' : '')}>{k}</span>)}</div>}
      {item.prompt && <pre className="email-prompt">{item.prompt}</pre>}
      {item.directions && <div className="directions"><b>Directions:</b> {item.directions}</div>}
      <div className="row-between editor-bar">
        <Timer seconds={minutes * 60} running={!submitted} label="Còn" />
        <span className={'wc' + (task.id === 'opinion-essay' && wc >= 300 ? ' ok' : '')}>{wc} từ</span>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} disabled={submitted && exam}
        rows={task.id === 'picture-sentence' ? 3 : task.id === 'email-response' ? 10 : 18}
        placeholder={task.id === 'picture-sentence' ? 'Viết 1 câu dùng cả hai từ…' : 'Bắt đầu viết…'} spellCheck={false} />
      {!submitted ? (
        <button className="btn" onClick={() => { setSubmitted(true); onSubmit?.(text) }}>Nộp bài & xem mẫu</button>
      ) : !exam && (
        <>
          <div className="checklist">
            <b>Tự chấm theo tiêu chí:</b>
            {list.map((c, i) => (
              <label key={i}><input type="checkbox" checked={!!checks[i]} onChange={() => setChecks({ ...checks, [i]: !checks[i] })} /> {c}</label>
            ))}
            <small className="muted">Đạt {Object.values(checks).filter(Boolean).length}/{list.length}</small>
          </div>
          <div className="sample-block">
            <h4>📗 Bài mẫu</h4>
            {(item.samples || []).map((s, i) => <pre key={i} className="sample-text">{s}</pre>)}
            {item.notes_vi && <Markdown text={item.notes_vi} />}
          </div>
          <button className="btn ghost" onClick={() => setSubmitted(false)}>Sửa lại bài</button>
        </>
      )}
    </div>
  )
}

export function WritingHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="📝 Writing" subtitle="8 câu · ~60 phút · thang 0–200. Viết trực tiếp, bản nháp tự lưu, tự chấm theo checklist và so sánh bài mẫu." />
      <div className="grid-3">
        {m.writing.map((t, k) => {
          const s = strat?.parts?.find((x) => x.key === 'W' + (k + 1))
          return (
            <div key={t.id} className="card part-card">
              <h3>{PART_NAMES.writing[t.id] || t.title_vi}</h3>
              <p className="muted">{t.title} · {t.count} đề</p>
              {s?.format_vi && <p><small>{s.format_vi}</small></p>}
              <Link className="btn" to={`/writing/${t.id}`}>Luyện tập</Link>
            </div>
          )
        })}
      </div>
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
      {batch.map((item) => (
        <WritingEditor key={item.id + idx} task={task} item={item} onSubmit={() => { recordAnswer(item.id, true); t.complete() }} />
      ))}
      <div className="row-between">
        <span className="muted">{answers[batch[0].id] ? 'Đã luyện đề này' : ''}</span>
        <button className="btn" onClick={() => setIdx(idx + per)}>Đề tiếp →</button>
      </div>
    </div>
  )
}
