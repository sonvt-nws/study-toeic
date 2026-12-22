import React from 'react'
import { Card, Col, Row, Tabs, Tag, Typography } from "antd"
import { useData } from '../lib/data'
import Markdown from '../components/Markdown'
import { Loading, PageHeader } from '../components/ui'

const { Paragraph, Title } = Typography
const SKILL = { listening: '🎧 Listening', reading: '📖 Reading', speaking: '🎤 Speaking', writing: '📝 Writing' }

export default function Strategies() {
  const { data, error } = useData('strategies.json')
  if (!data) return <Loading error={error} />
  const o = data.overview || {}
  return (
    <div>
      <PageHeader title="💡 Cấu trúc đề & chiến thuật" subtitle="TOEIC 4 kỹ năng = 2 bài thi: Listening & Reading (990 điểm) và Speaking & Writing (mỗi kỹ năng 200 điểm)." />
      <Row gutter={[16, 16]} className="mb">
        <Col xs={24} md={12}><Card title="Listening & Reading" style={{ height: '100%' }}><Markdown text={o.lr_vi} /></Card></Col>
        <Col xs={24} md={12}><Card title="Speaking & Writing" style={{ height: '100%' }}><Markdown text={o.sw_vi} /></Card></Col>
      </Row>
      {o.score_targets_vi && <Card className="mb" title="🎯 Mục tiêu điểm"><ul>{o.score_targets_vi.map((t, i) => <li key={i}><b>{t.target}</b>: {t.detail}</li>)}</ul></Card>}
      <Card>
        <Tabs items={Object.keys(SKILL).map((k) => ({
          key: k,
          label: SKILL[k],
          children: data.parts.filter((p) => p.skill === k).map((p) => (
            <div key={p.key} style={{ marginBottom: 24 }}>
              <Title level={4}><Tag color="orange">{p.key}</Tag>{p.title_vi}</Title>
              <Paragraph type="secondary">{p.format_vi}</Paragraph>
              <b>✅ Mẹo</b>
              <ul>{p.tips_vi.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul>
              {p.traps_vi?.length > 0 && <><b>⚠️ Bẫy</b><ul>{p.traps_vi.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul></>}
            </div>
          )),
        }))} />
      </Card>
    </div>
  )
}
