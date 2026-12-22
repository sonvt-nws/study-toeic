import React, { useEffect, useState } from 'react'
import { Alert, Card, Col, List, Row, Space, Tag, Typography } from 'antd'
import { LinkOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { loadJSON } from '../lib/data'
import { Loading, PageHeader } from '../components/ui'

const { Text, Paragraph } = Typography
const SKILL = { L: ['Listening', 'blue'], R: ['Reading', 'cyan'], S: ['Speaking', 'magenta'], W: ['Writing', 'geekblue'] }

export default function Resources() {
  const [res, setRes] = useState(null)
  const [photos, setPhotos] = useState([])
  const [err, setErr] = useState(null)
  useEffect(() => {
    loadJSON('resources.json').then(setRes).catch(setErr)
    loadJSON('photos.json').then((j) => setPhotos(j.photos || [])).catch(() => {})
  }, [])
  if (!res && !err) return <Loading />
  return (
    <div className="stack">
      <PageHeader title="🔗 Tài nguyên" subtitle="Đề mẫu chính thức & trang luyện miễn phí — mở trực tiếp trên trang gốc (giọng người đọc thật của ETS)." />
      <Alert type="info" showIcon message="Vì sao không copy đề gốc vào đây?"
        description="Đề và audio của ETS / sách luyện thi có bản quyền; trang này public trên GitHub nên chỉ chứa nội dung tự biên soạn hoặc có giấy phép mở. Các đề chính thức được dẫn link để bạn làm ngay trên trang của họ — nên làm ở tuần 10–12 như một bài thi thật." />
      {res?.groups?.map((g) => (
        <Card key={g.title_vi} title={g.title_vi}>
          <List dataSource={g.items} renderItem={(it) => (
            <List.Item>
              <List.Item.Meta
                avatar={<LinkOutlined style={{ fontSize: 18, color: '#fa8c16' }} />}
                title={<Space wrap><a href={it.url} target="_blank" rel="noreferrer">{it.name}</a>{it.official && <Tag color="orange" icon={<SafetyCertificateOutlined />}>Chính thức</Tag>}<Tag bordered={false}>{it.lang === 'vi' ? '🇻🇳' : '🌐'}</Tag>{(it.skills || []).map((s) => <Tag key={s} color={SKILL[s]?.[1]} bordered={false}>{SKILL[s]?.[0] || s}</Tag>)}</Space>}
                description={it.desc_vi}
              />
            </List.Item>
          )} />
        </Card>
      ))}
      {res?.open_licensed?.length > 0 && (
        <Card title="🆓 Tài liệu giấy phép mở (được phép dùng lại)">
          <List dataSource={res.open_licensed} renderItem={(it) => (
            <List.Item><List.Item.Meta title={<Space wrap><a href={it.url} target="_blank" rel="noreferrer">{it.name}</a><Tag color="green">{it.license}</Tag>{it.accent && <Tag>{it.accent}</Tag>}</Space>} description={<>{it.usable_for}<br /><Text type="secondary" italic>“{it.license_quote}”</Text></>} /></List.Item>
          )} />
        </Card>
      )}
      {photos.length > 0 && (
        <Card title={`📷 Ghi công ảnh (${photos.length} ảnh, giấy phép Creative Commons / Public Domain)`}>
          <Row gutter={[12, 12]}>
            {photos.map((p) => (
              <Col key={p.file} xs={12} md={6}>
                <img src={import.meta.env.BASE_URL + p.file} alt="" style={{ width: '100%', borderRadius: 8, aspectRatio: '4/3', objectFit: 'cover' }} />
                <Paragraph style={{ fontSize: 11, margin: 0 }} type="secondary"><a href={p.source_url} target="_blank" rel="noreferrer">{p.creator || 'Không rõ'}</a> · <a href={p.license_url} target="_blank" rel="noreferrer">{p.license}</a></Paragraph>
              </Col>
            ))}
          </Row>
        </Card>
      )}
      <Card title="🎙️ Âm thanh">
        <Paragraph>Audio trong trang được tạo bằng giọng neural (Microsoft Azure Neural voices) theo đúng accent của đề TOEIC: Mỹ, Anh, Úc, Canada. Mỗi người nói trong hội thoại dùng một giọng riêng. Nội dung câu hỏi tự biên soạn theo format ETS.</Paragraph>
      </Card>
    </div>
  )
}
