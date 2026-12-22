import { useEffect, useState } from 'react'

const BASE = import.meta.env.BASE_URL || './'
const cache = new Map()

export const asset = (p) => (p ? BASE + p.replace(/^\/+/, '') : p)

/** Mạng chập chờn (đổi wifi, mất sóng vài giây) → thử lại 2 lần trước khi báo lỗi. */
async function fetchRetry(url, left = 2) {
  try { return await fetch(url) } catch (e) {
    if (!left) throw e
    await new Promise((r) => setTimeout(r, left === 2 ? 600 : 2000))
    return fetchRetry(url, left - 1)
  }
}

export function loadJSON(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetchRetry(BASE + 'data/' + path).then((r) => {
        if (!r.ok) throw new Error(`Không tải được ${path} (${r.status})`)
        return r.json()
      }).catch((e) => { cache.delete(path); throw e })
    )
  }
  return cache.get(path)
}

export function loadMany(paths) {
  return Promise.all(paths.map(loadJSON))
}

/** Hook: tải 1 hoặc nhiều file JSON. */
export function useData(paths) {
  const key = Array.isArray(paths) ? paths.join('|') : paths
  const [state, setState] = useState({ data: null, error: null, loading: true })
  useEffect(() => {
    if (!key) return
    let alive = true
    setState((s) => ({ ...s, loading: true }))
    const p = Array.isArray(paths) ? loadMany(paths) : loadJSON(paths)
    p.then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export const useManifest = () => useData('manifest.json')

/** Tải tất cả item của một part listening/reading (gộp nhiều file nếu có). */
export async function loadPartItems(manifest, skill, part) {
  const files = (manifest[skill] || []).filter((f) => String(f.part) === String(part) || f.id === part)
  const all = await loadMany(files.map((f) => f.file))
  return all.flatMap((j) => (j.items || []).map((it) => ({ ...it, _set: j.set, _title: j.title })))
}

export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const LETTERS = ['A', 'B', 'C', 'D']
