import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button, Card, Col, Empty as AntEmpty, Input, Result, Row, Space, Tag, Typography } from 'antd'
import { SyncOutlined } from '@ant-design/icons'
import { loadMany, shuffle, useData, useManifest } from '../lib/data'
import { getState, isDue, isMastered, srsGrade, today, useStore } from '../lib/store'
import { playFile, speak, stop } from '../lib/tts'
import { useTask } from '../lib/tasks'
import { Empty, LevelBadge, Loading, MCQ, PageHeader, Progress, ScoreSummary, SpeakButton, Tabs } from '../components/ui'

const { Text, Title } = Typography
const POS = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ', prep: 'giới từ', conj: 'liên từ', phr: 'cụm từ', phrv: 'cụm động từ' }
const sayWord = (w) => { stop(); w.audio ? playFile(w.audio) : speak(w.word) }

export function VocabList() {
  const { data: m, error } = useManifest()
  const srs = useStore((s) => s.srs)
  const [allWords, setAllWords] = useState(null)
  useEffect(() => { if (m) loadMany(m.vocab.map((v) => v.file)).then(setAllWords) }, [m])
  if (!m) return <Loading error={error} />
  const due = Object.values(srs).filter(isDue).length
  return (
    <div>
      <PageHeader title="📚 Từ vựng TOEIC" subtitle={`${m.vocab.length} chủ đề · ${m.vocab.reduce((a, v) => a + v.count, 0)} từ — flashcard lặp lại ngắt quãng, có phát âm giọng thật`}>
        <Link to="/vocab/review"><Button type="primary" icon={<SyncOutlined />}>Ôn tập ({due} thẻ đến hạn)</Button></Link>
      </PageHeader>
      {[1, 2, 3].map((lv) => (
        <section key={lv}>
          <Title level={4} className="section-title"><LevelBadge level={lv} /> {lv === 1 ? 'Nền tảng & chủ đề thường gặp' : lv === 2 ? 'Chủ đề kinh doanh' : 'Nâng cao — phân biệt 800 và 900+'}</Title>
          <Row gutter={[16, 16]}>
            {m.vocab.filter((v) => v.level === lv).map((v) => {
              const words = allWords?.find((j) => j.id === v.id)?.words || []
              const learned = words.filter((w) => srs[w.word]).length
              const mastered = words.filter((w) => isMastered(srs[w.word])).length
              return (
                <Col key={v.id} xs={24} sm={12} lg={8} xxl={6}>
                  <Link to={`/vocab/${v.id}`}>
                    <Card hoverable size="small">
                      <Space style={{ width: '100%', justifyContent: 'space-between' }}><b>{v.title_vi}</b><Tag bordered={false}>{v.id}</Tag></Space>
                      <div><Text type="secondary">{v.title} · {v.count} từ</Text></div>
                      <Progress size="small" value={learned} max={v.count} />
                      <Text type="secondary" style={{ fontSize: 12 }}>Đã học {learned} · Thuộc {mastered}</Text>
                    </Card>
                  </Link>
                </Col>
              )
            })}
          </Row>
        </section>
      ))}
    </div>
  )
}

function WordRow({ w }) {
  const srs = useStore((s) => s.srs[w.word])
  return (
    <div className="word-row">
      <div className="word-main">
        <SpeakButton text={w.word} audio={w.audio} small />
        <div>
          <b className="word">{w.word}</b> <span className="ipa">{w.ipa}</span> <Tag bordered={false}>{POS[w.pos] || w.pos}</Tag>
          {srs && <Tag color="green" bordered={false}>hộp {srs.box}</Tag>}
          <div className="meaning">{w.meaning_vi}</div>
        </div>
      </div>
      <div>
        <div className="example"><SpeakButton text={w.example} audio={w.example_audio} small /> <i>{w.example}</i></div>
        <Text type="secondary">{w.example_vi}</Text>
        {w.family && <div><Text style={{ fontSize: 13 }}>🌳 Họ từ: {w.family}</Text></div>}
        {w.collocations?.length > 0 && <div><Text style={{ fontSize: 13 }}>🔗 {w.collocations.join(' · ')}</Text></div>}
        {w.note_vi && <div className="trap">⚠️ {w.note_vi}</div>}
      </div>
    </div>
  )
}

