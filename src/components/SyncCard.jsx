import React, { useEffect, useState } from 'react'
import { Alert, Button, Card, Input, Space, Tag, Typography } from 'antd'
import { CloudSyncOutlined, DisconnectOutlined, CloudServerOutlined } from '@ant-design/icons'
import { connect, connected, disconnect, getCfg, onCfg, syncNow } from '../lib/sync'

const { Text, Paragraph } = Typography
const GUIDE_URL = 'https://github.com/sonvt-nws/study-toeic/blob/main/sync-api/README.md'

export default function SyncCard() {
  const [cfg, setCfg] = useState(getCfg())
  const [url, setUrl] = useState('')
  const [secret, setSecret] = useState('')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => onCfg(setCfg), [])

  const doConnect = async () => {
    setLoading(true); setErr(null)
    try { await connect(url, secret); setSecret('') } catch (e) { setErr(e.message) } finally { setLoading(false) }
  }

  return (
    <Card title={<><CloudSyncOutlined /> Đồng bộ tiến độ nhiều thiết bị (Vercel)</>}>
      {connected(cfg) ? (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space wrap>
            <Tag color="green" icon={<CloudServerOutlined />}>Đã kết nối: {cfg.host}</Tag>
            {cfg.status === 'syncing' && <Tag color="processing">Đang đồng bộ…</Tag>}
            {cfg.last && <Text type="secondary">Lần cuối: {new Date(cfg.last).toLocaleString('vi-VN')}</Text>}
          </Space>
          {cfg.error && <Alert type="error" showIcon message={cfg.error} />}
          <Text type="secondary">Tiến độ tự tải về khi mở trang, tự lưu lên 5 phút/lần khi bạn đang học và ngay khi đóng/chuyển tab (bấm “Đồng bộ ngay” nếu muốn lưu tức thì). Trên thiết bị khác, nhập cùng địa chỉ + khoá là có lại toàn bộ tiến độ.</Text>
          <Space wrap>
            <Button type="primary" icon={<CloudSyncOutlined />} loading={cfg.status === 'syncing'} onClick={syncNow}>Đồng bộ ngay</Button>
            <Button icon={<DisconnectOutlined />} onClick={disconnect}>Ngắt kết nối trên máy này</Button>
          </Space>
        </Space>
      ) : (
        <>
          <Paragraph type="secondary">Mặc định tiến độ chỉ lưu trong trình duyệt này (Chrome Sync không đồng bộ dữ liệu trang web). Kết nối API riêng của bạn trên Vercel để học chung tiến độ trên máy tính, điện thoại… Cài một lần theo <a href={GUIDE_URL} target="_blank" rel="noreferrer">hướng dẫn</a>.</Paragraph>
          <Space direction="vertical" style={{ width: '100%', maxWidth: 560 }}>
            <Input addonBefore="Địa chỉ API" placeholder="https://toeic-sync-xxxx.vercel.app" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Space.Compact style={{ width: '100%' }}>
              <Input.Password addonBefore="Khoá" placeholder="SYNC_SECRET" value={secret} onChange={(e) => setSecret(e.target.value)} onPressEnter={doConnect} />
              <Button type="primary" loading={loading} disabled={!url.trim() || !secret.trim()} onClick={doConnect}>Kết nối</Button>
            </Space.Compact>
          </Space>
          {err && <Alert style={{ marginTop: 10 }} type="error" showIcon message={err} />}
        </>
      )}
      <Paragraph type="secondary" style={{ marginTop: 10, fontSize: 12, marginBottom: 0 }}>Chỉ đồng bộ tiến độ học. Dữ liệu trên Vercel được lưu private và mã hoá. Khoá chỉ lưu trong trình duyệt này — không nên kết nối trên máy dùng chung.</Paragraph>
    </Card>
  )
}
