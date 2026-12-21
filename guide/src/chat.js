// One chat turn: check the input, the crisis wording and the caps, ask the model, keep only known places.
// Anything that goes wrong returns fallback() so the client answers with offline keyword matching.
import PLACES from './places.json' with { type: 'json' }
import { isCrisis } from './crisis.js'
import * as limits from './limits.js'

// The planned @cf/qwen/qwen3-30b-a3b-fp8 was deprecated on Workers AI on 2026-11-20 (error 5028).
// gpt-oss-20b (Apache-2.0) pointed right 20/20 in the 2026-12-21 eval at ~17 neurons a message (~540 a day).
// '@cf/zai-org/glm-4.7-flash' (MIT) scored 18/20 at ~6 neurons (~1,770 a day): swap here if volume matters more.
export const MODEL = '@cf/openai/gpt-oss-20b'
export const MAX_BODY = 16 * 1024
const MAX_MESSAGES = 12
const MAX_TEXT = 500
const MAX_REPLY = 400
const MAX_PLACES = 3
const CLIENT_ID = /^[a-f0-9]{32}$/

const CRISIS_APP = "You don't have to face this alone. Free helplines for where you live are one tap away: talk to someone now."
const CRISIS_SITE =
  "You don't have to face this alone. Free, confidential helplines for your country are listed at findahelpline.com. If you are in danger now, call your local emergency number."

export const fallback = () => ({ reply: null, places: [], fallback: true })

const hex = async s =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')

// true when version a is later than version b ('1.16.0' > '1.15.0')
const later = (a, b) => {
  const x = a.split('.').map(Number)
  const y = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

const languageName = code => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code)
  } catch {
    return code
  }
}

const prompt = (places, lang, mode) =>
  [
    'You are the guide inside OpenFettle, a free fitness and wellbeing app. You only help people find things in OpenFettle.',
    mode === 'site'
      ? 'The person is reading the OpenFettle website and may not have the app yet: describe in words what the app has.'
      : 'The person is using the app: buttons under your reply open the places you list.',
    'Rules:',
    '- Describe what is there, using only the places below. List up to 3 place ids that fit, best first.',
    '- Never ask the person anything about their health, body, age, history or feelings. Ask no questions.',
    '- If they share such things, do not comment on them; just point to the place for what they want to do.',
    '- Never react to personal news or feelings they share: no congratulations, sympathy or "sorry to hear".',
    '- The reply must name exactly the places whose ids you list, by their names below, and no other section.',
    '- Give no medical, diet or training advice: do not suggest what to eat, cut, change or how to train.',
    "- Only if nothing below fits what they want, say OpenFettle doesn't have it and list no places.",
    '- Write 1-2 full sentences that say what the place is for, in plain text: no markdown, no links.',
    `- Write the reply in ${languageName(lang)} (${lang}), even though the places are described in English.`,
    '',
    'Places (id: name — about):',
    ...places.map(p => `${p.id}: ${p.name} — ${p.about}`),
    '',
    'Reply only with JSON {"reply": string, "places": [ids]}',
  ].join('\n')

// Cut a long reply at the last sentence end that fits; failing that, at a word, with an ellipsis.
const cut = s => {
  if (s.length <= MAX_REPLY) return s
  const head = s.slice(0, MAX_REPLY)
  const end = Math.max(...[...head.matchAll(/[.!?](?=\s|$)|[。！？।]/g)].map(m => m.index))
  if (end > 0) return head.slice(0, end + 1)
  const space = head.lastIndexOf(' ')
  return head.slice(0, space > 0 ? space : MAX_REPLY - 1).trimEnd() + '…'
}

