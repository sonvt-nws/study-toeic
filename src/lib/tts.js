import { getState } from './store'
import { asset } from './data'

/**
 * Đọc tiếng Anh bằng Web Speech API (có sẵn trong Chrome/Edge/Safari).
 * TOEIC dùng 4 giọng: Mỹ, Anh, Úc, Canada → chọn voice theo accent + giới tính.
 * Nếu item có trường `audio` (file mp3 tĩnh) thì phát file thay vì TTS.
 */
const LANG = { US: 'en-US', UK: 'en-GB', AU: 'en-AU', CA: 'en-CA' }
const FEMALE = /female|woman|zira|aria|jenny|samantha|karen|moira|tessa|serena|susan|hazel|libby|sonia|natasha|clara|catherine|victoria|fiona|allison|ava|joanna|salli|kimberly|emma|olivia|amy|google uk english female|google us english/i
const MALE = /male|man|david|mark|guy|daniel|george|ryan|thomas|william|james|liam|alex|fred|oliver|arthur|aaron|christopher|eric|brian|matthew|google uk english male/i

let voices = []
function refreshVoices() {
  if (typeof speechSynthesis === 'undefined') return
  voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang))
}
if (typeof speechSynthesis !== 'undefined') {
  refreshVoices()
  speechSynthesis.onvoiceschanged = refreshVoices
}

export const ttsSupported = () => typeof speechSynthesis !== 'undefined'
export const englishVoices = () => { refreshVoices(); return voices }

export function pickVoice(accent = 'US', gender = 'W') {
  refreshVoices()
  const st = getState().settings
  const acc = st.accent && st.accent !== 'auto' ? st.accent : accent
  const lang = LANG[acc] || 'en-US'
  const chosen = st.voices?.[acc + (gender?.startsWith('M') ? 'M' : 'W')] || st.voices?.[acc]
  if (chosen) {
    const v = voices.find((v) => v.voiceURI === chosen)
    if (v) return v
  }
  const norm = (l) => l.replace('_', '-').toLowerCase()
  let cands = voices.filter((v) => norm(v.lang) === lang.toLowerCase())
  if (!cands.length) cands = voices.filter((v) => norm(v.lang).startsWith('en-us'))
  if (!cands.length) cands = voices
  const isM = gender && gender.startsWith('M')
  const second = gender && gender.endsWith('2')
  const byGender = cands.filter((v) => (isM ? MALE.test(v.name) && !/female/i.test(v.name) : FEMALE.test(v.name)))
  const list = byGender.length ? byGender : cands
  // ưu tiên voice chất lượng cao (Natural/Online/Google)
  list.sort((a, b) => score(b) - score(a))
  return list[second && list.length > 1 ? 1 : 0] || null
}
const score = (v) => (/natural|online|neural/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1)

let currentAudio = null
let cancelled = false

export function stop() {
  cancelled = true
  if (ttsSupported()) speechSynthesis.cancel()
  if (currentAudio) { currentAudio.pause(); currentAudio = null }
}

export function speak(text, { accent = 'US', gender = 'W', rate } = {}) {
  return new Promise((resolve) => {
    if (!ttsSupported() || !text) return resolve()
    const u = new SpeechSynthesisUtterance(text)
    const v = pickVoice(accent, gender)
    if (v) { u.voice = v; u.lang = v.lang } else u.lang = LANG[accent] || 'en-US'
    u.rate = rate ?? getState().settings.rate ?? 0.95
    // nếu không có voice nam riêng, hạ pitch để phân biệt người nói
    if (gender?.startsWith('M') && v && !MALE.test(v.name)) u.pitch = 0.7
    if (gender?.endsWith('2')) u.pitch = (u.pitch || 1) * 1.1
    u.onend = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

export function playFile(src) {
  return new Promise((resolve) => {
    currentAudio = new Audio(asset(src))
    currentAudio.onended = () => resolve()
    currentAudio.onerror = () => resolve()
    currentAudio.play().catch(() => resolve())
  })
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Phát một chuỗi đoạn: [{ text, speaker, accent, pause }]
 * onLine(i) được gọi khi bắt đầu đọc đoạn i (để highlight transcript).
 */
export async function playSequence(parts, { onLine, audio } = {}) {
  stop()
  cancelled = false
  if (ttsSupported()) speechSynthesis.cancel()
  if (audio) { await playFile(audio); return }
  for (let i = 0; i < parts.length; i++) {
    if (cancelled) return
    const p = parts[i]
    onLine?.(i)
    await speak(p.text, { accent: p.accent, gender: p.speaker || 'W', rate: p.rate })
    if (cancelled) return
    await wait(p.pause ?? 350)
  }
  onLine?.(-1)
}

/** Accent khác nhau cho người nói thứ 2 trong hội thoại (giống đề thật). */
export function accentFor(base = 'US', speaker) {
  const order = ['US', 'UK', 'AU', 'CA']
  if (speaker?.endsWith('2')) return order[(order.indexOf(base) + 1) % 4]
  return base
}

/* ---------- Nhận diện giọng nói (Speaking) ---------- */
export const recognitionSupported = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)

export function createRecognizer(onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) return null
  const r = new SR()
  r.lang = 'en-US'
  r.continuous = true
  r.interimResults = true
  let finalText = ''
  r.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript
      if (e.results[i].isFinal) finalText += t + ' '
      else interim += t
    }
    onText((finalText + interim).trim())
  }
  r.onerror = () => {}
  return r
}
