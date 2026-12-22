import React from 'react'
import { useData } from '../lib/data'
import Markdown from '../components/Markdown'
import { Loading, PageHeader } from '../components/ui'

const SKILL = { listening: '🎧 Listening', reading: '📖 Reading', speaking: '🎤 Speaking', writing: '📝 Writing' }

export default function Strategies() {
  const { data, error } = useData('strategies.json')
  if (!data) return <Loading error={error} />
  const groups = Object.keys(SKILL).map((k) => ({ k, parts: data.parts.filter((p) => p.skill === k) }))
  const o = data.overview || {}
  return (
    <div>
      <PageHeader title="💡 Cấu trúc đề & chiến thuật" subtitle="TOEIC 4 kỹ năng = 2 bài thi: Listening & Reading (990 điểm) và Speaking & Writing (mỗi kỹ năng 200 điểm)." />
      <div className="grid-2">
        <div className="card"><h3>Listening & Reading</h3><Markdown text={o.lr_vi} /></div>
        <div className="card"><h3>Speaking & Writing</h3><Markdown text={o.sw_vi} /></div>
      </div>
      {o.score_targets_vi && (
        <div className="card"><h3>🎯 Mục tiêu điểm</h3><ul>{o.score_targets_vi.map((t, i) => <li key={i}><b>{t.target}</b>: {t.detail}</li>)}</ul></div>
      )}
      <nav className="toc card">{data.parts.map((p) => <a key={p.key} href={'#/strategies'} onClick={(e) => { e.preventDefault(); document.getElementById('s-' + p.key)?.scrollIntoView({ behavior: 'smooth' }) }}>{p.key}</a>)}</nav>
      {groups.map((g) => (
        <section key={g.k}>
          <h2 className="section-title">{SKILL[g.k]}</h2>
          {g.parts.map((p) => (
            <div key={p.key} id={'s-' + p.key} className="card">
              <h3>{p.title_vi}</h3>
              <p className="muted">{p.format_vi}</p>
              <b>✅ Mẹo</b>
              <ul>{p.tips_vi.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul>
              {p.traps_vi?.length > 0 && <><b>⚠️ Bẫy</b><ul>{p.traps_vi.map((t, i) => <li key={i}><Markdown text={t} /></li>)}</ul></>}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
