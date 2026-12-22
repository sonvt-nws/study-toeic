import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loadJSON, loadPartItems, shuffle, useManifest } from '../lib/data'
import { localDate, pickItems, recordAnswer, update, useStore } from '../lib/store'
import { stop } from '../lib/tts'
import { answerOf, nQ } from '../lib/exam'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Loading, PageHeader, Timer } from '../components/ui'
import { App as AntApp, Button, Card, Col, Result, Row, Space, Statistic, Table, Tabs as AntTabs, Typography } from 'antd'
import { ThunderboltOutlined, TrophyOutlined, AudioOutlined, CustomerServiceOutlined, ReadOutlined } from '@ant-design/icons'

const { Text, Paragraph } = Typography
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
  // tách đôi full test để vừa buổi học ngắn
  'full-l': { L: { 1: 6, 2: 25, 3: 13, 4: 10 }, R: {}, minutes: { L: 45, R: 0 } },
  'full-r': { L: {}, R: { 5: 30, 6: 4, '7s': 29, '7m': 5 }, minutes: { L: 0, R: 75 } },
}
const KINDS = ['L', 'R']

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


function LRTest({ type }) {
  const { data: m } = useManifest()
  const task = useTask()
  const { modal } = AntApp.useApp()
  const plan = PLAN[type]
  const [sections, setSections] = useState(null)
  const kinds = KINDS.filter((k) => Object.keys(plan[k]).length)
  const [section, setSection] = useState(kinds[0])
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
    // lưu các câu sai của lần làm gần nhất để hôm sau vẫn chữa đề được
    const wrong = kinds.flatMap((k) => sections[k].flatMap((e, idx) => {
      const a = ans[`${k}-${idx}`] || {}
      return Array.from({ length: nQ(e) }).some((_, qi) => a[qi] !== answerOf(e, qi)) ? [{ kind: k, part: e.part, id: e.item.id, ans: a }] : []
    }))
    update((s) => {
      s.tests.forEach((t) => { if (t.type === type) delete t.wrong })
      const both = kinds.length === 2
      s.tests.push({ id: Date.now(), type, wrong, date: new Date().toISOString(), raw: Object.fromEntries(kinds.map((k) => [k, [result[k].c, result[k].n]])),
        scores: both ? { L: result.L.score, R: result.R.score, total: result.L.score + result.R.score } : { [kinds[0]]: result[kinds[0]].score } })
    })
    task.complete()
    window.scrollTo(0, 0)
  }
  const list = sections[section]
  const answered = (k) => sections[k].reduce((a, e, idx) => a + Object.keys(ans[`${k}-${idx}`] || {}).length, 0)
  const total = (k) => sections[k].reduce((a, e) => a + nQ(e), 0)

  const confirmSubmit = () => modal.confirm({ title: 'Nộp bài?', content: `Đã làm ${answered('L') + answered('R')}/${total('L') + total('R')} câu.`, okText: 'Nộp bài', cancelText: 'Làm tiếp', onOk: submit })
  if (!started) {
    return (
      <Card>
        <Result icon={<TrophyOutlined style={{ color: '#fa8c16' }} />} title={PART_NAMES.test[type]}
          subTitle={<>{kinds.map((k) => `${k === 'L' ? 'Listening' : 'Reading'}: ${total(k)} câu (${plan.minutes[k]} phút)`).join(' · ')}<br />Làm như thi thật: mỗi bài nghe chỉ nghe 1 lần, không xem đáp án đến khi nộp. Chuẩn bị tai nghe, giấy nháp.</>}
          extra={<Button type="primary" size="large" onClick={() => setStarted(true)}>Bắt đầu làm bài</Button>} />
      </Card>
    )
  }
  return (
    <div>
      {done && (
        <Card className="mb" title="Kết quả ước tính">
          <Row gutter={16} style={{ textAlign: 'center' }}>
            {kinds.map((k) => <Col key={k} span={8}><Statistic title={`${k === 'L' ? 'Listening' : 'Reading'} (${result[k].c}/${result[k].n}) / 495`} value={result[k].score} valueStyle={kinds.length === 1 ? { color: '#fa8c16', fontWeight: 800 } : undefined} /></Col>)}
            {kinds.length === 2 && <Col span={8}><Statistic title="Tổng / 990" value={result.L.score + result.R.score} valueStyle={{ color: '#fa8c16', fontWeight: 800 }} /></Col>}
          </Row>
          <Table size="small" style={{ marginTop: 16 }} pagination={false} rowKey="k"
            columns={[{ title: 'Part', dataIndex: 'name' }, { title: 'Đúng', dataIndex: 'r' }, { title: '%', dataIndex: 'p', render: (v) => <Text type={v >= 80 ? 'success' : v >= 60 ? 'warning' : 'danger'}>{v}%</Text> }]}
            dataSource={kinds.flatMap((k) => Object.entries(result[k].byPart).map(([p, v]) => ({ k: k + p, name: PART_NAMES[k === 'L' ? 'listening' : 'reading'][p], r: `${v.c}/${v.n}`, p: Math.round((v.c / v.n) * 100) })))} />
          <Paragraph type="secondary" style={{ marginTop: 12 }}>Điểm quy đổi chỉ mang tính ước lượng. Kéo xuống để xem đáp án + giải thích từng câu. Part nào &lt; 80% → luyện thêm part đó.</Paragraph>
        </Card>
      )}
      <Card size="small" className="test-bar">
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <AntTabs activeKey={section} onChange={(k) => { stop(); setSection(k); window.scrollTo(0, 0) }} style={{ marginBottom: -16 }}
            items={kinds.map((k) => ({ key: k, label: `${k === 'L' ? '🎧 Listening' : '📖 Reading'} (${answered(k)}/${total(k)})` }))} />
          <Space>
            {!done && <Timer key={section} seconds={plan.minutes[section] * 60} label={section === 'L' ? 'Listening' : 'Reading'} onEnd={() => (section === 'L' && kinds.includes('R') ? setSection('R') : submit())} />}
            {!done && <Button type="primary" onClick={confirmSubmit}>Nộp bài</Button>}
          </Space>
        </Space>
      </Card>
      {list.map((e, idx) => {
        const k = `${section}-${idx}`
        const set = (qi, c) => setAns({ ...ans, [k]: { ...(ans[k] || {}), [qi]: c } })
        if (e.kind === 'L') return <ListeningItem key={k} item={e.item} part={e.part} number={idx + 1} chosen={ans[k]} reveal={done} onChoose={(qi, c) => set(qi, c)} />
        if (e.part === '5') return <Part5Item key={k} item={e.item} number={idx + 1} chosen={ans[k]?.[0]} reveal={done} onChoose={(c) => set(0, c)} />
        return <ReadingItem key={k} item={e.item} number={idx + 1} chosen={ans[k]} reveal={done} onChoose={(qi, c) => set(qi, c)} />
      })}
      {!done && section === 'L' && kinds.includes('R') && <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={() => { stop(); setSection('R'); window.scrollTo(0, 0) }}>Sang phần Reading →</Button></div>}
      {!done && (section === 'R' || !kinds.includes('R')) && <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={confirmSubmit}>Nộp bài</Button></div>}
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
      <Card><Result icon={<AudioOutlined style={{ color: '#fa8c16' }} />} title="Thi thử Speaking & Writing"
        subTitle={<>Speaking 11 câu (~20 phút) → Writing 8 câu (~60 phút). Câu trả lời được ghi âm / lưu lại để tự chấm.<br />Cần cho phép trình duyệt dùng micro. Bài mẫu hiện sau khi hoàn thành.</>}
        extra={<Button type="primary" size="large" onClick={() => setI(0)}>Bắt đầu</Button>} /></Card>
    )
  }
  if (i >= steps.length) {
    return (
      <div>
        <Card className="mb"><Result status="success" title="Hoàn thành bài thi thử SW" subTitle="Xem lại bài mẫu từng câu bên dưới, tự đánh giá theo tiêu chí chấm." /></Card>
        {steps.map((s, k) => (
          <Collapse key={k} title={`${s.skill === 'speaking' ? '🎤' : '📝'} ${PART_NAMES[s.skill][s.task.id]} · ${s.item.id}`}>
            {s.item.prompt && <pre className="context">{s.item.prompt}</pre>}
            {s.item.sample && <p><b>Mẫu:</b> {s.item.sample}</p>}
            {s.item.sub_questions?.map((q, j) => <p key={j}><b>{q.q}</b><br />{q.sample}</p>)}
            {s.item.samples?.map((x, j) => <pre key={j} className="sample-text">{x}</pre>)}
          </Collapse>
        ))}
        <div style={{ textAlign: 'center', marginTop: 16 }}><Link to="/test"><Button type="primary">Về trang thi thử</Button></Link></div>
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
      <Card size="small" className="test-bar"><Space style={{ width: '100%', justifyContent: 'space-between' }}><b>{s.skill === 'speaking' ? '🎤 Speaking' : '📝 Writing'} · {PART_NAMES[s.skill][s.task.id]}</b><Text type="secondary">Bước {i + 1}/{steps.length}</Text></Space></Card>
      {s.skill === 'speaking'
        ? <SpeakingSession key={i} task={s.task} item={s.item} exam />
        : <WritingEditor key={i} task={s.task} item={s.item} exam />}
      <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={next}>{i + 1 >= steps.length ? 'Hoàn thành' : 'Câu tiếp →'}</Button></div>
    </div>
  )
}

