import { startAutoSync } from './lib/sync'
import React, { Suspense, lazy, useEffect, useState } from 'react'
import { HashRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { App as AntApp, Button, ConfigProvider, Drawer, Grid, Layout, Menu, Result, Switch, theme as antTheme } from 'antd'
import viVN from 'antd/locale/vi_VN'
import {
  BookOutlined, CustomerServiceOutlined, EditOutlined, FormOutlined, HomeOutlined,
  LinkOutlined, MenuOutlined, AudioOutlined, BulbOutlined, NodeIndexOutlined, ReadOutlined, SettingOutlined, TrophyOutlined,
} from '@ant-design/icons'
import { stop } from './lib/tts'
import { updateSilent, useStore } from './lib/store'
import { Loading, ORANGE } from './components/ui'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Strategies = lazy(() => import('./pages/Strategies'))
const Resources = lazy(() => import('./pages/Resources'))
const Settings = lazy(() => import('./pages/Settings'))

const pick = (mod, name) => lazy(() => mod().then((m) => ({ default: m[name] })))
const P = {
  VocabList: pick(() => import('./pages/Vocab'), 'VocabList'),
  VocabTopic: pick(() => import('./pages/Vocab'), 'VocabTopic'),
  VocabReview: pick(() => import('./pages/Vocab'), 'VocabReview'),
  GrammarList: pick(() => import('./pages/Grammar'), 'GrammarList'),
  GrammarLesson: pick(() => import('./pages/Grammar'), 'GrammarLesson'),
  ListeningHome: pick(() => import('./pages/Listening'), 'ListeningHome'),
  ListeningPractice: pick(() => import('./pages/Listening'), 'ListeningPractice'),
  ReadingHome: pick(() => import('./pages/Reading'), 'ReadingHome'),
  ReadingPractice: pick(() => import('./pages/Reading'), 'ReadingPractice'),
  SpeakingHome: pick(() => import('./pages/Speaking'), 'SpeakingHome'),
  SpeakingPractice: pick(() => import('./pages/Speaking'), 'SpeakingPractice'),
  WritingHome: pick(() => import('./pages/Writing'), 'WritingHome'),
  WritingPractice: pick(() => import('./pages/Writing'), 'WritingPractice'),
  RealList: pick(() => import('./pages/RealListening'), 'RealList'),
  RealItem: pick(() => import('./pages/RealListening'), 'RealItem'),
  TestHome: pick(() => import('./pages/MockTest'), 'TestHome'),
  MockTest: pick(() => import('./pages/MockTest'), 'MockTest'),
  WeekExam: pick(() => import('./pages/WeekExam'), 'WeekExam'),
  TestReview: pick(() => import('./pages/MockTest'), 'TestReview'),
}

const NAV = [
  { key: '/', icon: <HomeOutlined />, label: 'Hôm nay' },
  { key: '/roadmap', icon: <NodeIndexOutlined />, label: 'Lộ trình 8 tháng' },
  { type: 'group', label: 'Nền tảng', children: [
    { key: '/vocab', icon: <BookOutlined />, label: 'Từ vựng' },
    { key: '/grammar', icon: <EditOutlined />, label: 'Ngữ pháp' },
  ] },
  { type: 'group', label: 'Listening & Reading', children: [
    { key: '/listening', icon: <CustomerServiceOutlined />, label: 'Listening' },
    { key: '/reading', icon: <ReadOutlined />, label: 'Reading' },
  ] },
  { type: 'group', label: 'Speaking & Writing', children: [
    { key: '/speaking', icon: <AudioOutlined />, label: 'Speaking' },
    { key: '/writing', icon: <FormOutlined />, label: 'Writing' },
  ] },
  { type: 'group', label: 'Luyện đề', children: [
    { key: '/test', icon: <TrophyOutlined />, label: 'Thi thử' },
    { key: '/strategies', icon: <BulbOutlined />, label: 'Cấu trúc & mẹo' },
    { key: '/resources', icon: <LinkOutlined />, label: 'Tài nguyên' },
  ] },
  { key: '/settings', icon: <SettingOutlined />, label: 'Cài đặt' },
]

class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (this.state.error) {
      return <Result status="error" title="Có lỗi khi hiển thị trang" subTitle={String(this.state.error.message)} extra={<Button onClick={() => this.setState({ error: null })}>Thử lại</Button>} />
    }
    return this.props.children
  }
}

