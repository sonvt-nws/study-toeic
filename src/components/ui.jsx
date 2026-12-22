import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Collapse as AntCollapse, Empty as AntEmpty, Flex, Progress as AntProgress, Result, Segmented, Skeleton, Space, Tag, Typography } from 'antd'
import { ArrowLeftOutlined, CheckCircleFilled, ClockCircleOutlined, CloseCircleFilled, SoundOutlined } from '@ant-design/icons'
import { LETTERS } from '../lib/data'
import { speak, stop, playFile } from '../lib/tts'

const { Title, Text, Paragraph } = Typography

export const ORANGE = '#fa8c16'

export function Loading({ error }) {
  if (error) return <Alert type="error" showIcon message="Không tải được dữ liệu" description={String(error.message || error)} />
  return <Card><Skeleton active paragraph={{ rows: 6 }} /></Card>
}

export function PageHeader({ title, subtitle, back, children }) {
  return (
    <div className="page-header">
      {back && <Link to={back}><Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingLeft: 0 }}>Quay lại</Button></Link>}
      <Flex justify="space-between" align="flex-end" wrap gap={12}>
        <div>
          <Title level={2} style={{ margin: 0 }}>{title}</Title>
          {subtitle && <Text type="secondary">{subtitle}</Text>}
        </div>
        {children && <Space wrap>{children}</Space>}
      </Flex>
    </div>
  )
}

export function Progress({ value, max = 100, label, size = 'default' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0
  return <AntProgress percent={pct} size={size} strokeColor={{ from: '#ffc069', to: ORANGE }} format={label ? () => label : undefined} />
}

export function LevelBadge({ level }) {
  if (!level) return null
  const [t, c] = { 1: ['Cơ bản', 'green'], 2: ['Trung cấp', 'orange'], 3: ['Nâng cao', 'red'] }[level] || []
  return <Tag color={c} bordered={false}>{t}</Tag>
}

/** Nút nghe: ưu tiên file mp3 (giọng neural) nếu có, không thì dùng TTS trình duyệt. */
export function SpeakButton({ text, audio, accent = 'US', gender = 'W', small, label }) {
  return (
    <Button
      size={small ? 'small' : 'middle'}
      type="text"
      className="speak-btn"
      icon={<SoundOutlined />}
      onClick={(e) => { e.stopPropagation(); stop(); audio ? playFile(audio) : speak(text, { accent, gender }) }}
    >{label}</Button>
  )
}

/**
 * Câu hỏi trắc nghiệm.
 * reveal: undefined = luyện tập (chọn là hiện đáp án); false = chế độ thi (đổi được); true = hiện đáp án.
 */
export function MCQ({ q, options, answer, explain, chosen, onChoose, hideText, numberLabel, showLetters = true, reveal }) {
  const picked = chosen !== undefined && chosen !== null
  const done = reveal === undefined ? picked : reveal
  return (
    <div className="mcq">
      {q && <div className="mcq-q">{numberLabel && <b>{numberLabel}. </b>}{q}</div>}
      <div className="mcq-options">
        {options.map((o, i) => {
          let cls = 'opt'
          if (!done && i === chosen) cls += ' selected'
          if (done) cls += i === answer ? ' correct' : i === chosen ? ' wrong' : ' dim'
          return (
            <button key={i} type="button" className={cls} disabled={done} onClick={() => onChoose?.(i, i === answer)}>
              {showLetters && <span className="letter">{LETTERS[i]}</span>}
              <span className="opt-text">{hideText && !done ? <Text type="secondary" italic>({LETTERS[i]}) — nghe và chọn</Text> : o}</span>
              {done && i === answer && <CheckCircleFilled className="opt-icon ok" />}
              {done && i === chosen && i !== answer && <CloseCircleFilled className="opt-icon bad" />}
            </button>
          )
        })}
      </div>
      {done && explain && (
        <Alert
          className="explain"
          type={chosen === answer ? 'success' : picked ? 'error' : 'warning'}
          showIcon
          message={chosen === answer ? 'Chính xác!' : !picked ? `Chưa trả lời — đáp án đúng: ${LETTERS[answer]}` : `Đáp án đúng: ${LETTERS[answer]}`}
          description={explain}
        />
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
  return (
    <Tag className="timer" color={warn ? 'red' : 'orange'} icon={<ClockCircleOutlined />}>
      {label && <span>{label} </span>}<b>{mm}:{ss}</b>
    </Tag>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return <Segmented className="seg-tabs" value={value} onChange={onChange} options={tabs.map((t) => ({ value: t.value, label: t.label }))} />
}

export function Collapse({ title, children, open = false }) {
  return <AntCollapse className="collapse" size="small" defaultActiveKey={open ? ['1'] : []} items={[{ key: '1', label: title, children }]} />
}

export function Empty({ children }) {
  return <Card><AntEmpty description={children} /></Card>
}

export function ScoreSummary({ correct, total, onRetry, extra }) {
  const pct = total ? Math.round((correct / total) * 100) : 0
  const msg = pct >= 90 ? 'Xuất sắc! Mức 900+ 🎉' : pct >= 75 ? 'Tốt lắm, tiếp tục giữ phong độ 💪' : pct >= 50 ? 'Khá — xem lại giải thích các câu sai nhé.' : 'Cần ôn thêm — đọc lại lý thuyết rồi làm lại.'
  return (
    <Card>
      <Result
        status={pct >= 75 ? 'success' : pct >= 50 ? 'info' : 'warning'}
        title={`${correct}/${total} câu đúng (${pct}%)`}
        subTitle={msg}
        extra={[extra, onRetry && <Button key="retry" type="primary" onClick={onRetry}>Làm lượt mới</Button>]}
      />
    </Card>
  )
}

export { Title, Text, Paragraph }

/** Ghi công tác giả ảnh (ảnh có giấy phép CC) — đọc từ data/photos.json. */
export function SceneImage({ src, alt }) {
  const [credit, setCredit] = useState(null)
  useEffect(() => {
    if (!src || !src.includes('/photos/')) return
    import('../lib/data').then(({ loadJSON }) => loadJSON('photos.json').then((j) => {
      const p = j.photos?.find((x) => x.file === src)
      if (p) setCredit(p)
    }).catch(() => {}))
  }, [src])
  if (!src) return null
  return (
    <>
      <img className="scene" src={import.meta.env.BASE_URL + src} alt={alt || ''} />
      {credit && <div className="photo-credit">Ảnh: <a href={credit.source_url} target="_blank" rel="noreferrer">{credit.creator || 'không rõ tác giả'}</a> · <a href={credit.license_url} target="_blank" rel="noreferrer">{credit.license}</a></div>}
    </>
  )
}
