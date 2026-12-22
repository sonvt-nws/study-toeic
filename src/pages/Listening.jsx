import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, Card, Col, Row, Segmented, Space, Tag, Typography } from 'antd'
import { PauseCircleOutlined, PlayCircleOutlined } from '@ant-design/icons'
import { asset, loadPartItems, LETTERS, useData, useManifest } from '../lib/data'
import { pickItems, recordAnswer, useStore } from '../lib/store'
import { accentFor, playSequence, stop, ttsSupported } from '../lib/tts'
import { PART_NAMES, useTask } from '../lib/tasks'
import { Collapse, Empty, LevelBadge, Loading, MCQ, PageHeader, Progress, SceneImage, ScoreSummary } from '../components/ui'

const { Text, Paragraph } = Typography
const DEFAULT_COUNT = { 1: 6, 2: 10, 3: 3, 4: 3 }
const ACCENT = { US: '🇺🇸 Mỹ', UK: '🇬🇧 Anh', AU: '🇦🇺 Úc', CA: '🇨🇦 Canada' }

export function audioParts(item, part) {
  const acc = item.accent || 'US'
  if (part === 1) return item.options.map((o, i) => ({ text: `(${LETTERS[i]}) ${o}`, accent: acc, speaker: 'M', pause: 700 }))
  if (part === 2) {
    const other = acc === 'US' ? 'UK' : 'US'
    return [{ text: item.question, accent: acc, speaker: 'W', pause: 900 }, ...item.options.map((o, i) => ({ text: `(${LETTERS[i]}) ${o}`, accent: other, speaker: 'M', pause: 700 }))]
  }
  return item.script.map((l) => ({ text: l.text, accent: accentFor(acc, l.speaker), speaker: l.speaker || 'W', pause: 450 }))
}

export function transcriptLines(item, part) {
  if (part === 1) return item.options.map((o, i) => ({ speaker: '', text: `(${LETTERS[i]}) ${o}` }))
  if (part === 2) return [{ speaker: 'Q', text: item.question }, ...item.options.map((o, i) => ({ speaker: LETTERS[i], text: o }))]
  return item.script
}