// Model text -> { reply, places } or null. Qwen3 is not on Workers AI's JSON-mode list, so parse defensively.
export function parseModel(text, known) {
  if (typeof text !== 'string') return null
  const s = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/gi, '')
  if (s.includes('<think>')) return null // thinking never closed: the answer was cut off
  for (let start = s.indexOf('{'); start !== -1; start = s.indexOf('{', start + 1)) {
    for (let end = s.indexOf('}', start); end !== -1; end = s.indexOf('}', end + 1)) {
      let obj
      try {
        obj = JSON.parse(s.slice(start, end + 1))
      } catch {
        continue
      }
      if (typeof obj?.reply !== 'string' || !obj.reply.trim()) return null
      const ids = Array.isArray(obj.places) ? obj.places : []
      return { reply: cut(obj.reply.replace(/\*\*/g, '').trim()), places: [...new Set(ids.filter(id => known.has(id)))].slice(0, MAX_PLACES) }
    }
  }
  return null
}

// raw = request body text; ip is used for the site's hashed key only and is never stored or logged.
// origin = the request's Origin header, null from the native app: a site request without one falls back.
export async function chat(env, raw, { ip, day, origin }) {
  if (new TextEncoder().encode(raw).length > MAX_BODY) return fallback()
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return fallback()
  }
  const { messages, mode, client } = body ?? {}
  if (!Array.isArray(messages) || (mode !== 'app' && (mode !== 'site' || origin == null))) return fallback()
  const kept = messages.slice(-MAX_MESSAGES)
  if (!kept.length || kept.some(m => (m?.role !== 'user' && m?.role !== 'assistant') || typeof m.text !== 'string' || !m.text.trim()))
    return fallback()
  if (kept.at(-1).role !== 'user') return fallback()

  if (isCrisis(kept.at(-1).text)) {
    return mode === 'site'
      ? { reply: CRISIS_SITE, places: [], fallback: false, crisis: true }
      : { reply: CRISIS_APP, places: ['talk-to-someone'], fallback: false, crisis: true }
  }

  let key
  if (mode === 'app') {
    if (typeof client !== 'string' || !CLIENT_ID.test(client)) return fallback()
    key = client
  } else {
    if (!env.SALT_SEED || !ip) return fallback()
    // 4 hex characters (16 bits) only, so a stored key cannot be traced back to an IP; collisions only merge caps.
    key = (await hex(ip + (await hex(env.SALT_SEED + day)))).slice(0, 4)
  }
  if ((await limits.check(env, { key, mode, day })) !== 'ok') return fallback()

  const lang = typeof body.lang === 'string' && /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(body.lang) ? body.lang : 'en'
  const places = mode === 'site' ? PLACES.filter(p => !later(p.since, env.RELEASED ?? '0')) : PLACES
  let out
  try {
    out = await env.AI.run(MODEL, {
      messages: [
        { role: 'system', content: prompt(places, lang, mode) },
        ...kept.map(m => ({ role: m.role, content: m.text.slice(0, MAX_TEXT) })),
      ],
      max_tokens: 200,
      temperature: 0.2,
      // Keep reasoning short: left on, it can spend all 200 tokens before the JSON. (kwargs: GLM/Qwen; effort: gpt-oss)
      chat_template_kwargs: { enable_thinking: false },
      reasoning_effort: 'low',
      // Constrained output: without it the model often wrote prose before (or instead of) the JSON.
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'guide_reply',
          strict: true,
          schema: {
            type: 'object',
            properties: { reply: { type: 'string' }, places: { type: 'array', items: { type: 'string', enum: places.map(p => p.id) }, maxItems: MAX_PLACES } },
            required: ['reply', 'places'],
            additionalProperties: false,
          },
        },
      },
    })
  } catch (e) {
    // Only the allowance error closes the day: code 4006 as a whole number, or Cloudflare's wording for it.
    const spent = /\b4006\b|daily free allocation/i.test(String(e?.message))
    if (spent) await limits.markSpent(env, day)
    // the error code only: the message could echo input
    console.error('guide: model error', spent ? 'daily allowance used up' : (String(e?.message).match(/^\d+/)?.[0] ?? 'unknown'))
    return fallback()
  }
  if (out?.usage) console.log('guide: tokens', out.usage.prompt_tokens, out.usage.completion_tokens)
  const text = out?.response ?? out?.choices?.[0]?.message?.content
  const parsed = parseModel(typeof text === 'string' ? text : JSON.stringify(text ?? ''), new Set(places.map(p => p.id)))
  return parsed ? { ...parsed, fallback: false } : fallback()
}
