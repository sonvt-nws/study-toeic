import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LETTERS } from '../lib/data'
import { speak, stop } from '../lib/tts'

export function Loading({ error }) {
  if (error) return <div className="card error">⚠️ {String(error.message || error)}</div>
  return <div className="loading"><span className="spinner" /> Đang tải…</div>
}

export function PageHeader({ title, subtitle, back, children }) {
  return (
    <header className="page-header">
      {back && <Link className="back" to={back}>← Quay lại</Link>}
      <div className="page-header-row">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {children && <div className="page-header-actions">{children}</div>}
      </div>
    </header>
  )
}

export function Progress({ value, max = 100, label }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="progress" title={label || `${pct}%`}>
      <div className="progress-bar" style={{ width: pct + '%' }} />
    </div>
  )
}

export function LevelBadge({ level }) {
  if (!level) return null
  const t = { 1: 'Cơ bản', 2: 'Trung cấp', 3: 'Nâng cao' }[level]
  return <span className={'badge lv' + level}>{t}</span>
}

export function SpeakButton({ text, accent = 'US', gender = 'W', small, label }) {
  return (
    <button
      type="button"
      className={'btn-icon' + (small ? ' small' : '')}
      title="Nghe phát âm"
      onClick={(e) => { e.stopPropagation(); stop(); speak(text, { accent, gender }) }}
    >🔊{label && <span> {label}</span>}</button>
  )
}

/**
 * Một câu hỏi trắc nghiệm. Gọi onAnswer(index, correct) khi chọn.
 * hideText: Part 1/2 — chỉ hiện (A)(B)(C) cho tới khi đã trả lời.
 */
export function MCQ({ q, options, answer, explain, chosen, onChoose, hideText, numberLabel, showLetters = true, reveal }) {
  // reveal: undefined = luyện tập (chọn là hiện đáp án); false = chế độ thi (được đổi đáp án); true = hiện đáp án
  const picked = chosen !== undefined && chosen !== null
  const done = reveal === undefined ? picked : reveal
  return (
    <div className="mcq">
      {q && <div className="mcq-q">{numberLabel && <b>{numberLabel}. </b>}{q}</div>}
      <div className="mcq-options">
        {options.map((o, i) => {
          let cls = 'opt'
          if (!done && i === chosen) cls += ' selected'
          if (done) {
            if (i === answer) cls += ' correct'
            else if (i === chosen) cls += ' wrong'
            else cls += ' dim'
          }
          return (
            <button key={i} className={cls} disabled={done} onClick={() => onChoose?.(i, i === answer)}>
              {showLetters && <span className="letter">{LETTERS[i]}</span>}
              <span className="opt-text">{hideText && !done ? <i className="muted">({LETTERS[i]}) — nghe và chọn</i> : o}</span>
            </button>
          )
        })}
      </div>
      {done && picked !== undefined && explain && (
        <div className={'explain ' + (chosen === answer ? 'ok' : 'bad')}>
          <b>{chosen === answer ? '✅ Chính xác!' : !picked ? `⚪ Chưa trả lời — đáp án đúng: ${LETTERS[answer]}` : `❌ Đáp án đúng: ${LETTERS[answer]}`}</b>
          <div>{explain}</div>
        </div>
      )}
    </div>
  )
}

export function Timer({ seconds, running = true, onEnd, label, countUp }) {
  const [t, setT] = useState(seconds || 0)
  const endRef = useRef(onEnd)
  endRef.current = onEnd
  useEffect(() => { setT(seconds || 0) }, [seconds])
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      setT((x) => {
        if (countUp) return x + 1
        if (x <= 1) { clearInterval(id); setTimeout(() => endRef.current?.(), 0); return 0 }
        return x - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [running, countUp, seconds])
  const mm = String(Math.floor(t / 60)).padStart(2, '0')
  const ss = String(t % 60).padStart(2, '0')
  const warn = !countUp && seconds && t <= Math.min(10, seconds * 0.2)
  return <span className={'timer' + (warn ? ' warn' : '')}>{label && <small>{label} </small>}⏱ {mm}:{ss}</span>
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.value} className={'tab' + (t.value === value ? ' active' : '')} onClick={() => onChange(t.value)}>{t.label}</button>
      ))}
    </div>
  )
}

export function Collapse({ title, children, open: initial = false }) {
  const [open, setOpen] = useState(initial)
  return (
    <div className={'collapse' + (open ? ' open' : '')}>
      <button className="collapse-head" onClick={() => setOpen(!open)}>
        <span>{open ? '▾' : '▸'} {title}</span>
      </button>
      {open && <div className="collapse-body">{children}</div>}
    </div>
  )
}

export function Empty({ children }) {
  return <div className="card empty">{children}</div>
}

export function ScoreSummary({ correct, total, onRetry, extra }) {
  const pct = total ? Math.round((correct / total) * 100) : 0
  const msg = pct >= 90 ? 'Xuất sắc! Mức 900+ 🎉' : pct >= 75 ? 'Tốt lắm, tiếp tục giữ phong độ 💪' : pct >= 50 ? 'Khá — xem lại giải thích các câu sai nhé.' : 'Cần ôn thêm — đọc lại lý thuyết rồi làm lại.'
  return (
    <div className="card score-summary">
      <div className="big-score">{correct}/{total}</div>
      <Progress value={correct} max={total} />
      <p><b>{pct}%</b> — {msg}</p>
      {extra}
      {onRetry && <button className="btn" onClick={onRetry}>Làm lượt mới</button>}
    </div>
  )
}