export function Graphic({ g }) {
  if (!g) return null
  return (
    <div className="graphic">
      {g.title && <b>{g.title}</b>}
      {g.rows ? <table><tbody>{g.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody></table> : g.text ? <pre>{g.text}</pre> : null}
    </div>
  )
}

/** Trình phát: file mp3 (giọng neural theo accent) nếu có; không thì đọc bằng TTS trình duyệt. */
export function AudioPlayer({ item, part, autoPlay, onLine, playerRef, exam }) {
  const ref = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  useEffect(() => { if (playerRef) playerRef.current = ref.current }, [playerRef])
  useEffect(() => {
    const a = ref.current
    if (!a || !item.audio_marks) return
    const onTime = () => {
      const t = a.currentTime
      let k = -1
      item.audio_marks.forEach((m, i) => { if (t >= m) k = i })
      onLine?.(k)
    }
    a.addEventListener('timeupdate', onTime)
    return () => a.removeEventListener('timeupdate', onTime)
  }, [item, onLine])
  useEffect(() => { if (ref.current) ref.current.playbackRate = rate }, [rate])
  useEffect(() => {
    if (item.audio) { if (autoPlay) ref.current?.play().catch(() => {}) } else if (autoPlay) playTTS()
    return () => { stop(); ref.current?.pause() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])
  const playTTS = async () => { setPlaying(true); await playSequence(audioParts(item, part), { onLine }); setPlaying(false) }

  return (
    <div className="audio-row">
      {item.audio ? (
        <>
          <audio ref={ref} controls preload="metadata" src={asset(item.audio)} />
          {!exam && <Segmented size="small" value={rate} onChange={setRate} options={[{ label: '0.75×', value: 0.75 }, { label: '1×', value: 1 }, { label: '1.25×', value: 1.25 }]} />}
        </>
      ) : !playing
        ? <Button type="primary" icon={<PlayCircleOutlined />} onClick={playTTS}>Nghe</Button>
        : <Button icon={<PauseCircleOutlined />} onClick={() => { stop(); setPlaying(false) }}>Dừng</Button>}
      <Tag bordered={false}>{ACCENT[item.accent] || item.accent}</Tag>
      {!item.audio && !ttsSupported() && <Text type="danger">Trình duyệt không hỗ trợ đọc — dùng Chrome/Edge.</Text>}
    </div>
  )
}

function Transcript({ item, part, active, playerRef }) {
  const lines = transcriptLines(item, part)
  const seek = (i) => {
    const a = playerRef?.current
    if (a && item.audio_marks?.[i] !== undefined) { a.currentTime = item.audio_marks[i]; a.play() }
  }
  return (
    <div className="transcript">
      {item.audio_marks && <Text type="secondary" style={{ fontSize: 12 }}>Bấm vào một câu để nghe lại câu đó (shadowing).</Text>}
      {lines.map((l, i) => (
        <p key={i} className={i === active ? 'active' : ''} onClick={() => seek(i)} style={item.audio_marks ? { cursor: 'pointer' } : undefined}>
          {l.speaker && <b className="spk">{l.speaker}: </b>}{l.text}
        </p>
      ))}
      {item.translation_vi && <Collapse title="Bản dịch tiếng Việt"><p>{item.translation_vi}</p></Collapse>}
    </div>
  )
}

export function ListeningItem({ item, part, chosen = {}, onChoose, reveal, autoPlay, number }) {
  const [active, setActive] = useState(-1)
  const playerRef = useRef(null)
  const qs = part <= 2 ? [{ q: part === 1 ? 'Chọn câu mô tả đúng nhất bức tranh.' : 'Chọn câu trả lời phù hợp nhất.', options: item.options, answer: item.answer, explain_vi: item.explain_vi }] : item.questions
  const allAnswered = qs.every((_, i) => chosen[i] !== undefined)
  const showTranscript = reveal === undefined ? allAnswered : reveal
  return (
    <Card size="small" className="mb" title={<Space><span>{number ? `#${number}` : ''}</span><Text type="secondary" style={{ fontWeight: 400 }}>{reveal === false ? '' : item.id}{reveal === false ? '' : item.talk_type ? ` · ${item.talk_type}` : item.topic ? ` · ${item.topic}` : ''}</Text></Space>} extra={reveal !== false && <LevelBadge level={item.level} />}>
      {item.image && <SceneImage src={item.image} alt="Part 1" />}
      <AudioPlayer item={item} part={part} autoPlay={autoPlay} onLine={setActive} playerRef={playerRef} exam={reveal === false} />
      <Graphic g={item.graphic} />
      {qs.map((q, qi) => (
        <MCQ key={qi} numberLabel={part >= 3 ? qi + 1 : null} q={q.q} options={q.options} answer={q.answer} explain={q.explain_vi}
          chosen={chosen[qi]} reveal={reveal} hideText={part <= 2} onChoose={(c, ok) => onChoose?.(qi, c, ok)} />
      ))}
      {showTranscript && <Collapse title="📜 Transcript (đọc lại & nghe nhại theo)" open={part >= 3}><Transcript item={item} part={part} active={active} playerRef={playerRef} /></Collapse>}
    </Card>
  )
}

export function ListeningHome() {
  const { data: m, error } = useManifest()
  const { data: strat } = useData('strategies.json')
  const answers = useStore((s) => s.answers)
  if (!m) return <Loading error={error} />
  const parts = [1, 2, 3, 4].map((p) => ({ part: p, files: m.listening.filter((f) => f.part === p) })).filter((p) => p.files.length)
  return (
    <div>
      <PageHeader title="🎧 Listening" subtitle="100 câu · ~45 phút · 4 part · 5–495 điểm. Audio giọng neural luân phiên Mỹ / Anh / Úc / Canada như đề thật." />
      <Row gutter={[16, 16]}>
        {parts.map(({ part, files }) => {
          const s = strat?.parts?.find((x) => x.key === 'L' + part)
          const done = Object.entries(answers).filter(([k]) => k.startsWith(`l${part}-`))
          const c = done.reduce((a, [, v]) => a + v.c, 0)
          const w = done.reduce((a, [, v]) => a + v.w, 0)
          const count = files.reduce((a, f) => a + f.count, 0)
          return (
            <Col key={part} xs={24} md={12}>
              <Card title={PART_NAMES.listening[part]} extra={<Tag color="orange" bordered={false}>{count} {part >= 3 ? 'bài' : 'câu'}</Tag>} style={{ height: '100%' }}>
                <Paragraph type="secondary">{s?.format_vi || files[0].title}</Paragraph>
                <Paragraph><Text>Độ chính xác: <b>{c + w ? Math.round((c / (c + w)) * 100) + '%' : '—'}</b></Text></Paragraph>
                <Space wrap>
                  <Link to={`/listening/${part}`}><Button type="primary">Luyện tập</Button></Link>
                  {[1, 2, 3].map((lv) => <Link key={lv} to={`/listening/${part}?level=${lv}`}><Button size="small">Mức {lv}</Button></Link>)}
                </Space>
                {s && <Collapse title="Mẹo & bẫy"><ul>{s.tips_vi.map((t, i) => <li key={i}>{t}</li>)}</ul>{s.traps_vi && <><b>Bẫy thường gặp</b><ul>{s.traps_vi.map((t, i) => <li key={i}>{t}</li>)}</ul></>}</Collapse>}
              </Card>
            </Col>
          )
        })}
      </Row>
      <Card style={{ marginTop: 16, background: 'var(--orange-soft)' }}>
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <div><b>🎙️ Nghe giọng người thật (VOA Learning English)</b><br /><Text type="secondary">Bài nghe công sở & bản tin do người thật đọc, có transcript và câu hỏi — public domain.</Text></div>
          <Link to="/listening/real"><Button type="primary">Vào luyện</Button></Link>
        </Space>
      </Card>
      <Card title="🎯 Cách luyện nghe hiệu quả (4 bước)" style={{ marginTop: 16 }}>
        <ol>
          <li>Nghe &amp; làm bài như thi thật (không xem transcript).</li>
          <li>Xem đáp án + giải thích, đánh dấu từ không nghe ra.</li>
          <li>Mở transcript, bấm từng câu để nghe lại và đọc theo (shadowing), giảm tốc 0.75× nếu cần.</li>
          <li>Nghe lại lần cuối ở 1.25× không nhìn chữ — phải nghe rõ 100%.</li>
        </ol>
        <Alert type="info" showIcon message={<>Muốn nghe thêm giọng người đọc thật của ETS: xem trang <Link to="/resources">Tài nguyên</Link> (đề mẫu chính thức miễn phí).</>} />
      </Card>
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
  const [chosen, setChosen] = useState({})
  const [round, setRound] = useState(0)
  const count = task.count || DEFAULT_COUNT[part] || 5

  useEffect(() => {
    if (!m) return
    loadPartItems(m, 'listening', part).then((all) => { setItems(pickItems(all, count, { level: task.level })); setI(0); setChosen({}) }).catch(setError)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, part, round, task.level])

  const stats = useMemo(() => {
    let c = 0, n = 0
    items?.forEach((it, k) => { const ch = chosen[k] || {}; (part <= 2 ? [it] : it.questions).forEach((q, qi) => { n++; if (ch[qi] === q.answer) c++ }) })
    return { c, n }
  }, [items, chosen, part])

  if (!items) return <Loading error={error} />
  if (!items.length) return <Empty>Chưa có dữ liệu cho phần này.</Empty>
  const item = items[i]
  const finished = i >= items.length
  return (
    <div>
      <PageHeader back="/listening" title={PART_NAMES.listening[part]} subtitle={`Lượt luyện ${items.length} ${part >= 3 ? 'bài' : 'câu'}${task.level ? ' · mức ' + task.level : ''}`} />
      {!finished && <Progress value={i} max={items.length} label={`${i + 1}/${items.length}`} />}
      {finished ? <ScoreSummary correct={stats.c} total={stats.n} onRetry={() => setRound(round + 1)} extra={<Text key="x" type="secondary">Câu sai sẽ được ưu tiên xuất hiện lại ở lượt sau.</Text>} /> : (
        <>
          <ListeningItem key={item.id} item={item} part={part} number={i + 1} autoPlay chosen={chosen[i]}
            onChoose={(qi, c, ok) => { recordAnswer(part <= 2 ? item.id : `${item.id}:${qi}`, ok); setChosen({ ...chosen, [i]: { ...(chosen[i] || {}), [qi]: c } }) }} />
          <Space style={{ width: '100%', justifyContent: 'space-between' }}>
            <Button disabled={i === 0} onClick={() => setI(i - 1)}>← Trước</Button>
            <Button type="primary" onClick={() => { stop(); if (i + 1 >= items.length) task.complete(); setI(i + 1) }}>{i + 1 >= items.length ? 'Xem kết quả' : 'Tiếp →'}</Button>
          </Space>
        </>
      )}
    </div>
  )
}