/** Chữa đề: xem lại các câu sai của lần làm gần nhất (kèm đáp án, transcript, giải thích). */
export function TestReview() {
  const { type } = useParams()
  const { data: m } = useManifest()
  const task = useTask()
  const test = useStore((s) => [...s.tests].reverse().find((t) => t.type === type && t.wrong))
  const [list, setList] = useState(null)
  const testId = test?.id
  useEffect(() => {
    if (!m || !test) return
    const files = [...new Set(test.wrong.map((x) => `${x.kind}|${x.part}`))]
    Promise.all(files.map(async (f) => {
      const [kind, part] = f.split('|')
      if (kind === 'L') return [f, await loadPartItems(m, 'listening', part)]
      const rs = m.reading.filter((r) => r.key === part)
      return [f, (await Promise.all(rs.map((r) => loadPartItems({ reading: [r] }, 'reading', r.part)))).flat()]
    })).then((loaded) => {
      const by = Object.fromEntries(loaded)
      setList(test.wrong.map((x) => ({ ...x, item: by[`${x.kind}|${x.part}`].find((i) => i.id === x.id) })).filter((x) => x.item))
    })
    return stop
  }, [m, testId]) // eslint-disable-line
  const head = <PageHeader back="/test" title="🔍 Chữa đề" subtitle={test ? `${PART_NAMES.test[type]}${test.week ? ' ' + test.week : ''} · làm ngày ${localDate(new Date(test.date)).split('-').reverse().join('/')} · ${test.wrong.length} câu/bài có lỗi sai` : PART_NAMES.test[type]} />
  if (!test) return <div>{head}<Card><Result status="info" title="Chưa có đề nào để chữa" subTitle="Làm đề này trước, các câu sai sẽ được lưu lại ở đây." extra={<Link to={type === 'week' ? '/roadmap' : `/test/${type}`}><Button type="primary">{type === 'week' ? 'Mở lộ trình' : 'Làm đề'}</Button></Link>} /></Card></div>
  if (!list) return <Loading />
  return (
    <div>
      {head}
      {list.length === 0 && <Card className="mb"><Result status="success" title="Không có câu sai nào 🎉" /></Card>}
      {list.map((e, i) => {
        const noop = () => {}
        if (e.kind === 'L') return <ListeningItem key={i} item={e.item} part={e.part} number={i + 1} chosen={e.ans} reveal onChoose={noop} />
        if (e.part === '5') return <Part5Item key={i} item={e.item} number={i + 1} chosen={e.ans[0]} reveal onChoose={noop} />
        return <ReadingItem key={i} item={e.item} number={i + 1} chosen={e.ans} reveal onChoose={noop} />
      })}
      <div style={{ textAlign: 'center' }}>
        <Link to="/"><Button type="primary" size="large" onClick={task.complete}>Đã chữa xong ✓</Button></Link>
      </div>
    </div>
  )
}

