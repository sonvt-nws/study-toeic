import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { asset, loadPartItems, LETTERS, useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, update, useStore } from '../lib/store'
import { accentFor, playSequence, stop, ttsSupported } from '../lib/tts'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Empty, LevelBadge, Loading, MCQ, PageHeader, Progress, ScoreSummary } from '../components/ui'

const DEFAULT_COUNT = { 1: 6, 2: 10, 3: 3, 4: 3 }
const ACCENT_NAME = { US: '🇺🇸 Mỹ', UK: '🇬🇧 Anh', AU: '🇦🇺 Úc', CA: '🇨🇦 Canada' }

/** Chuỗi audio cho từng loại item (giống thứ tự đọc trong đề thật). */
export function audioParts(item, part) {
  const acc = item.accent || 'US'
  if (part === 1) return item.options.map((o, i) => ({ text: `(${LETTERS[i]}) ${o}`, accent: acc, speaker: 'M', pause: 700 }))
  if (part === 2) {
    const other = acc === 'US' ? 'UK' : 'US'
    return [
      { text: item.question, accent: acc, speaker: 'W', pause: 900 },
      ...item.options.map((o, i) => ({ text: `(${LETTERS[i]}) ${o}`, accent: other, speaker: 'M', pause: 700 })),
    ]
  }
  return item.script.map((l) => ({ text: l.text, accent: accentFor(acc, l.speaker), speaker: l.speaker || 'W', pause: 450 }))
}

export function Graphic({ g }) {
  if (!g) return null
  return (
    <div className="graphic">
      {g.title && <b>{g.title}</b>}
      {g.rows ? (
        <table><tbody>{g.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody></table>
      ) : g.text ? <pre>{g.text}</pre> : null}
    </div>
  )
}

export function AudioControls({ item, part, autoPlay, onLine }) {
  const [playing, setPlaying] = useState(false)
  const play = async () => {
    setPlaying(true)
    await playSequence(audioParts(item, part), { onLine, audio: item.audio })
    setPlaying(false)
  }
  useEffect(() => {
    if (autoPlay) play()
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])
  return (
    <div className="audio-controls">
      {!playing ? <button className="btn" onClick={play}>▶ Nghe {part >= 3 ? 'bài' : ''}</button> : <button className="btn ghost" onClick={() => { stop(); setPlaying(false) }}>■ Dừng</button>}
      <span className="muted small">Giọng: {ACCENT_NAME[item.accent] || item.accent}</span>
      {!ttsSupported() && <span className="error-text">Trình duyệt không hỗ trợ đọc — dùng Chrome/Edge.</span>}
    </div>
  )
}

function Transcript({ item, part, active }) {
  const lines = part === 1 ? item.options.map((o, i) => ({ speaker: '', text: `(${LETTERS[i]}) ${o}` }))
    : part === 2 ? [{ speaker: 'Q', text: item.question }, ...item.options.map((o, i) => ({ speaker: LETTERS[i], text: o }))]
      : item.script
  return (
    <div className="transcript">
      {lines.map((l, i) => (
        <p key={i} className={i === active ? 'active' : ''}>
          {l.speaker && <b className="spk">{l.speaker}: </b>}{l.text}
        </p>
      ))}
      {item.translation_vi && <Collapse title="Bản dịch tiếng Việt"><p>{item.translation_vi}</p></Collapse>}
    </div>
  )
}

/**
 * Hiển thị 1 item listening. chosen = { qi: optionIndex } ; reveal: xem MCQ.
 */
export function ListeningItem({ item, part, chosen = {}, onChoose, reveal, autoPlay, number }) {
  const [active, setActive] = useState(-1)
  const qs = part <= 2 ? [{ q: part === 1 ? 'Chọn câu mô tả đúng nhất bức tranh.' : 'Chọn câu trả lời phù hợp nhất.', options: item.options, answer: item.answer, explain_vi: item.explain_vi }] : item.questions
  const allAnswered = qs.every((_, i) => chosen[i] !== undefined)
  const showTranscript = reveal === undefined ? allAnswered : reveal
  return (
    <div className="card listening-item">
      <div className="row-between">
        <span className="muted">{number ? `#${number} · ` : ''}{item.id} {item.talk_type ? `· ${item.talk_type}` : item.topic ? `· ${item.topic}` : ''}</span>
        <LevelBadge level={item.level} />
      </div>
      {item.image && <img className="scene" src={asset(item.image)} alt="Tranh Part 1" />}
      <AudioControls item={item} part={part} autoPlay={autoPlay} onLine={setActive} />
      <Graphic g={item.graphic} />
      {qs.map((q, qi) => (
        <MCQ key={qi} numberLabel={part >= 3 ? qi + 1 : null} q={q.q} options={q.options} answer={q.answer} explain={q.explain_vi}
          chosen={chosen[qi]} reveal={reveal} hideText={part <= 2}
          onChoose={(c, ok) => onChoose?.(qi, c, ok)} />
      ))}
      {showTranscript && <Collapse title="📜 Transcript (đọc lại & nghe nhại theo)" open={part >= 3}><Transcript item={item} part={part} active={active} /></Collapse>}
    </div>
  )
}

export function ListeningHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  const answers = useStore((s) => s.answers)
  if (!m) return <Loading error={error} />
  return (
    <div>
      <PageHeader title="🎧 Listening" subtitle="100 câu · ~45 phút · 4 part · điểm 5–495. Audio đọc bằng giọng máy Mỹ/Anh/Úc/Canada (giống đề thật dùng 4 giọng)." />
      <div className="grid-2">
        {m.listening.map((p) => {
          const s = strat?.parts?.find((x) => x.key === 'L' + p.part)
          const done = Object.entries(answers).filter(([k]) => k.startsWith(`l${p.part}-`))
          const c = done.reduce((a, [, v]) => a + v.c, 0)
          const w = done.reduce((a, [, v]) => a + v.w, 0)
          return (
            <div key={p.part} className="card part-card">
              <h3>{PART_NAMES.listening[p.part]}</h3>
              <p className="muted">{s?.format_vi || p.title}</p>
              <p><small>Ngân hàng: {p.count} {p.part >= 3 ? 'bài' : 'câu'} · Độ chính xác: {c + w ? Math.round((c / (c + w)) * 100) + '%' : '—'}</small></p>
              <div className="btn-row">
                <Link className="btn" to={`/listening/${p.part}`}>Luyện tập</Link>
                {[1, 2, 3].map((lv) => <Link key={lv} className="btn ghost small" to={`/listening/${p.part}?level=${lv}`}>Mức {lv}</Link>)}
              </div>
              {s && <Collapse title="Mẹo & bẫy"><ul>{s.tips_vi.map((t, i) => <li key={i}>{t}</li>)}</ul>{s.traps_vi && <><b>Bẫy thường gặp</b><ul>{s.traps_vi.map((t, i) => <li key={i}>{t}</li>)}</ul></>}</Collapse>}
            </div>
          )
        })}
      </div>
      <div className="card">
        <h3>🎯 Cách luyện nghe hiệu quả (4 bước)</h3>
        <ol>
          <li>Nghe & làm bài như thi thật (không xem transcript).</li>
          <li>Xem đáp án + giải thích, đánh dấu từ không nghe ra.</li>
          <li>Mở transcript, nghe lại từng câu, đọc theo (shadowing) đến khi khớp tốc độ.</li>
          <li>Nghe lại lần cuối không nhìn chữ — phải nghe rõ 100%.</li>
        </ol>
      </div>
    </div>
  )
}

