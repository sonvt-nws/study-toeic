import React from 'react'
import { Alert, Card, Col, Collapse, Divider, Row, Space, Steps, Tag, Typography } from 'antd'
import { useData, useManifest } from '../lib/data'
import { dayIndexFromStart, useStore } from '../lib/store'
import { taskKey } from '../lib/tasks'
import { Loading, PageHeader, Progress } from '../components/ui'
import { DayTasks } from './Dashboard'

const { Text, Title } = Typography

export default function Roadmap() {
  const { data: roadmap, error } = useData('roadmap.json')
  const { data: manifest } = useManifest()
  const s = useStore()
  const idx = dayIndexFromStart(s.settings.startDate)
  const curWeek = Math.min(12, Math.max(1, Math.floor(idx / 7) + 1))
  if (!roadmap) return <Loading error={error} />
  const phases = Object.entries(roadmap.phases)
  const curPhase = roadmap.weeks[curWeek - 1].phase

  return (
    <div>
      <PageHeader title="🗺️ Lộ trình 12 tuần" subtitle={roadmap.title_vi} />
      <Alert type="info" showIcon message={roadmap.intro_vi} className="mb" />
      <Card className="mb">
        <Steps current={curPhase - 1} responsive items={phases.map(([, p]) => ({ title: p.name.split('·')[1]?.trim() || p.name, description: <Text type="secondary" style={{ fontSize: 12 }}>{p.goal}</Text> }))} />
      </Card>
      {phases.map(([pk, p]) => (
        <div key={pk}>
          <Divider orientation="left"><Title level={4} style={{ margin: 0 }}>{p.name}</Title></Divider>
          <Collapse
            defaultActiveKey={[String(curWeek)]}
            items={roadmap.weeks.filter((w) => String(w.phase) === pk).map((w) => {
              const keys = w.days.flatMap((d) => d.tasks.map((_, i) => taskKey(w.week, ((d.day - 1) % 7) + 1, i)))
              const done = keys.filter((k) => s.tasks[k]).length
              return {
                key: String(w.week),
                label: (
                  <Row align="middle" gutter={12} style={{ width: '100%' }}>
                    <Col flex="auto"><Space wrap><b>Tuần {w.week}</b><span>{w.title_vi}</span>{w.week === curWeek && <Tag color="orange">Tuần này</Tag>}</Space></Col>
                    <Col style={{ width: 200 }}><Progress size="small" value={done} max={keys.length} label={`${done}/${keys.length}`} /></Col>
                  </Row>
                ),
                children: (
                  <Row gutter={[12, 12]}>
                    {w.days.map((d) => (
                      <Col key={d.day} xs={24} md={12} xl={8} xxl={6}>
                        <Card size="small" title={<Space>Ngày {d.day}{d.day === idx + 1 && <Tag color="orange">Hôm nay</Tag>}</Space>} extra={<Text type="secondary">{d.title_vi}</Text>}
                          style={d.day === idx + 1 ? { borderColor: '#fa8c16' } : undefined}>
                          <DayTasks week={w} day={d} manifest={manifest} compact />
                        </Card>
                      </Col>
                    ))}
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
