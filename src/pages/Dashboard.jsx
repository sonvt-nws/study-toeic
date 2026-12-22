import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Checkbox, Col, List, Popconfirm, Row, Space, Statistic, Tag, Typography } from 'antd'
import { AudioOutlined, CheckOutlined, ClockCircleOutlined, CustomerServiceOutlined, FireOutlined, FormOutlined, ReadOutlined, RightOutlined } from '@ant-design/icons'
import { useData, useManifest } from '../lib/data'
import { isDue, streak, toggleTask, update, useStore } from '../lib/store'
import { isExam, taskKey, taskLabel, taskLink, TYPE_META } from '../lib/tasks'
import { roadmapProgress } from '../lib/roadmap'
import { Loading, Progress } from '../components/ui'

const { Title, Text, Paragraph } = Typography
const TYPE_COLOR = { vocab: 'gold', grammar: 'purple', listening: 'blue', reading: 'cyan', speaking: 'magenta', writing: 'geekblue', review: 'green', test: 'volcano' }

const fmt = (d) => d.split('-').reverse().join('/')

export function markDayDone(day) {
  update((s) => { day.tasks.forEach((t, i) => { if (isExam(t)) return; const k = taskKey(day.day, i); if (!s.tasks[k]) s.tasks[k] = Date.now() }) })
}

export function PaceTag({ p }) {
  if (!p.started || !p.cur) return null
  if (p.ahead > 0) return <Tag color="green">Nhanh hơn kế hoạch {p.ahead} buổi</Tag>
  if (p.ahead < 0) return <Tag color="orange">Chậm {-p.ahead} buổi so với kế hoạch</Tag>
  return <Tag color="blue">Đúng kế hoạch</Tag>
}

export function DayTasks({ day, manifest, compact, locked }) {
  const tasks = useStore((s) => s.tasks)
  return (
    <List
      className="task-list"
      size={compact ? 'small' : 'default'}
      dataSource={day.tasks.map((t, i) => ({ t, key: taskKey(day.day, i, t) }))}
      renderItem={({ t, key }) => {
        const done = !!tasks[key]
        const meta = TYPE_META[t.type] || {}
        const body = <><Tag color={TYPE_COLOR[t.type]} bordered={false}>{meta.icon} {meta.label}</Tag><span className="task-label">{taskLabel(t, manifest)}</span></>
        return (
          <List.Item className={done ? 'task-done' : ''}>
            <Space align="center" style={{ width: '100%' }}>
              <Checkbox checked={done} disabled={locked || isExam(t)} title={isExam(t) ? 'Tự đánh dấu khi bạn thi đạt' : undefined} onChange={() => toggleTask(key)} />
              {locked ? <span className="task-link">{body}</span> : <Link to={taskLink(t, key)} className="task-link">{body}</Link>}
            </Space>
          </List.Item>
        )
      }}
    />
  )
}