export function ListeningPractice() {
  const { part: partStr } = useParams()
  const part = Number(partStr)
  const { data: m } = useManifest()
  const task = useTask()
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState({}) // itemIdx -> {qi: c}
  const [round, setRound] = useState(0)
  const count = task.count || DEFAULT_COUNT[part] || 5

  useEffect(() => {
    if (!m) return
    loadPartItems(m, 'listening', part).then((all) => {
      setItems(pickItems(all, count, { level: task.level }))
      setI(0); setChosen({})
    }).catch(setError)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, part, round, task.level])

  const stats = useMemo(() => {
    let c = 0, n = 0
    if (!items) return { c, n }
    items.forEach((it, k) => {
      const ch = chosen[k] || {}
      const qs = part <= 2 ? [it] : it.questions
      qs.forEach((q, qi) => { n++; if (ch[qi] === q.answer) c++ })
    })
    return { c, n }
  }, [items, chosen, part])

  if (!items) return <Loading error={error} />
  if (!items.length) return <Empty>Chưa có dữ liệu cho phần này.</Empty>
  const item = items[i]
  const finished = i >= items.length
  return (
    <div>
      <PageHeader back="/listening" title={PART_NAMES.listening[part]} subtitle={`Lượt luyện ${items.length} ${part >= 3 ? 'bài' : 'câu'}${task.level ? ' · mức ' + task.level : ''}`} />
      {!finished && <><Progress value={i} max={items.length} /><small className="muted">{i + 1}/{items.length}</small></>}
      {finished ? (
        <ScoreSummary correct={stats.c} total={stats.n} onRetry={() => setRound(round + 1)} extra={<p className="muted">Các câu sai sẽ được ưu tiên xuất hiện lại ở lượt sau.</p>} />
      ) : (
        <>
          <ListeningItem key={item.id} item={item} part={part} number={i + 1} autoPlay chosen={chosen[i]}
            onChoose={(qi, c, ok) => {
              recordAnswer(part <= 2 ? item.id : `${item.id}:${qi}`, ok)
              setChosen({ ...chosen, [i]: { ...(chosen[i] || {}), [qi]: c } })
            }} />
          <div className="row-between">
            <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>← Trước</button>
            <button className="btn" onClick={() => { stop(); if (i + 1 >= items.length) { task.complete(); update(() => {}) } setI(i + 1) }}>{i + 1 >= items.length ? 'Xem kết quả' : 'Tiếp →'}</button>
          </div>
        </>
      )}
    </div>
  )
}
