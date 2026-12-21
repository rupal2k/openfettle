import { localAnswer } from './match.js'
import { isCrisis } from './crisis.js'
import { getLang } from '../i18n.js'

// a missing trailing slash would ask …/guidechat (404) and silently fall back to keywords; '' stays off
export const GUIDE_BASE = (import.meta.env?.VITE_GUIDE_BASE ?? 'https://openfettle.dpdns.org/guide/').replace(/(?<=.)\/?$/, '/')

const KEY = 'openfettle-guide'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }

// A full or blocked storage must not stop an answer (the dots would spin forever).
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }

// Read only: the client id is made on the first AI send, not when Settings or Ask looks at the choice.
export function guideState() {
  const s = read()
  return {
    consent: s.consent === 'ai' || s.consent === 'keywords' ? s.consent : null,
    client: typeof s.client === 'string' && /^[0-9a-f]{32}$/.test(s.client) ? s.client : null,
  }
}

export function setConsent(v) {
  const { client } = guideState()
  write(client ? { consent: v, client } : { consent: v })
}

// Remove crisis user turns and the assistant reply right after each, so they never reach the server.
function clean(messages) {
  const out = []
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    if (m.role === 'user' && isCrisis(m.text)) {
      if (messages[i + 1]?.role === 'assistant') i++
      continue
    }
    out.push({ role: m.role, text: String(m.text).slice(0, 500) })
  }
  return out.slice(-12)
}

const valid = (d) =>
  d && (d.reply === null || (typeof d.reply === 'string' && d.reply.length <= 600)) &&
  Array.isArray(d.places) && d.places.length <= 3 && d.places.every((p) => typeof p === 'string') &&
  typeof d.fallback === 'boolean'

export async function ask(messages) {
  const lastText = messages.at(-1)?.text ?? ''
  const local = () => ({ ...localAnswer(lastText), fallback: true })
  let { consent, client } = guideState()
  if (consent !== 'ai' || !GUIDE_BASE || isCrisis(lastText)) return local()
  const history = clean(messages)
  if (history.at(-1)?.role !== 'user') return local()
  if (!client) {
    client = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
    write({ consent, client })
  }

  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 10000)
  try {
    const res = await fetch(GUIDE_BASE + 'chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: history, lang: getLang(), mode: 'app', client,
        version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '',
      }),
      signal: ctl.signal,
    })
    if (res.status !== 200) return local()
    const d = await res.json()
    if (!valid(d) || d.fallback) return local()
    if (d.crisis === true) return { reply: null, places: d.places, fallback: false, crisis: true }
    return { reply: d.reply, places: d.places, fallback: false }
  } catch {
    return local()
  } finally {
    clearTimeout(timer)
  }
}