export default function Dashboard() {
  const { data: roadmap, error } = useData('roadmap.json')
  const { data: manifest } = useManifest()
  const s = useStore()

  const stats = useMemo(() => {
    const ans = Object.values(s.answers)
    const c = ans.reduce((a, x) => a + x.c, 0)
    const w = ans.reduce((a, x) => a + x.w, 0)
    const cards = Object.values(s.srs)
    return { answered: c + w, acc: c + w ? Math.round((c / (c + w)) * 100) : 0, due: cards.filter(isDue).length, learned: cards.length }
  }, [s.answers, s.srs])

  if (!roadmap) return <Loading error={error} />
  const p = roadmapProgress(roadmap, s.tasks, s.settings.startDate)
  const cur = p.cur
  const examNow = cur?.d.tasks.some(isExam)
  const lastExam = examNow && [...s.tests].reverse().find((t) => t.type === 'week' && t.week === cur.w.week)
  const lastTest = [...s.tests].reverse().find((t) => t.scores?.total != null)

  return (
    <div className="stack">
      <Card className="hero">
        <Row gutter={[24, 16]} align="middle">
          <Col xs={24} md={13}>
            <Title level={2}>Chào bạn 👋</Title>
            <Paragraph type="secondary" style={{ marginBottom: 8 }}>
              {!cur ? <>Bạn đã học xong cả <b>{p.total} buổi</b> của lộ trình 🎉 — tiếp tục luyện đề ở trang Thi thử nhé!</> : <>Buổi tiếp theo: <b>buổi {cur.d.day}/{p.total}</b> · Tuần {cur.w.week} · {cur.w.phase_vi}</>}
            </Paragraph>
            <Progress value={p.doneCount} max={p.total} label={`${p.doneCount}/${p.total} buổi`} />
            <Space wrap size={[8, 4]}>
              <PaceTag p={p} />
              {cur && p.eta && <Text type="secondary">Mỗi ngày 1 buổi → xong vào <b>{fmt(p.eta)}</b> (kế hoạch: {fmt(p.planEnd)})</Text>}
            </Space>
          </Col>
          <Col xs={24} md={11}>
            <Row gutter={[12, 12]}>
              <Col span={12}><Card size="small"><Statistic title="Chuỗi ngày học" value={streak(s.activity)} prefix={<FireOutlined style={{ color: '#fa541c' }} />} /></Card></Col>
              <Col span={12}><Card size="small"><Statistic title="Từ đã học" value={stats.learned} suffix={`/ ${manifest?.vocab?.reduce((a, v) => a + (v.count || 0), 0) || 1200}`} /></Card></Col>
              <Col span={12}><Card size="small"><Statistic title={`Độ chính xác (${stats.answered} câu)`} value={stats.acc} suffix="%" /></Card></Col>
              <Col span={12}><Card size="small"><Statistic title="Thi thử gần nhất" value={lastTest ? lastTest.scores.total : '—'} suffix={lastTest ? '/ 990' : ''} /></Card></Col>
            </Row>
          </Col>
        </Row>
      </Card>

      {stats.due > 0 && (
        <Alert type="warning" showIcon message={<>Có <b>{stats.due}</b> flashcard đến hạn ôn hôm nay</>} action={<Link to="/vocab/review"><Button size="small" type="primary">Ôn ngay</Button></Link>} />
      )}

      {cur && (
        <Card title={<>📅 Buổi {cur.d.day}{p.doneToday > 0 && ' (học vượt)'} — {cur.d.title_vi}</>}
          extra={<Space><Tag icon={<ClockCircleOutlined />} bordered={false}>~{cur.d.minutes} phút</Tag><Link to="/roadmap">Cả lộ trình <RightOutlined /></Link></Space>}>
          {p.doneToday > 0 && (
            <Alert className="mb" type="success" showIcon message={<>Hôm nay bạn đã xong <b>{p.doneToday} buổi</b> 🎉 Còn sức thì học vượt buổi dưới đây, mệt thì nghỉ — lần sau mở lại sẽ học tiếp đúng chỗ này.</>} />
          )}
          <Text type="secondary">Tuần {cur.w.week}: {cur.w.title_vi}</Text>
          {examNow && (
            <Alert className="mb mt" type={lastExam ? 'warning' : 'info'} showIcon
              message={lastExam ? <>Lần thi gần nhất được <b>{lastExam.pct}%</b>, cần <b>{cur.w.exam.pass}%</b> để mở tuần {cur.w.week + 1}.</> : <>Hết tuần {cur.w.week} rồi: đạt <b>{cur.w.exam.pass}%</b> bài kiểm tra để {cur.w.week < roadmap.weeks.length ? `mở tuần ${cur.w.week + 1}` : 'hoàn thành lộ trình'}.</>}
              description={lastExam ? 'Xem lại câu sai, luyện thêm phần yếu rồi thi lại — mỗi lần là một đề khác.' : undefined}
              action={<Space direction="vertical"><Link to={`/test/week/${cur.w.week}`}><Button type="primary" size="small">{lastExam ? 'Thi lại' : 'Vào thi'}</Button></Link>{lastExam?.wrong && <Link to="/test/review/week"><Button size="small">Chữa đề</Button></Link>}</Space>} />
          )}
          <DayTasks day={cur.d} manifest={manifest} />
          {cur.d.tasks.some((t, i) => !isExam(t) && !s.tasks[taskKey(cur.d.day, i)]) && <div style={{ textAlign: 'right' }}>
            <Popconfirm title="Đánh dấu cả buổi này là xong?" description="Dùng khi bạn đã tự học phần này ở chỗ khác hoặc muốn bỏ qua." okText="Đánh dấu xong" cancelText="Huỷ" onConfirm={() => markDayDone(cur.d)}>
              <Button size="small" type="text" icon={<CheckOutlined />}>Đánh dấu cả buổi xong</Button>
            </Popconfirm>
          </div>}
        </Card>
      )}

      <Row gutter={[16, 16]}>
        {[
          ['/listening', <CustomerServiceOutlined key="l" />, 'Listening', '4 part · 100 câu · 45 phút'],
          ['/reading', <ReadOutlined key="r" />, 'Reading', '3 part · 100 câu · 75 phút'],
          ['/speaking', <AudioOutlined key="s" />, 'Speaking', '11 câu · ~20 phút'],
          ['/writing', <FormOutlined key="w" />, 'Writing', '8 câu · ~60 phút'],
        ].map(([to, icon, t, d]) => (
          <Col key={to} xs={12} md={6}>
            <Link to={to}><Card hoverable className="skill-card"><span className="skill-icon">{icon}</span><b>{t}</b><Text type="secondary">{d}</Text></Card></Link>
          </Col>
        ))}
      </Row>

      <Card title="🧭 Phương pháp học">
        <ul>
          <li><b>Buổi ngắn, đều đặn</b>: mỗi buổi 30–60 phút. Tiến độ tính theo buổi — rảnh thì học vượt, bận thì nghỉ, không bị "trễ lịch".</li>
          <li><b>Từ vựng</b>: mỗi buổi ~10 từ mới bằng flashcard, hệ thống tự nhắc ôn theo lịch lặp lại ngắt quãng (1-2-4-8-16 ngày).</li>
          <li><b>Ngữ pháp trước, đề sau</b>: tuần 1–12 học hết 24 chủ điểm (mỗi tuần 2 bài) — nền để làm Part 5/6 nhanh và chính xác.</li>
          <li><b>Nghe chủ động</b>: nghe → trả lời → đọc transcript → nghe lại &amp; nhại theo (shadowing) từng câu, luân phiên 4 giọng Mỹ/Anh/Úc/Canada.</li>
          <li><b>Speaking/Writing theo template</b>: học khung câu trả lời, ghi âm, so với bài mẫu.</li>
          <li><b>Kiểm tra cuối tuần</b> theo format đề thật, đúng các part đang học: đạt mới mở tuần sau, chưa đạt thì chữa câu sai rồi thi lại đề khác; tuần 28–34 mỗi tuần 1 đề Listening + 1 đề Reading có bấm giờ, và các đề mẫu chính thức của ETS (trang Tài nguyên).</li>
        </ul>
      </Card>
    </div>
  )
}
