import React, { useEffect, useState } from 'react'
import { Alert, Button, Card, Input, Space, Steps, Tag, Typography } from 'antd'
import { CloudSyncOutlined, DisconnectOutlined, GithubOutlined } from '@ant-design/icons'
import { connect, disconnect, getCfg, onCfg, syncNow } from '../lib/sync'

const { Text, Paragraph } = Typography
const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=TOEIC%20900%2B%20sync'

export default function SyncCard() {
  const [cfg, setCfg] = useState(getCfg())
  const [token, setToken] = useState('')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => onCfg(setCfg), [])

  if (cfg.token) {
    return (
      <Card title={<><CloudSyncOutlined /> Đồng bộ nhiều thiết bị</>}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space wrap>
            <Tag color="green" icon={<GithubOutlined />}>Đã kết nối: {cfg.login}</Tag>
            {cfg.status === 'syncing' && <Tag color="processing">Đang đồng bộ…</Tag>}
            {cfg.last && <Text type="secondary">Lần cuối: {new Date(cfg.last).toLocaleString('vi-VN')}</Text>}
          </Space>
          {cfg.error && <Alert type="error" showIcon message={cfg.error} />}
          <Text type="secondary">Tiến độ tự lưu lên gist bí mật <a href={`https://gist.github.com/${cfg.gistId}`} target="_blank" rel="noreferrer">của bạn</a> sau mỗi thay đổi (≈10 giây) và tự tải về khi mở trang. Trên máy khác, chỉ cần dán cùng token là có lại toàn bộ tiến độ.</Text>
          <Space wrap>
            <Button type="primary" icon={<CloudSyncOutlined />} loading={cfg.status === 'syncing'} onClick={syncNow}>Đồng bộ ngay</Button>
            <Button icon={<DisconnectOutlined />} onClick={disconnect}>Ngắt kết nối trên máy này</Button>
          </Space>
        </Space>
      </Card>
    )
  }

  return (
    <Card title={<><CloudSyncOutlined /> Đồng bộ nhiều thiết bị (miễn phí, qua GitHub)</>}>
      <Paragraph type="secondary">Mặc định tiến độ chỉ lưu trong trình duyệt này. Kết nối GitHub để lưu vào một <b>gist bí mật</b> trong tài khoản của bạn: học trên máy tính, điện thoại… đều dùng chung tiến độ.</Paragraph>
      <Steps direction="vertical" size="small" current={-1} items={[
        { title: <>Mở <a href={TOKEN_URL} target="_blank" rel="noreferrer">trang tạo token GitHub</a> (đã chọn sẵn quyền <b>gist</b>)</>, description: 'Đặt Expiration tuỳ ý (ví dụ No expiration hoặc 1 năm) → bấm Generate token → copy chuỗi ghp_…' },
        { title: 'Dán token vào ô dưới và bấm Kết nối', description: 'Làm lại bước này trên mỗi thiết bị bằng cùng một token.' },
      ]} />
      <Space.Compact style={{ width: '100%', maxWidth: 560 }}>
        <Input.Password placeholder="ghp_xxxxxxxxxxxx" value={token} onChange={(e) => setToken(e.target.value)} />
        <Button type="primary" loading={loading} disabled={!token.trim()} onClick={async () => {
          setLoading(true); setErr(null)
          try { await connect(token); setToken('') } catch (e) { setErr(e.message) } finally { setLoading(false) }
        }}>Kết nối</Button>
      </Space.Compact>
      {err && <Alert style={{ marginTop: 10 }} type="error" showIcon message={err} />}
      <Paragraph type="secondary" style={{ marginTop: 10, fontSize: 12 }}>Token chỉ lưu trong trình duyệt của bạn và chỉ gửi tới api.github.com. Chỉ cấp quyền gist (không truy cập được code hay repo). Không nên kết nối trên máy dùng chung.</Paragraph>
    </Card>
  )
}
