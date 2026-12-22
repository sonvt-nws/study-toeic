import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loadJSON, loadPartItems, shuffle, useManifest } from '../lib/data'
import { pickItems, recordAnswer, update, useStore } from '../lib/store'
import { stop } from '../lib/tts'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Loading, PageHeader, Timer } from '../components/ui'
import { ListeningItem } from './Listening'
import { Part5Item, ReadingItem } from './Reading'
import { SpeakingSession } from './Speaking'
import { WritingEditor } from './Writing'

/* Bảng quy đổi ước lượng (tỉ lệ đúng → điểm), dựa trên các bảng quy đổi phổ biến; điểm thật do ETS tính theo từng đề. */
const L_TABLE = [[0, 5], [0.3, 110], [0.5, 245], [0.6, 300], [0.7, 360], [0.8, 410], [0.9, 460], [0.95, 485], [1, 495]]
const R_TABLE = [[0, 5], [0.3, 95], [0.5, 215], [0.6, 275], [0.7, 330], [0.8, 385], [0.9, 440], [0.95, 470], [1, 495]]
function convert(p, table) {
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i]
    const [x0, y0] = table[i - 1]
    if (p <= x1) return Math.round((y0 + ((p - x0) / (x1 - x0)) * (y1 - y0)) / 5) * 5
  }
  return 495
}

const PLAN = {
  'mini-lr': { L: { 1: 3, 2: 8, 3: 3, 4: 2 }, R: { 5: 12, 6: 1, '7s': 6, '7m': 1 }, minutes: { L: 15, R: 25 } },
  'full-lr': { L: { 1: 6, 2: 25, 3: 13, 4: 10 }, R: { 5: 30, 6: 4, '7s': 29, '7m': 5 }, minutes: { L: 45, R: 75 } },
}

async function buildLR(m, plan) {
  const sections = { L: [], R: [] }
  for (const [part, n] of Object.entries(plan.L)) {
    const all = await loadPartItems(m, 'listening', part)
    pickItems(shuffle(all), n).forEach((item) => sections.L.push({ kind: 'L', part: Number(part), item }))
  }
  for (const [key, n] of Object.entries(plan.R)) {
    const files = m.reading.filter((r) => r.key === key)
    const all = (await Promise.all(files.map((f) => loadPartItems({ reading: [f] }, 'reading', f.part)))).flat()
    let picked
    if (key === '7s') {
      // chọn đoạn cho tới khi đủ số câu
      picked = []
      let q = 0
      for (const it of pickItems(shuffle(all), 0)) { if (q >= n) break; picked.push(it); q += it.questions.length }
    } else picked = pickItems(shuffle(all), n)
    picked.forEach((item) => sections.R.push({ kind: 'R', part: key, item }))
  }
  return sections
}

const nQ = (e) => (e.item.questions ? e.item.questions.length : 1)
const answerOf = (e, qi) => (e.item.questions ? e.item.questions[qi].answer : e.item.answer)

