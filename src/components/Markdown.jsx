import React from 'react'

/** Markdown tối giản: **đậm**, *nghiêng*, `code`, danh sách "- ", "1. ", bảng | a | b |, đoạn văn. */
function inline(text, keyBase = '') {
  const out = []
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g
  let last = 0
  let m
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = keyBase + '-' + i++
    if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>)
    else out.push(<em key={k}>{t.slice(1, -1)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function Markdown({ text }) {
  if (!text) return null
  const lines = String(text).replace(/\\n/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*\|/.test(line)) {
      const rows = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells)
        i++
      }
      blocks.push(
        <div className="table-wrap" key={blocks.length}>
          <table>
            <thead><tr>{rows[0].map((c, j) => <th key={j}>{inline(c, 'h' + j)}</th>)}</tr></thead>
            <tbody>{rows.slice(1).map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, ri + '-' + j)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )
      continue
    }
    if (/^\s*([-•*]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line)
      const items = []
      while (i < lines.length && /^\s*([-•*]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-•*]|\d+[.)])\s+/, ''))
        i++
      }
      const L = ordered ? 'ol' : 'ul'
      blocks.push(<L key={blocks.length}>{items.map((t, j) => <li key={j}>{inline(t, 'l' + j)}</li>)}</L>)
      continue
    }
    if (line.trim() === '') { i++; continue }
    if (/^#{1,4}\s/.test(line)) {
      blocks.push(<h4 key={blocks.length}>{inline(line.replace(/^#+\s/, ''))}</h4>)
      i++
      continue
    }
    const para = []
    while (i < lines.length && lines[i].trim() !== '' && !/^\s*(\||[-•*]\s|\d+[.)]\s|#)/.test(lines[i])) {
      para.push(lines[i])
      i++
    }
    blocks.push(<p key={blocks.length}>{para.map((p, j) => <React.Fragment key={j}>{j > 0 && <br />}{inline(p, 'p' + j)}</React.Fragment>)}</p>)
  }
  return <div className="md">{blocks}</div>
}
