import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { loadPartItems, useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, useStore } from '../lib/store'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Empty, LevelBadge, Loading, MCQ, PageHeader, ScoreSummary, Timer } from '../components/ui'

const DEFAULT_COUNT = { 5: 15, 6: 2, '7s': 3, '7m': 1 }
const SEC_PER_Q = { 5: 20, 6: 30, '7s': 55, '7m': 60 } // thời gian mục tiêu/câu để kịp 75 phút

function Passage({ p }) {
  const paras = String(p.text || '').split(/\n/)
  return (
    <div className="passage">
      {p.title && <div className="passage-title">{p.title.split('\n').map((t, i) => <div key={i}>{t}</div>)}</div>}
      {paras.map((para, i) => (para.trim() === '' ? <div key={i} className="sp" /> : (
        <p key={i}>{para.split(/(\[\d\])/g).map((seg, j) => (/^\[\d\]$/.test(seg) ? <span key={j} className="blank">{seg}</span> : seg))}</p>
      )))}
    </div>
  )
}

export function ReadingItem({ item, chosen = {}, onChoose, reveal, number }) {
  const all = item.questions.every((_, i) => chosen[i] !== undefined)
  const show = reveal === undefined ? all : reveal
  return (
    <div className="card reading-item">
      <div className="row-between">
        <span className="muted">{number ? `#${number} · ` : ''}{item.id} · {item.doc_type}{item.passages.length > 1 ? ` · ${item.passages.length} đoạn` : ''}</span>
        <LevelBadge level={item.level} />
      </div>
      <div className="reading-layout">
        <div className="passages">{item.passages.map((p, i) => <Passage key={i} p={p} />)}</div>
        <div className="questions">
          {item.questions.map((q, qi) => (
            <MCQ key={qi} numberLabel={/^\[\d\]$/.test(q.q) ? null : qi + 1} q={/^\[\d\]$/.test(q.q) ? `Chỗ trống ${q.q}` : q.q}
              options={q.options} answer={q.answer} explain={q.explain_vi} chosen={chosen[qi]} reveal={reveal}
              onChoose={(c, ok) => onChoose?.(qi, c, ok)} />
          ))}
          {show && item.translation_vi && <Collapse title="Bản dịch / tóm tắt tiếng Việt"><p>{item.translation_vi}</p></Collapse>}
        </div>
      </div>
    </div>
  )
}

export function Part5Item({ item, chosen, onChoose, reveal, number }) {
  return (
    <div className="card">
      <div className="row-between"><span className="muted">{item.category}</span><LevelBadge level={item.level} /></div>
      <MCQ numberLabel={number} q={item.q} options={item.options} answer={item.answer} chosen={chosen} reveal={reveal}
        explain={<>{item.explain_vi}{item.translation_vi && <div className="muted">🇻🇳 {item.translation_vi}</div>}</>}
        onChoose={onChoose} />
    </div>
  )
}