function LRTest({ type }) {
  const { data: m } = useManifest()
  const task = useTask()
  const plan = PLAN[type]
  const [sections, setSections] = useState(null)
  const [section, setSection] = useState('L')
  const [ans, setAns] = useState({}) // "L-3" -> {qi: c}
  const [done, setDone] = useState(false)
  const [started, setStarted] = useState(false)
  useEffect(() => { if (m) buildLR(m, plan).then(setSections) }, [m]) // eslint-disable-line

  const result = useMemo(() => {
    if (!sections) return null
    const r = {}
    for (const k of ['L', 'R']) {
      let c = 0, n = 0
      const byPart = {}
      sections[k].forEach((e, idx) => {
        for (let qi = 0; qi < nQ(e); qi++) {
          n++
          const ok = ans[`${k}-${idx}`]?.[qi] === answerOf(e, qi)
          if (ok) c++
          const bp = (byPart[e.part] = byPart[e.part] || { c: 0, n: 0 })
          bp.n++; if (ok) bp.c++
        }
      })
      r[k] = { c, n, byPart, score: convert(n ? c / n : 0, k === 'L' ? L_TABLE : R_TABLE) }
    }
    return r
  }, [sections, ans])

  if (!sections) return <Loading />
  const submit = () => {
    stop()
    setDone(true)
    sections.L.concat(sections.R).forEach((e) => {
      const k = `${e.kind}-${(e.kind === 'L' ? sections.L : sections.R).indexOf(e)}`
      for (let qi = 0; qi < nQ(e); qi++) {
        const id = e.item.questions ? `${e.item.id}:${qi}` : e.item.id
        if (ans[k]?.[qi] !== undefined) recordAnswer(id, ans[k][qi] === answerOf(e, qi))
      }
    })
    update((s) => {
      s.tests.push({ id: Date.now(), type, date: new Date().toISOString(), raw: { L: [result.L.c, result.L.n], R: [result.R.c, result.R.n] },
        scores: { L: result.L.score, R: result.R.score, total: result.L.score + result.R.score } })
    })
    task.complete()
    window.scrollTo(0, 0)
  }
  const list = sections[section]
  const answered = (k) => sections[k].reduce((a, e, idx) => a + Object.keys(ans[`${k}-${idx}`] || {}).length, 0)
  const total = (k) => sections[k].reduce((a, e) => a + nQ(e), 0)

  if (!started) {
    return (
      <div className="card center">
        <h2>{PART_NAMES.test[type]}</h2>
        <p>Listening: {total('L')} câu ({plan.minutes.L} phút) · Reading: {total('R')} câu ({plan.minutes.R} phút)</p>
        <p className="muted">Làm như thi thật: mỗi bài nghe chỉ bấm nghe 1 lần, không xem đáp án đến khi nộp. Chuẩn bị tai nghe, giấy nháp.</p>
        <button className="btn" onClick={() => setStarted(true)}>Bắt đầu làm bài</button>
      </div>
    )
  }
  return (
    <div>
      {done && (
        <div className="card score-summary">
          <h2>Kết quả ước tính</h2>
          <div className="score-row">
            <div><small>Listening</small><div className="big-score">{result.L.score}</div><small>{result.L.c}/{result.L.n} câu</small></div>
            <div><small>Reading</small><div className="big-score">{result.R.score}</div><small>{result.R.c}/{result.R.n} câu</small></div>
            <div><small>Tổng</small><div className="big-score accent">{result.L.score + result.R.score}</div><small>/990</small></div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>Part</th><th>Đúng</th><th>%</th></tr></thead><tbody>
            {['L', 'R'].flatMap((k) => Object.entries(result[k].byPart).map(([p, v]) => (
              <tr key={k + p}><td>{PART_NAMES[k === 'L' ? 'listening' : 'reading'][p]}</td><td>{v.c}/{v.n}</td><td>{Math.round((v.c / v.n) * 100)}%</td></tr>
            )))}
          </tbody></table></div>
          <p className="muted">Điểm quy đổi chỉ mang tính ước lượng. Kéo xuống để xem đáp án + giải thích từng câu. Part nào &lt; 80% → luyện thêm part đó.</p>
        </div>
      )}
      <div className="test-bar card">
        <div className="tabs">
          {['L', 'R'].map((k) => (
            <button key={k} className={'tab' + (section === k ? ' active' : '')} onClick={() => { stop(); setSection(k); window.scrollTo(0, 0) }}>
              {k === 'L' ? '🎧 Listening' : '📖 Reading'} ({answered(k)}/{total(k)})
            </button>
          ))}
        </div>
        {!done && <Timer key={section} seconds={plan.minutes[section] * 60} label={section === 'L' ? 'Listening' : 'Reading'}
          onEnd={() => (section === 'L' ? setSection('R') : submit())} />}
        {!done && <button className="btn" onClick={() => { if (window.confirm('Nộp bài?')) submit() }}>Nộp bài</button>}
      </div>
      {list.map((e, idx) => {
        const k = `${section}-${idx}`
        const set = (qi, c) => setAns({ ...ans, [k]: { ...(ans[k] || {}), [qi]: c } })
        if (e.kind === 'L') return <ListeningItem key={k} item={e.item} part={e.part} number={idx + 1} chosen={ans[k]} reveal={done} onChoose={(qi, c) => set(qi, c)} />
        if (e.part === '5') return <Part5Item key={k} item={e.item} number={idx + 1} chosen={ans[k]?.[0]} reveal={done} onChoose={(c) => set(0, c)} />
        return <ReadingItem key={k} item={e.item} number={idx + 1} chosen={ans[k]} reveal={done} onChoose={(qi, c) => set(qi, c)} />
      })}
      {!done && section === 'L' && <div className="center"><button className="btn" onClick={() => { stop(); setSection('R'); window.scrollTo(0, 0) }}>Sang phần Reading →</button></div>}
      {!done && section === 'R' && <div className="center"><button className="btn" onClick={() => { if (window.confirm('Nộp bài?')) submit() }}>Nộp bài</button></div>}
    </div>
  )
}

/* ---------- Speaking & Writing mock ---------- */
const SW_STEPS = [
  ['speaking', 'read-aloud', 2], ['speaking', 'describe-picture', 2], ['speaking', 'respond-questions', 1], ['speaking', 'respond-info', 1], ['speaking', 'express-opinion', 1],
  ['writing', 'picture-sentence', 5], ['writing', 'email-response', 2], ['writing', 'opinion-essay', 1],
]

