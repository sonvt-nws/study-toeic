import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { loadMany, shuffle, useData, useManifest } from '../lib/data'
import { getState, isDue, isMastered, srsGrade, today, useStore } from '../lib/store'
import { speak, stop } from '../lib/tts'
import { useTask } from '../lib/tasks'
import { Empty, LevelBadge, Loading, MCQ, PageHeader, Progress, ScoreSummary, SpeakButton, Tabs } from '../components/ui'

const POS = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ', prep: 'giới từ', conj: 'liên từ', phr: 'cụm từ', phrv: 'cụm động từ' }

export function VocabList() {
  const { data: m, error } = useManifest()
  const srs = useStore((s) => s.srs)
  const [allWords, setAllWords] = useState(null)
  useEffect(() => {
    if (m) loadMany(m.vocab.map((v) => v.file)).then(setAllWords)
  }, [m])
  if (!m) return <Loading error={error} />
  const due = Object.values(srs).filter(isDue).length
  const levels = [1, 2, 3]
  return (
    <div>
      <PageHeader title="📚 Từ vựng TOEIC" subtitle={`${m.vocab.length} chủ đề · ${m.vocab.reduce((a, v) => a + v.count, 0)} từ — học bằng flashcard lặp lại ngắt quãng`}>
        <Link className="btn" to="/vocab/review">🔁 Ôn tập ({due} thẻ đến hạn)</Link>
      </PageHeader>
      {levels.map((lv) => (
        <section key={lv}>
          <h2 className="section-title"><LevelBadge level={lv} /> {lv === 1 ? 'Nền tảng & chủ đề thường gặp' : lv === 2 ? 'Chủ đề kinh doanh' : 'Nâng cao — phân biệt 800 và 900+'}</h2>
          <div className="grid-3">
            {m.vocab.filter((v) => v.level === lv).map((v) => {
              const words = allWords?.find((j) => j.id === v.id)?.words || []
              const learned = words.filter((w) => srs[w.word]).length
              const mastered = words.filter((w) => isMastered(srs[w.word])).length
              return (
                <Link key={v.id} to={`/vocab/${v.id}`} className="card topic-card">
                  <div className="row-between"><b>{v.title_vi}</b><small className="muted">{v.id}</small></div>
                  <small className="muted">{v.title} · {v.count} từ</small>
                  <Progress value={learned} max={v.count} />
                  <small className="muted">Đã học {learned} · Thuộc {mastered}</small>
                </Link>
              )
            })}
          </div>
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
        <SpeakButton text={w.word} small />
        <div>
          <b className="word">{w.word}</b> <span className="ipa">{w.ipa}</span> <span className="pos">{POS[w.pos] || w.pos}</span>
          {srs && <span className={'box-badge b' + srs.box} title="Hộp Leitner">hộp {srs.box}</span>}
          <div className="meaning">{w.meaning_vi}</div>
        </div>
      </div>
      <div className="word-extra">
        <div className="example"><SpeakButton text={w.example} small /> <i>{w.example}</i></div>
        <div className="muted">{w.example_vi}</div>
        {w.family && <div><small>🌳 Họ từ: {w.family}</small></div>}
        {w.collocations?.length > 0 && <div><small>🔗 {w.collocations.join(' · ')}</small></div>}
        {w.note_vi && <div className="trap">⚠️ {w.note_vi}</div>}
      </div>
    </div>
  )
}

/* ---------------- Flashcards ---------------- */
function Flashcards({ words, onFinish, title }) {
  const [queue, setQueue] = useState(words)
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const [doneCount, setDone] = useState(0)
  useEffect(() => { setQueue(words); setI(0); setFlip(false); setDone(0) }, [words])
  const w = queue[i]
  useEffect(() => { if (w) { stop(); speak(w.word) } }, [w])
  useEffect(() => {
    const onKey = (e) => {
      if (!w || /input|textarea/i.test(e.target.tagName)) return
      if (e.code === 'Space') { e.preventDefault(); setFlip((f) => !f) }
      else if (flip && ['1', '2', '3', '4'].includes(e.key)) gradeRef.current?.(Number(e.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [w, flip])
  const gradeRef = React.useRef(null)
  if (!queue.length) return <Empty>🎉 Không có thẻ nào cần học lúc này.</Empty>
  if (!w) {
    return (
      <div className="card center">
        <h3>🎉 Hoàn thành {doneCount} thẻ{title ? ` – ${title}` : ''}</h3>
        <p className="muted">Hệ thống sẽ nhắc bạn ôn lại đúng lúc sắp quên.</p>
        {onFinish}
      </div>
    )
  }
  const grade = (g) => {
    srsGrade(w.word, g)
    setDone((d) => d + 1)
    setFlip(false)
    if (g === 0) setQueue((q) => [...q, w]) // quên → đưa lại cuối hàng
    setI((x) => x + 1)
  }
  gradeRef.current = grade
  return (
    <div className="flash-wrap">
      <Progress value={i} max={queue.length} />
      <small className="muted">{i + 1}/{queue.length}</small>
      <div className={'flashcard' + (flip ? ' flipped' : '')} onClick={() => setFlip(!flip)}>
        {!flip ? (
          <div className="fc-front">
            <div className="fc-word">{w.word}</div>
            <div className="ipa">{w.ipa} · {POS[w.pos] || w.pos}</div>
            <SpeakButton text={w.word} />
            <p className="muted">Nhấn để lật thẻ (phím Space) · chấm điểm bằng phím 1–4</p>
          </div>
        ) : (
          <div className="fc-back">
            <div className="fc-meaning">{w.meaning_vi}</div>
            <div className="example"><SpeakButton text={w.example} small /> <i>{w.example}</i></div>
            <div className="muted">{w.example_vi}</div>
            {w.family && <div><small>🌳 {w.family}</small></div>}
            {w.note_vi && <div className="trap">⚠️ {w.note_vi}</div>}
          </div>
        )}
      </div>
      {flip ? (
        <div className="grade-row">
          <button className="btn red" onClick={() => grade(0)}>Quên</button>
          <button className="btn orange" onClick={() => grade(1)}>Khó</button>
          <button className="btn green" onClick={() => grade(2)}>Nhớ</button>
          <button className="btn blue" onClick={() => grade(3)}>Dễ</button>
        </div>
      ) : (
        <div className="grade-row"><button className="btn" onClick={() => setFlip(true)}>Lật thẻ</button></div>
      )}
    </div>
  )
}

/* ---------------- Quiz ---------------- */
function buildQuiz(words, pool, n = 15) {
  const pick = shuffle(words).slice(0, n)
  return pick.map((w, k) => {
    const type = k % 3
    const distract = shuffle(pool.filter((x) => x.word !== w.word && x.meaning_vi !== w.meaning_vi)).slice(0, 3)
    const opts = shuffle([w, ...distract])
    const answer = opts.indexOf(w)
    if (type === 0) return { w, type, q: <>Nghĩa của <b>{w.word}</b> <span className="ipa">{w.ipa}</span> là gì?</>, options: opts.map((o) => o.meaning_vi), answer }
    if (type === 1) return { w, type, q: <>Từ nào có nghĩa “<b>{w.meaning_vi}</b>”?</>, options: opts.map((o) => o.word), answer }
    return { w, type, q: <>🎧 Nghe và chọn từ đúng</>, options: opts.map((o) => o.word), answer, listen: true }
  })
}

function Quiz({ words, pool, onDone }) {
  const [quiz, setQuiz] = useState(() => buildQuiz(words, pool))
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState({})
  const item = quiz[i]
  useEffect(() => { if (item?.listen) speak(item.w.word) }, [item])
  const correct = Object.entries(chosen).filter(([k, v]) => quiz[k].answer === v).length
  if (!item) {
    return <ScoreSummary correct={correct} total={quiz.length} onRetry={() => { setQuiz(buildQuiz(words, pool)); setI(0); setChosen({}) }} />
  }
  return (
    <div className="card">
      <Progress value={i} max={quiz.length} />
      <small className="muted">Câu {i + 1}/{quiz.length}</small>
      {item.listen && <div><SpeakButton text={item.w.word} label="Nghe lại" /></div>}
      <MCQ q={item.q} options={item.options} answer={item.answer} chosen={chosen[i]}
        explain={<>{item.w.word} {item.w.ipa} — {item.w.meaning_vi}. <i>{item.w.example}</i></>}
        onChoose={(c, ok) => {
          setChosen({ ...chosen, [i]: c })
          if (!ok) srsGrade(item.w.word, 0)
          if (i === quiz.length - 1 && onDone) onDone(correct + (ok ? 1 : 0), quiz.length)
        }} />
      {chosen[i] !== undefined && <button className="btn" onClick={() => setI(i + 1)}>{i === quiz.length - 1 ? 'Xem kết quả' : 'Câu tiếp →'}</button>}
    </div>
  )
}

export function VocabTopic() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const { data: m } = useManifest()
  const entry = m?.vocab.find((v) => v.id === id)
  const { data: topic, error } = useData(entry?.file)
  const task = useTask()
  const [tab, setTab] = useState(sp.get('mode') || (task.key ? 'flash' : 'list'))
  const srs = useStore((s) => s.srs)
  const flashWords = useMemo(() => {
    if (!topic) return []
    const st = getState().srs
    const fresh = topic.words.filter((w) => !st[w.word])
    const due = topic.words.filter((w) => st[w.word] && isDue(st[w.word]))
    return [...due, ...fresh]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, tab])
  if (!topic) return <Loading error={error || (!m ? null : !entry && new Error('Không có chủ đề ' + id))} />
  const learned = topic.words.filter((w) => srs[w.word]).length
  return (
    <div>
      <PageHeader back="/vocab" title={`${topic.title_vi}`} subtitle={`${topic.title} · ${topic.words.length} từ · đã học ${learned}`} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'list', label: '📋 Danh sách' }, { value: 'flash', label: '🃏 Flashcard' }, { value: 'quiz', label: '✅ Kiểm tra' }]} />
      {tab === 'list' && (
        <div className="card">
          <p className="muted">Mẹo: đọc to từ + câu ví dụ, chú ý <b>họ từ</b> (Part 5 rất hay hỏi từ loại) và các ⚠️ bẫy.</p>
          {topic.words.map((w) => <WordRow key={w.word} w={w} />)}
        </div>
      )}
      {tab === 'flash' && <Flashcards words={flashWords} title={topic.title_vi} onFinish={<button className="btn" onClick={() => { task.complete(); setTab('quiz') }}>Làm bài kiểm tra →</button>} />}
      {tab === 'quiz' && <Quiz words={topic.words} pool={topic.words} onDone={(c, n) => { if (c / n >= 0.6) task.complete() }} />}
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
      list.sort((a, b) => (st[a.word].box - st[b.word].box))
      setWords(list.slice(0, 100))
    })
  }, [m])
  if (!words) return <Loading error={error} />
  return (
    <div>
      <PageHeader back="/vocab" title="🔁 Ôn tập flashcard" subtitle={`${words.length} thẻ đến hạn hôm nay (${today()})`} />
      {words.length === 0 ? (
        <Empty>✅ Không có thẻ nào đến hạn. Học chủ đề mới ở trang <Link to="/vocab">Từ vựng</Link>. <button className="btn ghost" onClick={task.complete}>Đánh dấu nhiệm vụ xong</button></Empty>
      ) : (
        <Flashcards words={words} onFinish={<button className="btn" onClick={task.complete}>Hoàn thành ✓</button>} />
      )}
    </div>
  )
}
