import React, { useEffect, useState } from 'react'
import { Alert, Button, Card, Input, Space, Steps, Tag, Typography } from 'antd'
import { CloudSyncOutlined, DisconnectOutlined, GithubOutlined } from '@ant-design/icons'
import { connect, connected, disconnect, getCfg, onCfg, syncNow } from '../lib/sync'

const { Text, Paragraph } = Typography
// mở sẵn trang tạo token "classic" với đúng 1 quyền gist, không hết hạn
const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=TOEIC%20900%2B%20sync&default_expires_at=none'

export default function SyncCard() {
  const [cfg, setCfg] = useState(getCfg())
  const [token, setToken] = useState('')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => onCfg(setCfg), [])

  const doConnect = async () => {
    setLoading(true); setErr(null)
    try { await connect(token); setToken('') } catch (e) { setErr(e.message) } finally { setLoading(false) }
  }

  return (
    <Card title={<><CloudSyncOutlined /> Đồng bộ tiến độ nhiều thiết bị</>}>
      {connected(cfg) ? (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space wrap>
            <Tag color="green" icon={<GithubOutlined />}>Đã kết nối: {cfg.login}</Tag>
            {cfg.status === 'syncing' && <Tag color="processing">Đang đồng bộ…</Tag>}
            {cfg.last && <Text type="secondary">Lần cuối: {new Date(cfg.last).toLocaleString('vi-VN')}</Text>}
          </Space>
          {cfg.error && <Alert type="error" showIcon message={cfg.error} />}
          <Text type="secondary">
            Tiến độ tự tải về khi mở trang và tự lưu vào <a href={`https://gist.github.com/${cfg.gistId}`} target="_blank" rel="noreferrer">gist bí mật của bạn</a> sau khi học (~20 giây) và khi đóng/chuyển tab.
            Trên máy khác: dán cùng token là có lại toàn bộ tiến độ.
          </Text>
          <Space wrap>
            <Button type="primary" icon={<CloudSyncOutlined />} loading={cfg.status === 'syncing'} onClick={syncNow}>Đồng bộ ngay</Button>
            <Button icon={<DisconnectOutlined />} onClick={disconnect}>Ngắt kết nối trên máy này</Button>
          </Space>
        </Space>
      ) : (
        <>
          <Paragraph type="secondary">Mặc định tiến độ chỉ lưu trong trình duyệt này (Chrome Sync không đồng bộ dữ liệu trang web). Kết nối GitHub một lần để học chung tiến độ trên máy tính, điện thoại… — miễn phí, không cần cài gì.</Paragraph>
          <Steps direction="vertical" size="small" current={-1} items={[
            { title: <>Mở <a href={TOKEN_URL} target="_blank" rel="noreferrer"><b>trang tạo token GitHub</b></a> (đã chọn sẵn quyền <b>gist</b>)</>, description: 'Kéo xuống cuối → bấm Generate token → copy chuỗi bắt đầu bằng ghp_ (lưu lại vào ghi chú/trình quản lý mật khẩu để dùng cho máy khác).' },
            { title: 'Dán token vào ô dưới → Kết nối', description: 'Làm lại bước này trên mỗi thiết bị, dùng cùng một token.' },
          ]} />
          <Space.Compact style={{ width: '100%', maxWidth: 560 }}>
            <Input.Password placeholder="ghp_xxxxxxxxxxxxxxxx" value={token} onChange={(e) => setToken(e.target.value)} onPressEnter={doConnect} />
            <Button type="primary" loading={loading} disabled={!token.trim()} onClick={doConnect}>Kết nối</Button>
          </Space.Compact>
          {err && <Alert style={{ marginTop: 10 }} type="error" showIcon message={err} />}
        </>
      )}
      <Paragraph type="secondary" style={{ marginTop: 10, fontSize: 12, marginBottom: 0 }}>Chỉ lưu tiến độ học. Token chỉ có quyền gist (không đụng được code/repo), chỉ lưu trong trình duyệt này và chỉ gửi tới GitHub. Không nên kết nối trên máy dùng chung.</Paragraph>
    </Card>
  )
}
