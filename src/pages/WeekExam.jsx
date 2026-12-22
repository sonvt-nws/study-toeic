/**
 * Bài kiểm tra cuối tuần, mô phỏng phòng thi thật:
 * - Listening: từng câu một, audio tự phát đúng 1 lần, hết giờ trả lời tự sang câu sau, không quay lại được.
 * - Reading: đồng hồ 45 giây/câu (75 phút/100 câu như đề thật), được quay lại sửa trong phần Reading.
 * Đạt `exam.pass`% thì mở tuần tiếp theo; chưa đạt thì chữa đề, luyện phần yếu và thi lại đề khác.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, App as AntApp, Button, Card, Col, Result, Row, Space, Statistic, Table, Tag, Typography } from 'antd'
import { CustomerServiceOutlined, FileDoneOutlined, SoundOutlined } from '@ant-design/icons'
import { asset, useData, useManifest } from '../lib/data'
import { recordAnswer, update, useStore } from '../lib/store'
import { answerOf, buildWeekExam, examKey, grade, isL, nQ } from '../lib/exam'
import { PART_NAMES } from '../lib/tasks'
import { roadmapProgress } from '../lib/roadmap'
import { Loading, MCQ, PageHeader, SceneImage, Timer } from '../components/ui'
import { Graphic, ListeningItem } from './Listening'
import { Part5Item, ReadingItem } from './Reading'

const { Text, Paragraph } = Typography
const SEC_PER_READING_Q = 45
const partName = (p) => PART_NAMES[isL(p) ? 'listening' : 'reading'][p]

const DIRECTIONS = {
  1: 'Nhìn ảnh và nghe 4 câu mô tả (A)–(D). Các câu này không được in ra, chỉ đọc một lần. Chọn câu tả đúng bức ảnh nhất.',
  2: 'Nghe một câu hỏi hoặc câu nói và 3 câu đáp (A)–(C). Không có gì được in ra, chỉ đọc một lần. Chọn câu đáp hợp nhất.',
  3: 'Nghe hội thoại giữa hai hay nhiều người, mỗi hội thoại có 3 câu hỏi. Tranh thủ đọc trước câu hỏi. Hội thoại chỉ phát một lần.',
  4: 'Nghe bài nói của một người, mỗi bài có 3 câu hỏi. Tranh thủ đọc trước câu hỏi. Bài nói chỉ phát một lần.',
}
// câu mẫu chính thức từng Part (IIBC – đơn vị tổ chức TOEIC tại Nhật, câu hỏi của ETS); chỉ dẫn link, không sao chép
const IIBC = 'https://www.iibc-global.org/toeic/test/lr/about/format/'
const OFFICIAL = {
  1: ['sample01', '2 câu, có audio'], 2: ['sample02', '4 câu, có audio'], 3: ['sample03', '12 câu, có audio'], 4: ['sample04', '12 câu, có audio'],
  5: ['sample05', '5 câu'], 6: ['sample06', '1 bài, 4 câu'], '7s': ['sample07_01', 'đoạn đơn'], '7m': ['sample07_03', 'nhiều đoạn'],
}
// giây đọc trước / giây trả lời sau khi audio kết thúc
const PREVIEW = { 1: 3, 2: 2, 3: 10, 4: 10 }
const ANSWER = { 1: 5, 2: 5, 3: 24, 4: 24 }

/* ---------- Phần Listening ---------- */
function ListeningExam({ list, ans, onAnswer, onDone }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState('intro') // intro → preview → playing → answer
  const [left, setLeft] = useState(0)
  const [err, setErr] = useState(null)
  const audio = useRef(null)
  const e = list[idx]
  const { part, item } = e

  const next = useCallback(() => {
    if (idx + 1 >= list.length) return onDone()
    setPhase(list[idx + 1].part !== part ? 'intro' : 'preview')
    setIdx(idx + 1)
    window.scrollTo(0, 0)
  }, [idx, list, part, onDone])

  const play = useCallback(() => {
    setErr(null)
    audio.current.play().catch((x) => { if (x.name !== 'AbortError') setErr(x.name === 'NotAllowedError' ? 'blocked' : 'load') })
  }, [])

  // đếm ngược theo mốc thời gian thật (không lệch khi trình duyệt làm chậm timer)
  useEffect(() => {
    if (phase === 'playing') { play(); return }
    if (phase !== 'preview' && phase !== 'answer') return
    const sec = (phase === 'preview' ? PREVIEW : ANSWER)[part]
    const end = Date.now() + sec * 1000
    setLeft(sec)
    const t = setInterval(() => {
      const l = Math.ceil((end - Date.now()) / 1000)
      if (l > 0) return setLeft(l)
      clearInterval(t)
      if (phase === 'preview') setPhase('playing')
      else next()
    }, 250)
    return () => clearInterval(t)
  }, [phase, idx]) // eslint-disable-line

  const base = list.slice(0, idx).reduce((a, x) => a + nQ(x), 0)
  const total = list.reduce((a, x) => a + nQ(x), 0)
  const qs = part <= 2 ? [{ q: null, options: item.options }] : item.questions

  return (
    <div>
      <audio ref={audio} src={asset(item.audio)} preload="auto" onEnded={() => setPhase('answer')} onError={() => setErr('load')} />
      {phase === 'intro' ? (
        <Card>
          <Result icon={<SoundOutlined style={{ color: '#fa8c16' }} />} title={partName(part)} subTitle={DIRECTIONS[part]}
            extra={<Button type="primary" size="large" onClick={() => setPhase('preview')}>Bắt đầu {`Part ${part}`}</Button>} />
        </Card>
      ) : (
        <Card title={<Space wrap><CustomerServiceOutlined />Part {part}<Text type="secondary">Câu {base + 1}{nQ(e) > 1 ? `–${base + nQ(e)}` : ''}/{total}</Text></Space>}
          extra={<Tag color={phase === 'playing' ? 'green' : 'orange'}>{phase === 'preview' ? `Chuẩn bị nghe · ${left}s` : phase === 'playing' ? '🔊 Đang phát (1 lần duy nhất)' : `Chọn đáp án · ${left}s`}</Tag>}>
          {err && (
            <Alert className="mb" type="warning" showIcon
              message={err === 'blocked' ? 'Trình duyệt đang chặn tự phát âm thanh.' : 'Không tải được âm thanh, hãy kiểm tra mạng.'}
              action={<Button size="small" type="primary" onClick={() => { if (err === 'load') audio.current.load(); play() }}>Phát</Button>} />
          )}
          {item.image && <SceneImage src={item.image} alt="Part 1" />}
          <Graphic g={item.graphic} />
          {qs.map((q, qi) => (
            <MCQ key={`${item.id}-${qi}`} numberLabel={base + qi + 1} q={q.q || (part === 1 ? 'Chọn câu mô tả đúng nhất.' : 'Chọn câu đáp phù hợp nhất.')}
              options={q.options} chosen={ans[`L-${idx}`]?.[qi]} reveal={false} hideText={part <= 2} onChoose={(c) => onAnswer(`L-${idx}`, qi, c)} />
          ))}
          {phase === 'answer' && <div style={{ textAlign: 'right' }}><Button onClick={next}>Sang câu tiếp →</Button></div>}
        </Card>
      )}
    </div>
  )
}