function Flashcards({ words, onFinish, title }) {
  const [queue, setQueue] = useState(words)
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const [doneCount, setDone] = useState(0)
  const gradeRef = useRef(null)
  useEffect(() => { setQueue(words); setI(0); setFlip(false); setDone(0) }, [words])
  const w = queue[i]
  useEffect(() => { if (w) sayWord(w) }, [w])
  useEffect(() => {
    const onKey = (e) => {
      if (!w || /input|textarea/i.test(e.target.tagName)) return
      if (e.code === 'Space') { e.preventDefault(); setFlip((f) => !f) } else if (flip && ['1', '2', '3', '4'].includes(e.key)) gradeRef.current?.(Number(e.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [w, flip])
  if (!queue.length) return <Empty>Không có thẻ nào cần học lúc này 🎉</Empty>
  if (!w) return <Card><Result status="success" title={`Hoàn thành ${doneCount} thẻ${title ? ` – ${title}` : ''}`} subTitle="Hệ thống sẽ nhắc bạn ôn lại đúng lúc sắp quên." extra={onFinish} /></Card>
  const grade = (g) => {
    srsGrade(w.word, g)
    setDone((d) => d + 1)
    setFlip(false)
    if (g === 0) setQueue((q) => [...q, w])
    setI((x) => x + 1)
  }
  gradeRef.current = grade
  return (
    <div className="flash-wrap">
      <Progress value={i} max={queue.length} label={`${i + 1}/${queue.length}`} />
      <Card className={'flashcard' + (flip ? ' flipped' : '')} onClick={() => setFlip(!flip)}>
        {!flip ? (
          <div>
            <div className="fc-word">{w.word}</div>
            <div className="ipa">{w.ipa} · {POS[w.pos] || w.pos}</div>
            <SpeakButton text={w.word} audio={w.audio} />
            <div><Text type="secondary">Nhấn để lật (Space) · chấm điểm bằng phím 1–4</Text></div>
          </div>
        ) : (
          <div className="fc-back">
            <div className="fc-meaning">{w.meaning_vi}</div>
            <div className="example"><SpeakButton text={w.example} audio={w.example_audio} small /> <i>{w.example}</i></div>
            <Text type="secondary">{w.example_vi}</Text>
            {w.family && <div><Text style={{ fontSize: 13 }}>🌳 {w.family}</Text></div>}
            {w.note_vi && <div className="trap">⚠️ {w.note_vi}</div>}
          </div>
        )}
      </Card>
      <Space wrap style={{ width: '100%', justifyContent: 'center' }}>
        {flip ? (
          <>
            <Button danger onClick={() => grade(0)}>1 · Quên</Button>
            <Button onClick={() => grade(1)}>2 · Khó</Button>
            <Button type="primary" ghost onClick={() => grade(2)}>3 · Nhớ</Button>
            <Button type="primary" onClick={() => grade(3)}>4 · Dễ</Button>
          </>
        ) : <Button type="primary" size="large" onClick={() => setFlip(true)}>Lật thẻ</Button>}
      </Space>
    </div>
  )
}

function buildQuiz(words, pool, n = 15) {
  return shuffle(words).slice(0, n).map((w, k) => {
    const type = k % 4
    const distract = shuffle(pool.filter((x) => x.word !== w.word && x.meaning_vi !== w.meaning_vi)).slice(0, 3)
    const opts = shuffle([w, ...distract])
    const answer = opts.indexOf(w)
    if (type === 0) return { w, type, q: <>Nghĩa của <b>{w.word}</b> <span className="ipa">{w.ipa}</span> là gì?</>, options: opts.map((o) => o.meaning_vi), answer }
    if (type === 1) return { w, type, q: <>Từ nào có nghĩa “<b>{w.meaning_vi}</b>”?</>, options: opts.map((o) => o.word), answer }
    if (type === 2) return { w, type, q: <>🎧 Nghe và chọn từ đúng</>, options: opts.map((o) => o.word), answer, listen: true }
    return { w, type, spell: true }
  })
}

function SpellQ({ w, onDone }) {
  const [v, setV] = useState('')
  const [res, setRes] = useState(null)
  useEffect(() => { sayWord(w) }, [w])
  const check = () => { const ok = v.trim().toLowerCase() === w.word.toLowerCase(); setRes(ok); onDone(ok) }
  return (
    <div className="mcq">
      <div className="mcq-q">✍️ Nghe và gõ lại từ (gợi ý: {w.meaning_vi})</div>
      <Space.Compact style={{ width: '100%', maxWidth: 420 }}>
        <Button onClick={() => sayWord(w)}>🔊</Button>
        <Input value={v} onChange={(e) => setV(e.target.value)} onPressEnter={() => res === null && check()} disabled={res !== null} placeholder="Gõ từ bạn nghe được…" />
        <Button type="primary" onClick={check} disabled={res !== null || !v.trim()}>Kiểm tra</Button>
      </Space.Compact>
      {res !== null && <div style={{ marginTop: 8 }}>{res ? <Tag color="success">Chính xác!</Tag> : <Tag color="error">Đáp án: {w.word}</Tag>} <Text type="secondary">{w.ipa} — {w.meaning_vi}</Text></div>}
    </div>
  )
}

function Quiz({ words, pool, onDone }) {
  const [quiz, setQuiz] = useState(() => buildQuiz(words, pool))
  const [i, setI] = useState(0)
  const [res, setRes] = useState({})
  const item = quiz[i]
  useEffect(() => { if (item?.listen) sayWord(item.w) }, [item])
  const correct = Object.values(res).filter((r) => r.ok).length
  if (!item) return <ScoreSummary correct={correct} total={quiz.length} onRetry={() => { setQuiz(buildQuiz(words, pool)); setI(0); setRes({}) }} />
  const record = (val) => {
    setRes({ ...res, [i]: val })
    if (!val.ok) srsGrade(item.w.word, 0)
    if (i === quiz.length - 1 && onDone) onDone(correct + (val.ok ? 1 : 0), quiz.length)
  }
  return (
    <Card>
      <Progress value={i} max={quiz.length} label={`Câu ${i + 1}/${quiz.length}`} />
      {item.spell ? <SpellQ key={i} w={item.w} onDone={(ok) => record({ ok })} /> : (
        <>
          {item.listen && <SpeakButton text={item.w.word} audio={item.w.audio} label="Nghe lại" />}
          <MCQ q={item.q} options={item.options} answer={item.answer} chosen={res[i]?.c}
            explain={<>{item.w.word} {item.w.ipa} — {item.w.meaning_vi}. <i>{item.w.example}</i></>}
            onChoose={(c, ok) => record({ c, ok })} />
        </>
      )}
      {res[i] && <Button type="primary" onClick={() => setI(i + 1)}>{i === quiz.length - 1 ? 'Xem kết quả' : 'Câu tiếp →'}</Button>}
    </Card>
  )
}

const PARTS = 3

export function VocabTopic() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const { data: m } = useManifest()
  const entry = m?.vocab.find((v) => v.id === id)
  const { data: topic, error } = useData(entry?.file)
  const task = useTask()
  const [tab, setTab] = useState(sp.get('mode') || (task.key ? 'flash' : 'list'))
  const srs = useStore((s) => s.srs)
  // ?part=1..3: lộ trình chia mỗi chủ đề thành 3 phần ~10 từ cho buổi học ngắn
  const part = Number(sp.get('part')) || 0
  const words = useMemo(() => {
    if (!topic) return []
    if (!part) return topic.words
    const size = Math.ceil(topic.words.length / PARTS)
    return topic.words.slice((part - 1) * size, part * size)
  }, [topic, part])
  const flashWords = useMemo(() => {
    const st = getState().srs
    return [...words.filter((w) => st[w.word] && isDue(st[w.word])), ...words.filter((w) => !st[w.word])]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, tab])
  if (!topic) return <Loading error={error || (m && !entry && new Error('Không có chủ đề ' + id))} />
  const learned = words.filter((w) => srs[w.word]).length
  return (
    <div>
      <PageHeader back="/vocab" title={topic.title_vi + (part ? ` · phần ${part}/${PARTS}` : '')} subtitle={`${topic.title} · ${words.length} từ · đã học ${learned}`}>
        <LevelBadge level={topic.level} />
        {part > 0 && <Link to={`/vocab/${id}`}><Button size="small">Xem cả chủ đề</Button></Link>}
      </PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'list', label: '📋 Danh sách' }, { value: 'flash', label: '🃏 Flashcard' }, { value: 'quiz', label: '✅ Kiểm tra' }]} />
      {tab === 'list' && (
        <Card>
          <Text type="secondary">Mẹo: đọc to từ + câu ví dụ, chú ý <b>họ từ</b> (Part 5 rất hay hỏi từ loại) và các ⚠️ bẫy.</Text>
          {words.map((w) => <WordRow key={w.word} w={w} />)}
        </Card>
      )}
      {tab === 'flash' && <Flashcards words={flashWords} title={topic.title_vi} onFinish={<Button type="primary" onClick={() => { task.complete(); setTab('quiz') }}>Làm bài kiểm tra →</Button>} />}
      {tab === 'quiz' && <Quiz key={part} words={words} pool={topic.words} onDone={(c, n) => { if (c / n >= 0.6) task.complete() }} />}
    </div>
  )
}

export function VocabReview() {
  const { data: m, error } = useManifest()
  const [words, setWords] = useState(null)
  const task = useTask()
  useEffect(() => {
    if (!m) return
    loadMany(m.vocab.map((v) => v.file)).then((all) => {
      const st = getState().srs
      const list = all.flatMap((j) => j.words).filter((w) => isDue(st[w.word]))
      list.sort((a, b) => st[a.word].box - st[b.word].box)
      setWords(list.slice(0, 100))
    })
  }, [m])
  if (!words) return <Loading error={error} />
  return (
    <div>
      <PageHeader back="/vocab" title="🔁 Ôn tập flashcard" subtitle={`${words.length} thẻ đến hạn hôm nay (${today()})`} />
      {words.length === 0 ? (
        <Card><AntEmpty description={<>Không có thẻ nào đến hạn. Học chủ đề mới ở trang <Link to="/vocab">Từ vựng</Link>.</>}><Button onClick={task.complete}>Đánh dấu nhiệm vụ xong</Button></AntEmpty></Card>
      ) : <Flashcards words={words} onFinish={<Button type="primary" onClick={task.complete}>Hoàn thành ✓</Button>} />}
    </div>
  )
}
