import React, { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { asset, useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, useStore } from '../lib/store'
import { createRecognizer, recognitionSupported, speak, stop } from '../lib/tts'
import { PART_NAMES, useTask } from '../lib/tasks'
import Markdown from '../components/Markdown'
import { Collapse, Empty, LevelBadge, Loading, PageHeader, SpeakButton, Timer } from '../components/ui'

/* ---------- Ghi âm + nhận diện giọng nói ---------- */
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
      r.onstop = () => {
        setUrl(URL.createObjectURL(new Blob(chunks.current, { type: r.mimeType || 'audio/webm' })))
        stream.getTracks().forEach((t) => t.stop())
      }
      r.start()
      rec.current = r
    } catch (e) {
      setErr('Không truy cập được micro: ' + e.message)
    }
    if (recognitionSupported()) {
      try { sr.current = createRecognizer(setText); sr.current?.start() } catch { /* ignore */ }
    }
  }
  const stopRec = () => {
    try { rec.current?.state === 'recording' && rec.current.stop() } catch { /* ignore */ }
    try { sr.current?.stop() } catch { /* ignore */ }
    rec.current = null
  }
  useEffect(() => () => stopRec(), [])
  return { start, stop: stopRec, url, text, err }
}

const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean)
function readAccuracy(target, said) {
  const t = words(target)
  const s = new Set(words(said))
  if (!t.length) return 0
  return Math.round((t.filter((w) => s.has(w)).length / t.length) * 100)
}

/**
 * Một lượt nói: (đọc thông tin) → (nghe câu hỏi) → chuẩn bị → nói (ghi âm) → xong.
 */