function SWTest() {
  const { data: m } = useManifest()
  const task = useTask()
  const [steps, setSteps] = useState(null)
  const [i, setI] = useState(-1)
  useEffect(() => {
    if (!m) return
    Promise.all(SW_STEPS.map(async ([skill, id, n]) => {
      const entry = m[skill].find((x) => x.id === id)
      if (!entry) return []
      const t = await loadJSON(entry.file)
      return pickItems(shuffle(t.items), n).map((item) => ({ skill, task: t, item }))
    })).then((a) => setSteps(a.flat()))
  }, [m])
  if (!steps) return <Loading />
  if (i < 0) {
    return (
      <div className="card center">
        <h2>Thi thử Speaking & Writing</h2>
        <p>Speaking 11 câu (~20 phút) → Writing 8 câu (~60 phút). Câu trả lời được ghi âm / lưu lại để tự chấm sau.</p>
        <p className="muted">Cần cho phép trình duyệt dùng micro. Bài mẫu sẽ hiện sau khi hoàn thành.</p>
        <button className="btn" onClick={() => setI(0)}>Bắt đầu</button>
      </div>
    )
  }
  if (i >= steps.length) {
    return (
      <div>
        <div className="card center"><h2>🎉 Hoàn thành bài thi thử SW</h2><p>Xem lại bài mẫu từng câu bên dưới, tự đánh giá theo tiêu chí chấm.</p></div>
        {steps.map((s, k) => (
          <Collapse key={k} title={`${s.skill === 'speaking' ? '🎤' : '📝'} ${PART_NAMES[s.skill][s.task.id]} · ${s.item.id}`}>
            {s.item.prompt && <pre className="context">{s.item.prompt}</pre>}
            {s.item.sample && <p><b>Mẫu:</b> {s.item.sample}</p>}
            {s.item.sub_questions?.map((q, j) => <p key={j}><b>{q.q}</b><br />{q.sample}</p>)}
            {s.item.samples?.map((x, j) => <pre key={j} className="sample-text">{x}</pre>)}
          </Collapse>
        ))}
        <div className="center"><Link className="btn" to="/test">Về trang thi thử</Link></div>
      </div>
    )
  }
  const s = steps[i]
  const next = () => {
    stop()
    if (i + 1 >= steps.length) {
      update((st) => { st.tests.push({ id: Date.now(), type: 'sw', date: new Date().toISOString(), scores: {} }) })
      task.complete()
    }
    setI(i + 1)
    window.scrollTo(0, 0)
  }
  return (
    <div>
      <div className="card test-bar"><b>{s.skill === 'speaking' ? '🎤 Speaking' : '📝 Writing'} · {PART_NAMES[s.skill][s.task.id]}</b><span className="muted">Bước {i + 1}/{steps.length}</span></div>
      {s.skill === 'speaking'
        ? <SpeakingSession key={i} task={s.task} item={s.item} exam />
        : <WritingEditor key={i} task={s.task} item={s.item} exam />}
      <div className="center"><button className="btn" onClick={next}>{i + 1 >= steps.length ? 'Hoàn thành' : 'Câu tiếp →'}</button></div>
    </div>
  )
}

export function MockTest() {
  const { type } = useParams()
  return (
    <div>
      <PageHeader back="/test" title={`🏁 ${PART_NAMES.test[type] || 'Thi thử'}`} />
      {type === 'sw' ? <SWTest /> : PLAN[type] ? <LRTest type={type} /> : <div className="card">Không có loại đề này.</div>}
    </div>
  )
}

export function TestHome() {
  const tests = useStore((s) => s.tests)
  const lr = tests.filter((t) => t.type !== 'sw')
  return (
    <div>
      <PageHeader title="🏁 Thi thử" subtitle="Đề được ghép ngẫu nhiên từ ngân hàng câu hỏi theo đúng cấu trúc ETS, ưu tiên câu bạn chưa làm." />
      <div className="grid-3">
        <Link to="/test/mini-lr" className="card skill-card"><span className="skill-icon">⚡</span><b>Mini test LR</b><small className="muted">~50 câu · 40 phút · làm cuối mỗi tuần</small></Link>
        <Link to="/test/full-lr" className="card skill-card"><span className="skill-icon">🏆</span><b>Full test LR</b><small className="muted">200 câu · 120 phút · tuần 11–12</small></Link>
        <Link to="/test/sw" className="card skill-card"><span className="skill-icon">🎙️</span><b>Speaking & Writing</b><small className="muted">11 + 8 câu · ~80 phút</small></Link>
      </div>
      <div className="card">
        <h2>📈 Lịch sử điểm LR</h2>
        {lr.length === 0 ? <p className="muted">Chưa có bài thi nào.</p> : (
          <>
            <div className="chart">
              {lr.slice(-12).map((t) => (
                <div key={t.id} className="bar-col" title={`${t.scores.total}`}>
                  <span className="bar-val">{t.scores.total}</span>
                  <div className="bar" style={{ height: (t.scores.total / 990) * 160 + 'px' }} />
                  <small>{t.date.slice(5, 10)}</small>
                </div>
              ))}
            </div>
            <div className="table-wrap"><table><thead><tr><th>Ngày</th><th>Loại</th><th>L</th><th>R</th><th>Tổng</th></tr></thead><tbody>
              {[...lr].reverse().map((t) => <tr key={t.id}><td>{t.date.slice(0, 10)}</td><td>{t.type === 'full-lr' ? 'Full' : 'Mini'}</td><td>{t.scores.L}</td><td>{t.scores.R}</td><td><b>{t.scores.total}</b></td></tr>)}
            </tbody></table></div>
          </>
        )}
      </div>
    </div>
  )
}