/* ---------- Trang chính ---------- */
export function WeekExam() {
  const week = Number(useParams().week)
  const { data: roadmap, error } = useData('roadmap.json')
  const s = useStore()
  if (!roadmap) return <Loading error={error} />
  const w = roadmap.weeks.find((x) => x.week === week)
  if (!w?.exam) return <Result status="404" title="Không có bài kiểm tra này" />
  const p = roadmapProgress(roadmap, s.tasks, s.settings.startDate)
  return (
    <div>
      <PageHeader back="/" title={`📝 Bài kiểm tra tuần ${week}`} subtitle={w.title_vi} />
      {p.isLocked(week)
        ? <Card><Result status="warning" title="Tuần này đang khoá" subTitle={`Hãy đạt bài kiểm tra tuần ${p.openWeek} trước.`} extra={<Link to={`/test/week/${p.openWeek}`}><Button type="primary">Bài kiểm tra tuần {p.openWeek}</Button></Link>} /></Card>
        : <Exam key={week} w={w} upcoming={roadmap.weeks.filter((x) => x.week >= week && x.exam).map((x) => x.exam)} />}
    </div>
  )
}

function Exam({ w, upcoming }) {
  const last = upcoming.length === 1
  const { exam, week } = w
  const { data: m } = useManifest()
  const { data: strat } = useData('strategies.json')
  const { modal } = AntApp.useApp()
  const tests = useStore((s) => s.tests)
  const passedBefore = useStore((s) => !!s.tasks[examKey(week)])
  const history = tests.filter((t) => t.type === 'week' && t.week === week)
  const [round, setRound] = useState(0)
  const [sections, setSections] = useState(null)
  const [err, setErr] = useState(null)
  const [stage, setStage] = useState('intro') // intro → L → R → done
  const [ans, setAns] = useState({})
  const [result, setResult] = useState(null)
  const ansRef = useRef(ans)
  ansRef.current = ans

  useEffect(() => {
    if (!m) return
    let alive = true
    setSections(null); setErr(null)
    buildWeekExam(m, exam, upcoming).then((x) => alive && setSections(x)).catch((x) => alive && setErr(x))
    return () => { alive = false }
  }, [m, round]) // eslint-disable-line

  // cảnh báo khi tải lại/đóng tab giữa bài thi
  useEffect(() => {
    if (stage !== 'L' && stage !== 'R') return
    const h = (ev) => { ev.preventDefault(); ev.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [stage])

  const count = useMemo(() => sections && {
    L: sections.L.reduce((a, e) => a + nQ(e), 0), R: sections.R.reduce((a, e) => a + nQ(e), 0),
  }, [sections])

  if (!sections) return <Loading error={err} />
  const readMin = Math.ceil((count.R * SEC_PER_READING_Q) / 60)
  const answer = (k, qi, c) => setAns((a) => ({ ...a, [k]: { ...(a[k] || {}), [qi]: c } }))

  const submit = () => {
    const a = ansRef.current
    const g = grade(sections, a)
    const pass = g.pct >= exam.pass
    for (const k of ['L', 'R']) sections[k].forEach((e, i) => {
      for (let qi = 0; qi < nQ(e); qi++) recordAnswer(e.item.questions ? `${e.item.id}:${qi}` : e.item.id, a[`${k}-${i}`]?.[qi] === answerOf(e, qi))
    })
    update((s) => {
      s.tests.forEach((t) => { if (t.type === 'week') delete t.wrong })
      s.tests.push({ id: Date.now(), type: 'week', week, date: new Date().toISOString(), c: g.c, n: g.n, pct: g.pct, need: exam.pass, pass, byPart: g.byPart, wrong: g.wrong, scores: {} })
      if (pass && !s.tasks[examKey(week)]) s.tasks[examKey(week)] = Date.now()
    })
    setResult({ ...g, pass })
    setStage('done')
    window.scrollTo(0, 0)
  }
  const confirmSubmit = () => {
    const blank = sections.R.reduce((a, e, i) => a + nQ(e) - Object.keys(ans[`R-${i}`] || {}).length, 0)
    modal.confirm({ title: 'Nộp bài?', content: blank ? `Còn ${blank} câu Reading chưa chọn. Đề thật không trừ điểm câu sai, nên cứ chọn hết.` : 'Bạn đã trả lời hết phần Reading.', okText: 'Nộp bài', cancelText: 'Làm tiếp', onOk: submit })
  }
  const retry = () => { setAns({}); setResult(null); setStage('intro'); setRound(round + 1); window.scrollTo(0, 0) }

  if (stage === 'intro') {
    const parts = Object.keys(exam.parts)
    const facts = [...new Set(parts.map((p) => (isL(p) ? 'L' + p : 'R' + p[0])))].map((k) => strat?.parts?.find((x) => x.key === k)).filter(Boolean)
    return (
      <div className="stack">
        {passedBefore && <Alert type="success" showIcon message="Bạn đã đạt bài kiểm tra tuần này. Thi lại chỉ để luyện thêm, không ảnh hưởng tới lộ trình." />}
        <Card>
          <Row gutter={[16, 16]} style={{ textAlign: 'center' }}>
            <Col xs={12} md={6}><Statistic title="Số câu" value={count.L + count.R} /></Col>
            <Col xs={12} md={6}><Statistic title="Listening" value={count.L} suffix="câu" /></Col>
            <Col xs={12} md={6}><Statistic title={`Reading · ${readMin} phút`} value={count.R} suffix="câu" /></Col>
            <Col xs={12} md={6}><Statistic title="Cần đạt" value={exam.pass} suffix="%" valueStyle={{ color: '#fa8c16', fontWeight: 800 }} /></Col>
          </Row>
          <Paragraph style={{ marginTop: 16 }}><b>Làm như trong phòng thi:</b></Paragraph>
          <ul>
            <li><b>Listening:</b> audio tự phát <b>một lần</b>, không tua, không nghe lại, hết giờ tự sang câu sau.</li>
            <li><b>Reading:</b> tốc độ như đề thật (75 phút/100 câu, tức 45 giây/câu), hết giờ tự nộp.</li>
            <li>Không xem đáp án tới khi nộp. Rời trang giữa chừng là phải làm lại từ đầu.</li>
            <li>{last ? 'Đạt là hoàn thành lộ trình.' : <>Đạt từ <b>{exam.pass}%</b> thì mở tuần {week + 1}.</>} Chưa đạt thì thi lại bao nhiêu lần cũng được, mỗi lần một đề khác.</li>
          </ul>
          <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={() => { setStage(sections.L.length ? 'L' : 'R'); window.scrollTo(0, 0) }}>Đeo tai nghe và bắt đầu</Button></div>
        </Card>
        <Card title="📌 Trong đề thật, các phần này như thế nào?">
          <ul>{facts.map((f) => <li key={f.key} style={{ marginBottom: 6 }}><b>Part {f.key[1]}:</b> {f.format_vi.replace(/ Toàn phần (Listening|Reading):.*$/, '')}</li>)}</ul>
          <Paragraph><b>Làm thử câu mẫu chính thức của ETS trước khi thi</b> (mở trang IIBC, chữ hướng dẫn tiếng Nhật nhưng câu hỏi tiếng Anh, không cần đăng nhập):</Paragraph>
          <Space wrap>{parts.map((p) => <Button key={p} href={`${IIBC}${OFFICIAL[p][0]}.html`} target="_blank" rel="noreferrer">Part {p[0]} · {OFFICIAL[p][1]}</Button>)}</Space>
        </Card>
        {history.length > 0 && <Card size="small" title="Các lần đã thi"><Space wrap>{[...history].reverse().slice(0, 10).map((t) => <Tag key={t.id} color={t.pass ? 'green' : 'red'}>{new Date(t.date).toLocaleDateString('vi-VN')} · {t.pct}%</Tag>)}</Space></Card>}
      </div>
    )
  }

  if (stage === 'L') {
    return <ListeningExam list={sections.L} ans={ans} onAnswer={answer} onDone={() => { if (sections.R.length) { setStage('R'); window.scrollTo(0, 0) } else submit() }} />
  }

  if (stage === 'R') {
    const answered = sections.R.reduce((a, _, i) => a + Object.keys(ans[`R-${i}`] || {}).length, 0)
    return (
      <div>
        <Card size="small" className="test-bar">
          <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
            <b>📖 Reading ({answered}/{count.R})</b>
            <Space><Timer seconds={count.R * SEC_PER_READING_Q} label="Còn" onEnd={submit} /><Button type="primary" onClick={confirmSubmit}>Nộp bài</Button></Space>
          </Space>
        </Card>
        <Items list={sections.R} k="R" ans={ans} reveal={false} onAnswer={answer} />
        <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={confirmSubmit}>Nộp bài</Button></div>
      </div>
    )
  }

  const rows = Object.entries(result.byPart).map(([p, v]) => ({ p, name: partName(p), r: `${v.c}/${v.n}`, pct: Math.floor((v.c / v.n) * 100) }))
  const weak = rows.filter((r) => r.pct < exam.pass).sort((a, b) => a.pct - b.pct)
  return (
    <div>
      <Card className="mb">
        <Result status={result.pass ? 'success' : 'warning'} icon={result.pass ? <FileDoneOutlined /> : undefined}
          title={result.pass ? `Đạt! ${result.pct}%` : `Chưa đạt: ${result.pct}%, cần ${exam.pass}%`}
          subTitle={<>{result.c}/{result.n} câu đúng. {result.pass ? (last ? 'Bạn đã hoàn thành bài kiểm tra cuối cùng của lộ trình.' : `Tuần ${week + 1} đã mở.`) : 'Xem lại câu sai bên dưới, luyện thêm phần yếu rồi thi lại bằng đề khác.'}</>}
          extra={<Space wrap style={{ justifyContent: 'center' }}>
            {result.pass
              ? <Link to="/"><Button type="primary" size="large">Học tiếp →</Button></Link>
              : <><Button type="primary" size="large" onClick={retry}>Thi lại đề khác</Button>{weak.slice(0, 2).map((r) => <Link key={r.p} to={`/${isL(r.p) ? 'listening' : 'reading'}/${r.p}`}><Button size="large">Luyện Part {r.p[0]}</Button></Link>)}</>}
          </Space>} />
        <Table size="small" pagination={false} rowKey="p" dataSource={rows}
          columns={[{ title: 'Part', dataIndex: 'name' }, { title: 'Đúng', dataIndex: 'r' }, { title: '%', dataIndex: 'pct', render: (v) => <Text strong type={v >= exam.pass ? 'success' : 'danger'}>{v}%</Text> }]} />
        <Paragraph type="secondary" style={{ margin: '12px 0 0', fontSize: 12 }}>Speaking và Writing không chấm tự động được nên không tính vào bài này.</Paragraph>
      </Card>
      {sections.L.length > 0 && <Items list={sections.L} k="L" ans={ans} reveal />}
      <Items list={sections.R} k="R" ans={ans} reveal />
    </div>
  )
}

function Items({ list, k, ans, reveal, onAnswer }) {
  return list.map((e, idx) => {
    const id = `${k}-${idx}`
    const set = (qi, c) => onAnswer?.(id, qi, c)
    if (e.kind === 'L') return <ListeningItem key={id} item={e.item} part={e.part} number={idx + 1} chosen={ans[id]} reveal={reveal} onChoose={set} />
    if (e.part === '5') return <Part5Item key={id} item={e.item} number={idx + 1} chosen={ans[id]?.[0]} reveal={reveal} onChoose={(c) => set(0, c)} />
    return <ReadingItem key={id} item={e.item} number={idx + 1} chosen={ans[id]} reveal={reveal} onChoose={set} />
  })
}
