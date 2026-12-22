import React, { useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Roadmap from './pages/Roadmap'
import { VocabList, VocabTopic, VocabReview } from './pages/Vocab'
import { GrammarList, GrammarLesson } from './pages/Grammar'
import { ListeningHome, ListeningPractice } from './pages/Listening'
import { ReadingHome, ReadingPractice } from './pages/Reading'
import { SpeakingHome, SpeakingPractice } from './pages/Speaking'
import { WritingHome, WritingPractice } from './pages/Writing'
import { TestHome, MockTest } from './pages/MockTest'
import Strategies from './pages/Strategies'
import Settings from './pages/Settings'
import { stop } from './lib/tts'

const NAV = [
  { to: '/', icon: '🏠', label: 'Hôm nay', end: true },
  { to: '/roadmap', icon: '🗺️', label: 'Lộ trình' },
  { to: '/vocab', icon: '📚', label: 'Từ vựng' },
  { to: '/grammar', icon: '✏️', label: 'Ngữ pháp' },
  { to: '/listening', icon: '🎧', label: 'Listening' },
  { to: '/reading', icon: '📖', label: 'Reading' },
  { to: '/speaking', icon: '🎤', label: 'Speaking' },
  { to: '/writing', icon: '📝', label: 'Writing' },
  { to: '/test', icon: '🏁', label: 'Thi thử' },
  { to: '/strategies', icon: '💡', label: 'Cấu trúc & mẹo' },
  { to: '/settings', icon: '⚙️', label: 'Cài đặt' },
]

class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (this.state.error) {
      return <div className="card error">⚠️ Có lỗi khi hiển thị trang: {String(this.state.error.message)} <button className="btn small" onClick={() => this.setState({ error: null })}>Thử lại</button></div>
    }
    return this.props.children
  }
}

function Shell() {
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { stop(); setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className="app">
      <header className="topbar">
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
        <span className="brand">🎯 TOEIC 900+</span>
      </header>
      <aside className={'sidebar' + (open ? ' open' : '')}>
        <div className="brand side-brand">🎯 TOEIC 900+<small>4 kỹ năng · tự học</small></div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
              <span className="nav-icon">{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}
      <main className="content">
        <ErrorBoundary key={loc.pathname + loc.search}>
        <Routes key={loc.pathname + loc.search}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/roadmap" element={<Roadmap />} />
          <Route path="/vocab" element={<VocabList />} />
          <Route path="/vocab/review" element={<VocabReview />} />
          <Route path="/vocab/:id" element={<VocabTopic />} />
          <Route path="/grammar" element={<GrammarList />} />
          <Route path="/grammar/:id" element={<GrammarLesson />} />
          <Route path="/listening" element={<ListeningHome />} />
          <Route path="/listening/:part" element={<ListeningPractice />} />
          <Route path="/reading" element={<ReadingHome />} />
          <Route path="/reading/:part" element={<ReadingPractice />} />
          <Route path="/speaking" element={<SpeakingHome />} />
          <Route path="/speaking/:task" element={<SpeakingPractice />} />
          <Route path="/writing" element={<WritingHome />} />
          <Route path="/writing/:task" element={<WritingPractice />} />
          <Route path="/test" element={<TestHome />} />
          <Route path="/test/:type" element={<MockTest />} />
          <Route path="/strategies" element={<Strategies />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<div className="card">Không tìm thấy trang.</div>} />
        </Routes>
        </ErrorBoundary>
        <footer className="footer muted">Nội dung tự biên soạn theo format TOEIC của ETS · Tiến độ lưu trên trình duyệt này (xuất file ở Cài đặt).</footer>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
