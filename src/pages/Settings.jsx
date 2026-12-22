import React, { useEffect, useState } from 'react'
import { exportProgress, importProgress, resetProgress, update, useStore } from '../lib/store'
import { englishVoices, speak, stop, ttsSupported } from '../lib/tts'
import { PageHeader } from '../components/ui'

export default function Settings() {
  const st = useStore((s) => s.settings)
  const [voices, setVoices] = useState([])
  const [msg, setMsg] = useState('')
  useEffect(() => {
    const load = () => setVoices(englishVoices())
    load()
    const t = setTimeout(load, 800)
    return () => clearTimeout(t)
  }, [])
  const set = (k, v) => update((s) => { s.settings[k] = v })
  const setVoice = (k, v) => update((s) => { s.settings.voices = { ...s.settings.voices, [k]: v } })
  return (
    <div>
      <PageHeader title="⚙️ Cài đặt" />
      <div className="card form">
        <h3>📅 Lộ trình</h3>
        <label>Ngày bắt đầu lộ trình
          <input type="date" value={st.startDate} onChange={(e) => set('startDate', e.target.value)} />
        </label>
        <small className="muted">Đổi ngày này nếu bạn học chậm hơn/nhanh hơn kế hoạch — trang "Hôm nay" sẽ hiện đúng ngày học.</small>
      </div>

      <div className="card form">
        <h3>🔊 Giọng đọc (Text-to-Speech)</h3>
        {!ttsSupported() && <p className="error-text">Trình duyệt không hỗ trợ đọc. Hãy dùng Chrome, Edge hoặc Safari.</p>}
        <label>Tốc độ đọc: <b>{st.rate}</b>
          <input type="range" min="0.6" max="1.3" step="0.05" value={st.rate} onChange={(e) => set('rate', Number(e.target.value))} />
        </label>
        <small className="muted">Mới học: 0.8 · Đề thật ≈ 1.0 · Luyện tai nâng cao: 1.1–1.2</small>
        <label>Giọng ưu tiên
          <select value={st.accent} onChange={(e) => set('accent', e.target.value)}>
            <option value="auto">Theo đề (Mỹ/Anh/Úc/Canada luân phiên — giống thi thật)</option>
            <option value="US">Luôn giọng Mỹ</option>
            <option value="UK">Luôn giọng Anh</option>
            <option value="AU">Luôn giọng Úc</option>
          </select>
        </label>
        {['US', 'UK', 'AU', 'CA'].map((a) => (
          <label key={a}>Voice cho giọng {a}
            <div className="row">
              <select value={st.voices?.[a] || ''} onChange={(e) => setVoice(a, e.target.value)}>
                <option value="">Tự chọn</option>
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
              <button className="btn ghost small" onClick={() => { stop(); speak('Welcome to the TOEIC listening practice. Please listen carefully.', { accent: a }) }}>▶ Thử</button>
            </div>
          </label>
        ))}
        <small className="muted">Mẹo: Edge có nhiều giọng "Natural" rất giống người thật. Trên Windows/macOS có thể cài thêm giọng tiếng Anh trong cài đặt hệ thống.</small>
      </div>

      <div className="card form">
        <h3>💾 Sao lưu tiến độ</h3>
        <p className="muted">Tiến độ lưu trong trình duyệt (localStorage). Xuất file để chuyển sang máy khác hoặc phòng mất dữ liệu.</p>
        <div className="btn-row">
          <button className="btn" onClick={exportProgress}>⬇ Xuất file JSON</button>
          <label className="btn ghost file-btn">⬆ Nhập file JSON
            <input type="file" accept="application/json" onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try { importProgress(await f.text()); setMsg('✅ Đã nhập tiến độ.') } catch (err) { setMsg('❌ ' + err.message) }
            }} />
          </label>
          <button className="btn red" onClick={() => { if (window.confirm('Xóa toàn bộ tiến độ? Không thể hoàn tác.')) { resetProgress(); setMsg('Đã xóa tiến độ.') } }}>Xóa tiến độ</button>
        </div>
        {msg && <p>{msg}</p>}
      </div>
    </div>
  )
}