export function MockTest() {
  const { type } = useParams()
  return (
    <div>
      <PageHeader back="/test" title={`🏁 ${PART_NAMES.test[type] || 'Thi thử'}`} />
      {type === 'sw' ? <SWTest /> : PLAN[type] ? <LRTest type={type} /> : <Result status="404" title="Không có loại đề này" />}
    </div>
  )
}

export function TestHome() {
  const tests = useStore((s) => s.tests)
  const lr = tests.filter((t) => t.type !== 'sw' && t.scores.total != null)
  const halves = tests.filter((t) => t.type === 'full-l' || t.type === 'full-r')
  const weekly = tests.filter((t) => t.type === 'week')
  const cards = [
    ['/test/mini-lr', <ThunderboltOutlined key="a" />, 'Mini test LR', '~50 câu · 40 phút · đủ 7 part'],
    ['/test/full-lr', <TrophyOutlined key="b" />, 'Full test LR', '200 câu · 120 phút'],
    ['/test/full-l', <CustomerServiceOutlined key="l" />, 'Full Listening', '100 câu · 45 phút (nửa đề)'],
    ['/test/full-r', <ReadOutlined key="r" />, 'Full Reading', '100 câu · 75 phút (nửa đề)'],
    ['/test/sw', <AudioOutlined key="c" />, 'Speaking & Writing', '11 + 8 câu · ~80 phút'],
  ]
  const max = 990
  return (
    <div>
      <PageHeader title="🏁 Thi thử" subtitle="Đề ghép ngẫu nhiên từ ngân hàng câu hỏi theo đúng cấu trúc ETS, ưu tiên câu bạn chưa làm. Đề mẫu chính thức của ETS: xem trang Tài nguyên." />
      <Row gutter={[16, 16]} className="mb">
        {cards.map(([to, icon, t, d]) => (
          <Col key={to} xs={24} md={12} xl={8}><Link to={to}><Card hoverable className="skill-card"><span className="skill-icon">{icon}</span><b>{t}</b><Text type="secondary">{d}</Text></Card></Link></Col>
        ))}
      </Row>
      <Card title="📈 Lịch sử điểm LR">
        {lr.length === 0 ? <Text type="secondary">Chưa có bài thi nào.</Text> : (
          <>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 200, padding: '10px 0', overflowX: 'auto' }}>
              {lr.slice(-12).map((t) => (
                <div key={t.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 44 }}>
                  <Text strong style={{ fontSize: 12 }}>{t.scores.total}</Text>
                  <div style={{ width: 28, height: (t.scores.total / max) * 150, background: 'linear-gradient(180deg,#ffc069,#fa8c16)', borderRadius: '6px 6px 0 0' }} />
                  <Text type="secondary" style={{ fontSize: 11 }}>{t.date.slice(5, 10)}</Text>
                </div>
              ))}
            </div>
            <Table size="small" rowKey="id" pagination={{ pageSize: 10 }} dataSource={[...lr].reverse()}
              columns={[{ title: 'Ngày', render: (t) => t.date.slice(0, 10) }, { title: 'Loại', render: (t) => (t.type === 'full-lr' ? 'Full' : 'Mini') }, { title: 'L', render: (t) => t.scores.L }, { title: 'R', render: (t) => t.scores.R }, { title: 'Tổng', render: (t) => <b>{t.scores.total}</b> }, { title: '', render: (t) => t.wrong && <Link to={`/test/review/${t.type}`}>Chữa đề</Link> }]} />
          </>
        )}
      </Card>
      {weekly.length > 0 && (
        <Card className="mt" title="📝 Bài kiểm tra tuần">
          <Table size="small" rowKey="id" pagination={{ pageSize: 10 }} dataSource={[...weekly].reverse()}
            columns={[{ title: 'Ngày', render: (t) => localDate(new Date(t.date)) }, { title: 'Tuần', dataIndex: 'week' }, { title: 'Đúng', render: (t) => `${t.c}/${t.n}` }, { title: '%', render: (t) => <b>{t.pct}%</b> }, { title: 'Kết quả', render: (t) => <Text type={t.pass ? 'success' : 'danger'}>{t.pass ? 'Đạt' : `Chưa đạt (cần ${t.need}%)`}</Text> }, { title: '', render: (t) => t.wrong && <Link to="/test/review/week">Chữa đề</Link> }]} />
        </Card>
      )}
      {halves.length > 0 && (
        <Card className="mt" title="🎧📖 Nửa đề (chỉ Listening hoặc chỉ Reading)">
          <Table size="small" rowKey="id" pagination={{ pageSize: 10 }} dataSource={[...halves].reverse()}
            columns={[{ title: 'Ngày', render: (t) => t.date.slice(0, 10) }, { title: 'Phần', render: (t) => (t.type === 'full-l' ? 'Listening' : 'Reading') }, { title: 'Điểm / 495', render: (t) => <b>{t.scores.L ?? t.scores.R}</b> }, { title: '', render: (t) => t.wrong && <Link to={`/test/review/${t.type}`}>Chữa đề</Link> }]} />
        </Card>
      )}
    </div>
  )
}
