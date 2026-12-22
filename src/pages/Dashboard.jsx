import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Checkbox, Col, List, Row, Space, Statistic, Tag, Typography } from 'antd'
import { AudioOutlined, CustomerServiceOutlined, FireOutlined, FormOutlined, ReadOutlined, RightOutlined } from '@ant-design/icons'
import { useData, useManifest } from '../lib/data'
import { dayIndexFromStart, isDue, streak, toggleTask, useStore } from '../lib/store'
import { taskKey, taskLabel, taskLink, TYPE_META } from '../lib/tasks'
import { Loading, Progress } from '../components/ui'

const { Title, Text, Paragraph } = Typography
const TYPE_COLOR = { vocab: 'gold', grammar: 'purple', listening: 'blue', reading: 'cyan', speaking: 'magenta', writing: 'geekblue', review: 'green', test: 'volcano' }

export function DayTasks({ week, day, manifest, compact }) {
  const tasks = useStore((s) => s.tasks)
  const dayOfWeek = ((day.day - 1) % 7) + 1
  return (
    <List
      className="task-list"
      size={compact ? 'small' : 'default'}
      dataSource={day.tasks.map((t, i) => ({ t, key: taskKey(week.week, dayOfWeek, i) }))}
      renderItem={({ t, key }) => {
        const done = !!tasks[key]
        const meta = TYPE_META[t.type] || {}
        return (
          <List.Item className={done ? 'task-done' : ''}>
            <Space align="center" style={{ width: '100%' }}>
              <Checkbox checked={done} onChange={() => toggleTask(key)} />
              <Link to={taskLink(t, key)} className="task-link">
                <Tag color={TYPE_COLOR[t.type]} bordered={false}>{meta.icon} {meta.label}</Tag>
                <span className="task-label">{taskLabel(t, manifest)}</span>
              </Link>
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
  const idx = dayIndexFromStart(s.settings.startDate)

  const stats = useMemo(() => {
    const ans = Object.values(s.answers)
    const c = ans.reduce((a, x) => a + x.c, 0)
    const w = ans.reduce((a, x) => a + x.w, 0)
    const cards = Object.values(s.srs)
    return { answered: c + w, acc: c + w ? Math.round((c / (c + w)) * 100) : 0, due: cards.filter(isDue).length, learned: cards.length }
  }, [s.answers, s.srs])

  if (!roadmap) return <Loading error={error} />
  const allDays = roadmap.weeks.flatMap((w) => w.days.map((d) => ({ w, d })))
  const totalTasks = allDays.reduce((a, x) => a + x.d.tasks.length, 0)
  const doneTasks = Object.keys(s.tasks).length
  const cur = allDays[Math.max(0, Math.min(idx, allDays.length - 1))]
  const firstOpen = allDays.find(({ w, d }) => d.tasks.some((_, i) => !s.tasks[taskKey(w.week, ((d.day - 1) % 7) + 1, i)]))
  const lastTest = [...s.tests].reverse().find((t) => t.type !== 'sw')

  return (
    <div className="stack">
      <Card className="hero">
        <Row gutter={[24, 16]} align="middle">
          <Col xs={24} md={13}>
            <Title level={2}>Chào bạn 👋</Title>
            <Paragraph type="secondary" style={{ marginBottom: 8 }}>
              {idx < 0 ? `Lộ trình bắt đầu từ ${s.settings.startDate}.` : idx >= allDays.length ? 'Bạn đã đi hết lộ trình 12 tuần — tiếp tục luyện đề nhé!' : <>Hôm nay là <b>ngày {idx + 1}/84</b> · Tuần {cur.w.week} · {cur.w.phase_vi}</>}
            </Paragraph>
            <Progress value={doneTasks} max={totalTasks} />
            <Text type="secondary">{doneTasks}/{totalTasks} nhiệm vụ hoàn thành</Text>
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

      <Card title={<>📅 Nhiệm vụ hôm nay — {cur.d.title_vi}</>} extra={<Link to="/roadmap">Cả lộ trình <RightOutlined /></Link>}>
        <Text type="secondary">{cur.w.title_vi}</Text>
        <DayTasks week={cur.w} day={cur.d} manifest={manifest} />
        {firstOpen && firstOpen.d.day < cur.d.day && (
          <Alert type="info" showIcon message={<>Bạn còn việc chưa xong từ <b>ngày {firstOpen.d.day}</b>. Có thể làm bù, hoặc đổi ngày bắt đầu trong Cài đặt cho khớp tiến độ thật.</>} />
        )}
      </Card>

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
          <li><b>Từ vựng mỗi ngày</b>: 30 từ mới bằng flashcard, hệ thống tự nhắc ôn theo lịch lặp lại ngắt quãng (1-2-4-8-16 ngày).</li>
          <li><b>Ngữ pháp trước, đề sau</b>: tuần 1–8 học hết 24 chủ điểm — nền để làm Part 5/6 nhanh và chính xác.</li>
          <li><b>Nghe chủ động</b>: nghe → trả lời → đọc transcript → nghe lại &amp; nhại theo (shadowing) từng câu, luân phiên 4 giọng Mỹ/Anh/Úc/Canada.</li>
          <li><b>Speaking/Writing theo template</b>: học khung câu trả lời, ghi âm, so với bài mẫu.</li>
          <li><b>Đo tiến bộ hằng tuần</b> bằng mini test; tuần 11–12 làm full test có bấm giờ và các đề mẫu chính thức của ETS (trang Tài nguyên).</li>
        </ul>
      </Card>
    </div>
  )
}