export function ReadingHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  const answers = useStore((s) => s.answers)
  if (!m) return <Loading error={error} />
  const groups = ['5', '6', '7s', '7m'].map((k) => ({ key: k, files: m.reading.filter((r) => r.key === k) })).filter((g) => g.files.length)
  return (
    <div>
      <PageHeader title="📖 Reading" subtitle="100 câu · 75 phút · Part 5, 6, 7 · điểm 5–495" />
      {strat?.time_management_vi && (
        <div className="card callout-static"><b>⏱ Phân bổ 75 phút:</b><ul>{strat.time_management_vi.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
      )}
      <div className="grid-2">
        {groups.map((g) => {
          const s = strat?.parts?.find((x) => x.key === 'R' + g.key[0])
          const prefix = g.key === '5' ? 'r5-' : g.key === '6' ? 'r6-' : g.key === '7s' ? 'r7s-' : 'r7m-'
          const done = Object.entries(answers).filter(([k]) => k.startsWith(prefix))
          const c = done.reduce((a, [, v]) => a + v.c, 0)
          const w = done.reduce((a, [, v]) => a + v.w, 0)
          return (
            <div key={g.key} className="card part-card">
              <h3>{PART_NAMES.reading[g.key]}</h3>
              {s && <p className="muted">{s.format_vi}</p>}
              <p><small>Ngân hàng: {g.files.reduce((a, f) => a + f.questions, 0)} câu · Độ chính xác: {c + w ? Math.round((c / (c + w)) * 100) + '%' : '—'}</small></p>
              <div className="btn-row">
                <Link className="btn" to={`/reading/${g.key}`}>Luyện tập</Link>
                {g.key === '5' && g.files.map((f) => <Link key={f.file} className="btn ghost small" to={`/reading/5?set=${f.set}&count=30`}>{f.title || 'Set ' + f.set}</Link>)}
              </div>
              {s && <Collapse title="Mẹo & bẫy"><ul>{s.tips_vi.map((t, i) => <li key={i}>{t}</li>)}</ul>{s.traps_vi && <><b>Bẫy thường gặp</b><ul>{s.traps_vi.map((t, i) => <li key={i}>{t}</li>)}</ul></>}</Collapse>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ReadingPractice() {
  const { part } = useParams()
  const [sp] = useSearchParams()
  const set = sp.get('set')
  const { data: m } = useManifest()
  const task = useTask()
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [chosen, setChosen] = useState({})
  const [round, setRound] = useState(0)
  const [finished, setFinished] = useState(false)
  const count = task.count || DEFAULT_COUNT[part] || 5

  useEffect(() => {
    if (!m) return
    const files = m.reading.filter((r) => r.key === part && (!set || String(r.set) === set))
    Promise.all(files.map((f) => loadPartItems({ reading: [f] }, 'reading', f.part))).then((arr) => {
      const all = arr.flat()
      setItems(set ? all.slice(0, count) : pickItems(all, count, { level: task.level }))
      setChosen({}); setFinished(false)
    }).catch(setError)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, part, set, round])

  const stats = useMemo(() => {
    let c = 0, n = 0
    items?.forEach((it, k) => {
      if (part === '5') { n++; if (chosen[k] === it.answer) c++ }
      else it.questions.forEach((q, qi) => { n++; if (chosen[k]?.[qi] === q.answer) c++ })
    })
    return { c, n }
  }, [items, chosen, part])

  if (!items) return <Loading error={error} />
  if (!items.length) return <Empty>Chưa có dữ liệu.</Empty>
  const answeredN = part === '5' ? Object.keys(chosen).length : Object.values(chosen).reduce((a, x) => a + Object.keys(x).length, 0)
  return (
    <div>
      <PageHeader back="/reading" title={PART_NAMES.reading[part]} subtitle={`${stats.n} câu · mục tiêu ${Math.round((stats.n * SEC_PER_Q[part]) / 60)} phút`}>
        {!finished && <Timer countUp seconds={0} label="Thời gian" />}
      </PageHeader>
      {part === '5'
        ? items.map((it, k) => (
          <Part5Item key={it.id + round} item={it} number={k + 1} chosen={chosen[k]}
            onChoose={(c, ok) => { recordAnswer(it.id, ok); setChosen({ ...chosen, [k]: c }) }} />
        ))
        : items.map((it, k) => (
          <ReadingItem key={it.id + round} item={it} number={k + 1} chosen={chosen[k]}
            onChoose={(qi, c, ok) => { recordAnswer(`${it.id}:${qi}`, ok); setChosen({ ...chosen, [k]: { ...(chosen[k] || {}), [qi]: c } }) }} />
        ))}
      {answeredN >= stats.n ? (
        <>
          {!finished && <div className="center"><button className="btn" onClick={() => { setFinished(true); task.complete() }}>Hoàn thành</button></div>}
          {finished && <ScoreSummary correct={stats.c} total={stats.n} onRetry={() => { setRound(round + 1); window.scrollTo(0, 0) }} />}
        </>
      ) : <p className="muted center">Đã làm {answeredN}/{stats.n} · đúng {stats.c}</p>}
    </div>
  )
}
