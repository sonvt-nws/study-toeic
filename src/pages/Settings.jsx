import React, { useEffect, useState } from 'react'
import { App as AntApp, Button, Card, DatePicker, Form, Select, Slider, Space, Switch, Typography, Upload } from 'antd'
import { DownloadOutlined, UploadOutlined, DeleteOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { exportProgress, importProgress, resetProgress, update, useStore } from '../lib/store'
import { englishVoices, speak, stop, ttsSupported } from '../lib/tts'
import { PageHeader } from '../components/ui'
import SyncCard from '../components/SyncCard'
import { overwriteRemote } from '../lib/sync'

const { Text } = Typography

export default function Settings() {
  const st = useStore((s) => s.settings)
  const { message, modal } = AntApp.useApp()
  const [voices, setVoices] = useState([])
  useEffect(() => { const load = () => setVoices(englishVoices()); load(); const t = setTimeout(load, 800); return () => clearTimeout(t) }, [])
  const set = (k, v) => update((s) => { s.settings[k] = v })
  const setVoice = (k, v) => update((s) => { s.settings.voices = { ...s.settings.voices, [k]: v } })
  return (
    <div className="stack">
      <PageHeader title="⚙️ Cài đặt" />
      <Card title="📅 Lộ trình & giao diện">
        <Form layout="vertical">
          <Form.Item label="Ngày bắt đầu lộ trình" extra="Chỉ dùng để so sánh nhanh/chậm với kế hoạch (~1 buổi mỗi ngày). Buổi học tiếp theo luôn là buổi đầu tiên bạn chưa làm xong, nên học vượt hay nghỉ đều không sao.">
            <DatePicker value={dayjs(st.startDate)} onChange={(d) => d && set('startDate', d.format('YYYY-MM-DD'))} format="DD/MM/YYYY" allowClear={false} />
          </Form.Item>
          <Form.Item label="Chế độ tối"><Switch checked={!!st.dark} onChange={(v) => set('dark', v)} /></Form.Item>
        </Form>
      </Card>
      <Card title="🔊 Giọng đọc dự phòng (Text-to-Speech)">
        <Text type="secondary">Phần lớn audio đã là file mp3 giọng neural. Cài đặt này dùng cho những chỗ chưa có file (ví dụ câu ví dụ ngữ pháp).</Text>
        {!ttsSupported() && <div><Text type="danger">Trình duyệt không hỗ trợ đọc. Hãy dùng Chrome, Edge hoặc Safari.</Text></div>}
        <Form layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item label={`Tốc độ đọc: ${st.rate}`} extra="Mới học: 0.8 · Đề thật ≈ 1.0 · Luyện tai nâng cao: 1.1–1.2">
            <Slider min={0.6} max={1.3} step={0.05} value={st.rate} onChange={(v) => set('rate', v)} />
          </Form.Item>
          <Form.Item label="Giọng ưu tiên">
            <Select value={st.accent} onChange={(v) => set('accent', v)} options={[
              { value: 'auto', label: 'Theo đề (Mỹ/Anh/Úc/Canada luân phiên — giống thi thật)' },
              { value: 'US', label: 'Luôn giọng Mỹ' }, { value: 'UK', label: 'Luôn giọng Anh' }, { value: 'AU', label: 'Luôn giọng Úc' },
            ]} />
          </Form.Item>
          {['US', 'UK', 'AU', 'CA'].map((a) => (
            <Form.Item key={a} label={`Voice cho giọng ${a}`}>
              <Space.Compact style={{ width: '100%' }}>
                <Select style={{ flex: 1 }} value={st.voices?.[a] || ''} onChange={(v) => setVoice(a, v)}
                  options={[{ value: '', label: 'Tự chọn' }, ...voices.map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))]} />
                <Button onClick={() => { stop(); speak('Welcome to the TOEIC listening practice. Please listen carefully.', { accent: a }) }}>▶ Thử</Button>
              </Space.Compact>
            </Form.Item>
          ))}
        </Form>
      </Card>
      <SyncCard />
      <Card title="💾 Sao lưu tiến độ">
        <Text type="secondary">Tiến độ luôn được tự lưu trong trình duyệt (localStorage). Xuất file để sao lưu thủ công hoặc chuyển máy khi không dùng đồng bộ.</Text>
        <div style={{ marginTop: 12 }}>
          <Space wrap>
            <Button type="primary" icon={<DownloadOutlined />} onClick={exportProgress}>Xuất file JSON</Button>
            <Upload accept="application/json" showUploadList={false} beforeUpload={async (f) => {
              try { importProgress(await f.text()); message.success('Đã nhập tiến độ.') } catch (err) { message.error(err.message) }
              return false
            }}><Button icon={<UploadOutlined />}>Nhập file JSON</Button></Upload>
            <Button danger icon={<DeleteOutlined />} onClick={() => modal.confirm({ title: 'Xóa toàn bộ tiến độ?', content: 'Không thể hoàn tác. Hãy xuất file sao lưu trước.', okType: 'danger', okText: 'Xóa', cancelText: 'Hủy', onOk: async () => { resetProgress(); await overwriteRemote().catch(() => {}); message.success('Đã xóa tiến độ.') } })}>Xóa tiến độ</Button>
          </Space>
        </div>
      </Card>
    </div>
  )
}