function Brand({ dark }) {
  return (
    <div className="brand">
      <span className="brand-logo">T</span>
      <div><b>TOEIC 900+</b><small style={{ color: dark ? '#aaa' : '#8c8c8c' }}>4 kỹ năng · tự học</small></div>
    </div>
  )
}

function Shell() {
  const loc = useLocation()
  const nav = useNavigate()
  const screens = Grid.useBreakpoint()
  const mobile = !screens.lg
  const [open, setOpen] = useState(false)
  const dark = useStore((s) => s.settings.dark)
  useEffect(() => { stop(); setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  const selected = '/' + (loc.pathname.split('/')[1] || '')
  const menu = <Menu mode="inline" selectedKeys={[selected]} items={NAV} onClick={(e) => nav(e.key)} style={{ borderInlineEnd: 0 }} />
  const darkSwitch = <Switch size="small" checked={!!dark} onChange={(v) => updateSilent((s) => { s.settings.dark = v })} checkedChildren="🌙" unCheckedChildren="☀️" />

  return (
    <Layout className="app" hasSider={!mobile}>
      {!mobile && (
        <Layout.Sider width={236} theme={dark ? 'dark' : 'light'} className="sider">
          <Brand dark={dark} />
          {menu}
          <div className="sider-foot">{darkSwitch}</div>
        </Layout.Sider>
      )}
      <Layout>
        {mobile && (
          <Layout.Header className="topbar">
            <Button type="text" icon={<MenuOutlined />} onClick={() => setOpen(true)} />
            <b>TOEIC 900+</b>
            {darkSwitch}
          </Layout.Header>
        )}
        <Drawer open={open} onClose={() => setOpen(false)} placement="left" width={260} styles={{ body: { padding: 0 } }} title={<Brand dark={dark} />}>{menu}</Drawer>
        <Layout.Content className="content">
          <ErrorBoundary key={loc.pathname + loc.search}>
            <Suspense fallback={<Loading />}>
              <Routes key={loc.pathname + loc.search}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/roadmap" element={<Roadmap />} />
                <Route path="/vocab" element={<P.VocabList />} />
                <Route path="/vocab/review" element={<P.VocabReview />} />
                <Route path="/vocab/:id" element={<P.VocabTopic />} />
                <Route path="/grammar" element={<P.GrammarList />} />
                <Route path="/grammar/:id" element={<P.GrammarLesson />} />
                <Route path="/listening" element={<P.ListeningHome />} />
                <Route path="/listening/real" element={<P.RealList />} />
                <Route path="/listening/real/:id" element={<P.RealItem />} />
                <Route path="/listening/:part" element={<P.ListeningPractice />} />
                <Route path="/reading" element={<P.ReadingHome />} />
                <Route path="/reading/:part" element={<P.ReadingPractice />} />
                <Route path="/speaking" element={<P.SpeakingHome />} />
                <Route path="/speaking/:task" element={<P.SpeakingPractice />} />
                <Route path="/writing" element={<P.WritingHome />} />
                <Route path="/writing/:task" element={<P.WritingPractice />} />
                <Route path="/test" element={<P.TestHome />} />
                <Route path="/test/review/:type" element={<P.TestReview />} />
                <Route path="/test/week/:week" element={<P.WeekExam />} />
                <Route path="/test/:type" element={<P.MockTest />} />
                <Route path="/strategies" element={<Strategies />} />
                <Route path="/resources" element={<Resources />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Result status="404" title="Không tìm thấy trang" />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
          <footer className="footer">Nội dung tự biên soạn theo format TOEIC của ETS · Ảnh: giấy phép mở (xem Tài nguyên) · Tiến độ lưu trên trình duyệt này</footer>
        </Layout.Content>
      </Layout>
    </Layout>
  )
}

export default function App() {
  const dark = useStore((s) => s.settings.dark)
  useEffect(() => { document.body.classList.toggle('dark', !!dark) }, [dark])
  useEffect(() => { startAutoSync() }, [])
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: dark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: { colorPrimary: ORANGE, colorInfo: ORANGE, colorLink: '#d46b08', borderRadius: 10, fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
        components: {
          Menu: { itemSelectedBg: dark ? '#3a2410' : '#fff7e6', itemSelectedColor: ORANGE, itemBorderRadius: 8 },
          Layout: { siderBg: dark ? '#141414' : '#fff', headerBg: dark ? '#141414' : '#fff', bodyBg: dark ? '#0d0d0d' : '#fafafa' },
        },
      }}
    >
      <AntApp>
        <HashRouter>
          <Shell />
        </HashRouter>
      </AntApp>
    </ConfigProvider>
  )
}
