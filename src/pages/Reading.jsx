import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Row, Space, Tag, Typography } from 'antd'
import { loadPartItems, useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, useStore } from '../lib/store'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Empty, LevelBadge, Loading, MCQ, PageHeader, ScoreSummary, Timer } from '../components/ui'

const { Text, Paragraph } = Typography
const DEFAULT_COUNT = { 5: 15, 6: 2, '7s': 3, '7m': 1 }
const SEC_PER_Q = { 5: 20, 6: 30, '7s': 55, '7m': 60 }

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
    <Card size="small" className="mb" title={<Space>{number && <span>#{number}</span>}<Text type="secondary" style={{ fontWeight: 400 }}>{reveal === false ? '' : `${item.id} · `}{item.doc_type}{item.passages.length > 1 ? ` · ${item.passages.length} đoạn` : ''}</Text></Space>} extra={reveal !== false && <LevelBadge level={item.level} />}>
      <div className="reading-layout">
        <div className="passages">{item.passages.map((p, i) => <Passage key={i} p={p} />)}</div>
        <div className="questions">
          {item.questions.map((q, qi) => {
            const blank = /^\[\d\]$/.test(q.q)
            return (
              <MCQ key={qi} numberLabel={blank ? null : qi + 1} q={blank ? `Chỗ trống ${q.q}` : q.q}
                options={q.options} answer={q.answer} explain={q.explain_vi} chosen={chosen[qi]} reveal={reveal}
                onChoose={(c, ok) => onChoose?.(qi, c, ok)} />
            )
          })}
          {show && item.translation_vi && <Collapse title="Bản dịch / tóm tắt tiếng Việt"><p>{item.translation_vi}</p></Collapse>}
        </div>
      </div>
    </Card>
  )
}

export function Part5Item({ item, chosen, onChoose, reveal, number }) {
  return (
    <Card size="small" className="mb">
      {reveal !== false && <Space style={{ width: '100%', justifyContent: 'space-between' }}><Tag bordered={false}>{item.category}</Tag><LevelBadge level={item.level} /></Space>}
      <MCQ numberLabel={number} q={item.q} options={item.options} answer={item.answer} chosen={chosen} reveal={reveal}
        explain={<>{item.explain_vi}{item.translation_vi && <div style={{ opacity: 0.75, marginTop: 4 }}>🇻🇳 {item.translation_vi}</div>}</>}
        onChoose={onChoose} />
    </Card>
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
      <PageHeader title="📖 Reading" subtitle="100 câu · 75 phút · Part 5, 6, 7 · 5–495 điểm" />
      {strat?.time_management_vi && <Alert className="mb" type="warning" showIcon message="Phân bổ 75 phút" description={<ul style={{ margin: 0 }}>{strat.time_management_vi.map((t, i) => <li key={i}>{t}</li>)}</ul>} />}
      <Row gutter={[16, 16]}>
        {groups.map((g) => {
          const s = strat?.parts?.find((x) => x.key === 'R' + g.key[0])
          const prefix = { 5: 'r5-', 6: 'r6-', '7s': 'r7s-', '7m': 'r7m-' }[g.key]
          const done = Object.entries(answers).filter(([k]) => k.startsWith(prefix))
          const c = done.reduce((a, [, v]) => a + v.c, 0)
          const w = done.reduce((a, [, v]) => a + v.w, 0)
          return (
            <Col key={g.key} xs={24} md={12}>
              <Card title={PART_NAMES.reading[g.key]} extra={<Tag color="orange" bordered={false}>{g.files.reduce((a, f) => a + f.questions, 0)} câu</Tag>} style={{ height: '100%' }}>
                {s && <Paragraph type="secondary">{s.format_vi}</Paragraph>}
                <Paragraph>Độ chính xác: <b>{c + w ? Math.round((c / (c + w)) * 100) + '%' : '—'}</b></Paragraph>
                <Space wrap>
                  <Link to={`/reading/${g.key}`}><Button type="primary">Luyện tập</Button></Link>
                  {g.key === '5' && g.files.map((f) => <Link key={f.file} to={`/reading/5?set=${f.set}&count=30`}><Button size="small">{(f.title || 'Set ' + f.set).replace(/ –.*/, '')}</Button></Link>)}
                </Space>
                {s && <Collapse title="Mẹo & bẫy"><ul>{s.tips_vi.map((t, i) => <li key={i}>{t}</li>)}</ul>{s.traps_vi && <><b>Bẫy thường gặp</b><ul>{s.traps_vi.map((t, i) => <li key={i}>{t}</li>)}</ul></>}</Collapse>}
              </Card>
            </Col>
          )
        })}
      </Row>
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
      if (part === '5') { n++; if (chosen[k] === it.answer) c++ } else it.questions.forEach((q, qi) => { n++; if (chosen[k]?.[qi] === q.answer) c++ })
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
        ? items.map((it, k) => <Part5Item key={it.id + round} item={it} number={k + 1} chosen={chosen[k]} onChoose={(c, ok) => { recordAnswer(it.id, ok); setChosen({ ...chosen, [k]: c }) }} />)
        : items.map((it, k) => <ReadingItem key={it.id + round} item={it} number={k + 1} chosen={chosen[k]} onChoose={(qi, c, ok) => { recordAnswer(`${it.id}:${qi}`, ok); setChosen({ ...chosen, [k]: { ...(chosen[k] || {}), [qi]: c } }) }} />)}
      {answeredN >= stats.n ? (
        finished ? <ScoreSummary correct={stats.c} total={stats.n} onRetry={() => { setRound(round + 1); window.scrollTo(0, 0) }} />
          : <div style={{ textAlign: 'center' }}><Button type="primary" size="large" onClick={() => { setFinished(true); task.complete() }}>Hoàn thành</Button></div>
      ) : <Text type="secondary" style={{ display: 'block', textAlign: 'center' }}>Đã làm {answeredN}/{stats.n} · đúng {stats.c}</Text>}
    </div>
  )
}
