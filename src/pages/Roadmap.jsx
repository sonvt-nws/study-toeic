import React from 'react'
import { Link } from 'react-router-dom'
import { Alert, Card, Col, Collapse, Divider, Row, Space, Steps, Tag, Typography } from 'antd'
import { CheckCircleFilled, LockOutlined } from '@ant-design/icons'
import { useData, useManifest } from '../lib/data'
import { useStore } from '../lib/store'
import { roadmapProgress } from '../lib/roadmap'
import { Loading, PageHeader, Progress } from '../components/ui'
import { DayTasks, PaceTag } from './Dashboard'

const { Text, Title } = Typography

export default function Roadmap() {
  const { data: roadmap, error } = useData('roadmap.json')
  const { data: manifest } = useManifest()
  const s = useStore()
  if (!roadmap) return <Loading error={error} />
  const p = roadmapProgress(roadmap, s.tasks, s.settings.startDate)
  const curDay = p.cur?.d.day
  const curWeek = p.cur?.w.week || roadmap.weeks.length
  const phases = Object.entries(roadmap.phases)
  const curPhase = roadmap.weeks[curWeek - 1].phase

  return (
    <div>
      <PageHeader title="🗺️ Lộ trình 8 tháng" subtitle={roadmap.title_vi} />
      <Alert type="info" showIcon message={roadmap.intro_vi} className="mb" />
      <Card className="mb">
        <Row gutter={[24, 12]} align="middle" className="mb">
          <Col xs={24} md={12}><Progress value={p.doneCount} max={p.total} label={`${p.doneCount}/${p.total} buổi`} /></Col>
          <Col xs={24} md={12}><Space wrap><PaceTag p={p} />{curDay && <Text type="secondary">Đang học: <b>buổi {curDay}</b> (tuần {curWeek})</Text>}</Space></Col>
        </Row>
        <Steps current={curPhase - 1} responsive items={phases.map(([, ph]) => ({ title: ph.name.split('·')[1]?.trim() || ph.name, description: <Text type="secondary" style={{ fontSize: 12 }}>{ph.goal}</Text> }))} />
      </Card>
      {phases.map(([pk, ph]) => (
        <div key={pk}>
          <Divider orientation="left"><Title level={4} style={{ margin: 0 }}>{ph.name}</Title></Divider>
          <Collapse
            defaultActiveKey={[String(curWeek)]}
            items={roadmap.weeks.filter((w) => String(w.phase) === pk).map((w) => {
              const locked = p.isLocked(w.week)
              const done = w.days.filter((d) => p.isDone(d.day)).length
              return {
                key: String(w.week),
                label: (
                  <Row align="middle" gutter={12} style={{ width: '100%' }}>
                    <Col flex="auto"><Space wrap>{locked && <LockOutlined />}<b>Tuần {w.week}</b><span>{w.title_vi}</span>{w.week === curWeek && p.cur && <Tag color="orange">Đang học</Tag>}</Space></Col>
                    <Col style={{ width: 200 }}><Progress size="small" value={done} max={w.days.length} label={`${done}/${w.days.length} buổi`} /></Col>
                  </Row>
                ),
                children: (
                  <Row gutter={[12, 12]}>
                    {locked && <Col span={24}><Alert type="warning" showIcon icon={<LockOutlined />} message={<>Tuần này đang khoá. Hãy đạt <Link to={`/test/week/${p.openWeek}`}>bài kiểm tra tuần {p.openWeek}</Link> trước.</>} /></Col>}
                    {w.days.map((d) => {
                      const isCur = d.day === curDay
                      const ok = p.isDone(d.day)
                      return (
                        <Col key={d.day} xs={24} md={12} xl={8} xxl={6}>
                          <Card size="small" style={isCur ? { borderColor: '#fa8c16' } : undefined}
                            title={<Space>{ok && <CheckCircleFilled style={{ color: '#52c41a' }} />}Buổi {d.day}{isCur && <Tag color="orange">Tiếp theo</Tag>}</Space>}
                            extra={<Text type="secondary">{d.title_vi} · ~{d.minutes}′</Text>}>
                            <DayTasks day={d} manifest={manifest} compact locked={locked} />
                          </Card>
                        </Col>
                      )
                    })}
                  </Row>
                ),
              }
            })}
          />
        </div>
      ))}
    </div>
  )
}