function Turn({ question, readQuestion, prep, response, onDone, autoStart, showText, accent = 'US', repeatQuestion }) {
  const [phase, setPhase] = useState(autoStart ? 'listen' : 'idle')
  const rec = useRecorder()
  useEffect(() => {
    if (phase !== 'listen') return
    let alive = true
    ;(async () => {
      if (readQuestion && question) {
        await speak(question, { accent })
        if (repeatQuestion) { await new Promise((r) => setTimeout(r, 600)); await speak(question, { accent }) }
      }
      if (alive) setPhase(prep ? 'prep' : 'speak')
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  useEffect(() => {
    if (phase === 'speak') rec.start()
    if (phase === 'done') { rec.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  useEffect(() => { if (phase === 'done') onDone?.({ url: rec.url, text: rec.text }) }, [phase, rec.url]) // eslint-disable-line
  return (
    <div className="turn">
      {(showText || phase === 'done') && question && <div className="turn-q">{question}</div>}
      {phase === 'idle' && <button className="btn" onClick={() => setPhase('listen')}>▶ Bắt đầu</button>}
      {phase === 'listen' && <div className="phase">🔊 Đang đọc câu hỏi…</div>}
      {phase === 'prep' && <div className="phase prep">🧠 Chuẩn bị <Timer seconds={prep} onEnd={() => setPhase('speak')} /> <button className="btn ghost small" onClick={() => setPhase('speak')}>Nói luôn</button></div>}
      {phase === 'speak' && (
        <div className="phase speak">
          <span className="rec-dot" /> Đang ghi âm — hãy nói! <Timer seconds={response} onEnd={() => setPhase('done')} />
          <button className="btn ghost small" onClick={() => setPhase('done')}>Dừng</button>
          {rec.text && <div className="live-text">“{rec.text}”</div>}
        </div>
      )}
      {rec.err && <div className="error-text">{rec.err}</div>}
      {phase === 'done' && (
        <div className="phase done">
          {rec.url ? <audio controls src={rec.url} /> : <small className="muted">(không có bản ghi)</small>}
          {rec.text && <div className="live-text">Máy nghe được: “{rec.text}”</div>}
          <button className="btn ghost small" onClick={() => setPhase('idle')}>↺ Làm lại</button>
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

  return (
    <div className="card speaking-item">
      <div className="row-between"><span className="muted">{item.id}</span><LevelBadge level={item.level} /></div>
      {item.prompt && <div className={task.id === 'read-aloud' ? 'read-text' : 'prompt'}>{item.prompt}</div>}
      {task.id !== 'read-aloud' && item.prompt && !exam && <SpeakButton text={item.prompt} label="Nghe đề" small />}
      {item.image && <img className="scene" src={asset(item.image)} alt="Tranh mô tả" />}
      {item.context && (step !== 'read' || true) && <pre className="context">{item.context}</pre>}
      {step === 'read' && (
        <div className="phase prep">📄 Đọc thông tin (45 giây) <Timer seconds={45} onEnd={() => setStep('main')} /> <button className="btn ghost small" onClick={() => setStep('main')}>Bắt đầu nghe câu hỏi</button></div>
      )}
      {step === 'main' && !multi && (
        <Turn prep={task.prep_seconds} response={task.response_seconds} autoStart={exam}
          question={task.id === 'express-opinion' ? item.prompt : null} readQuestion={task.id === 'express-opinion'}
          onDone={(r) => setResults({ 0: r })} />
      )}
      {step === 'main' && multi && subs.map((q, k) => k <= sub && (
        <div key={k} className="sub-q">
          <b>Câu {k + 1}</b>
          <Turn question={q.q} readQuestion prep={q.prep_seconds ?? 3} response={q.response_seconds ?? (k === 2 ? 30 : 15)}
            autoStart={k > 0 || exam} showText={task.id !== 'respond-info' && task.id !== 'respond-questions' ? true : false}
            repeatQuestion={task.id === 'respond-info' && k === 2}
            onDone={(r) => { setResults((x) => ({ ...x, [k]: r })); if (k === sub && k < subs.length - 1) setTimeout(() => setSub(k + 1), 800) }} />
          {showSample && q.sample && <div className="sample"><b>Mẫu:</b> {q.sample} <SpeakButton text={q.sample} small /></div>}
        </div>
      ))}
      {task.id === 'read-aloud' && results[0]?.text && (
        <div className="callout-static">🎯 Độ khớp từ (ước lượng bằng nhận diện giọng nói): <b>{readAccuracy(item.prompt, results[0].text)}%</b></div>
      )}
      {showSample && (item.sample || item.pronunciation_notes_vi) && (
        <div className="sample-block">
          {item.sample && <><h4>📗 Bài mẫu</h4><p>{item.sample} <SpeakButton text={item.sample} small label="Nghe mẫu" /></p></>}
          {item.sample_vi && <p className="muted">{item.sample_vi}</p>}
          {task.id === 'read-aloud' && <p><SpeakButton text={item.prompt} label="Nghe đọc mẫu" /></p>}
          {item.pronunciation_notes_vi?.length > 0 && <><h4>🗣 Ghi chú phát âm</h4><ul>{item.pronunciation_notes_vi.map((n, i) => <li key={i}><Markdown text={n} /></li>)}</ul></>}
        </div>
      )}
    </div>
  )
}

export function SpeakingHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="🎤 Speaking" subtitle="11 câu · ~20 phút · thang 0–200. Luyện có bấm giờ đúng như đề, ghi âm để tự nghe lại và so với bài mẫu." />
      {!recognitionSupported() && <div className="card note">ℹ️ Trình duyệt này không có nhận diện giọng nói — vẫn ghi âm được. Dùng Chrome/Edge để xem chữ máy nghe được.</div>}
      <div className="grid-2">
        {m.speaking.map((t) => {
          const s = strat?.parts?.find((x) => x.key === 'S' + (['read-aloud', 'describe-picture', 'respond-questions', 'respond-info', 'express-opinion'].indexOf(t.id) + 1))
          return (
            <div key={t.id} className="card part-card">
              <h3>{PART_NAMES.speaking[t.id] || t.title_vi}</h3>
              <p className="muted">{t.title} · {t.count} đề</p>
              {s?.format_vi && <p><small>{s.format_vi}</small></p>}
              <Link className="btn" to={`/speaking/${t.id}`}>Luyện tập</Link>
            </div>
          )
        })}
      </div>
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
  useEffect(() => { if (task) setOrder(pickItems(task.items, 0)) }, [task]) // eslint-disable-line
  if (!task || !order) return <Loading error={error} />
  if (!order.length) return <Empty>Chưa có đề.</Empty>
  const item = order[idx % order.length]
  return (
    <div>
      <PageHeader back="/speaking" title={PART_NAMES.speaking[task.id] || task.title_vi} subtitle={`${task.title} · chuẩn bị ${task.prep_seconds ?? 3}s · trả lời ${[].concat(task.response_seconds ?? [15, 30]).join("/")}s`} />
      <Collapse title="📋 Tiêu chí chấm & chiến lược">
        {task.scoring_vi && <><b>Tiêu chí chấm:</b><ul>{task.scoring_vi.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {task.strategy_vi && <><b>Chiến lược:</b><ul>{task.strategy_vi.map((x, i) => <li key={i}><Markdown text={x} /></li>)}</ul></>}
        {task.templates?.length > 0 && <><b>Mẫu câu:</b><ul>{task.templates.map((x, i) => <li key={i}><i>{x.label_vi}:</i> {x.en}</li>)}</ul></>}
      </Collapse>
      <SpeakingSession key={item.id + idx} task={task} item={item} onFinish={() => { recordAnswer(item.id, true); t.complete() }} />
      <div className="row-between">
        <span className="muted">Đề {(idx % order.length) + 1}/{order.length} {answers[item.id] ? '· đã luyện' : ''}</span>
        <button className="btn" onClick={() => { stop(); setIdx(idx + 1) }}>Đề tiếp →</button>
      </div>
    </div>
  )
}
