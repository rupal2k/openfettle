// Ask OpenFettle guide Worker: POST /guide/chat (via the site's service binding) or /chat.
import { chat, fallback, MAX_BODY } from './chat.js'

const ALLOWED = new Set(['https://openfettle.dpdns.org', 'https://localhost', 'capacitor://localhost', 'http://localhost:5173'])

export default {
  async fetch(request, env) {
    // No Origin = the native app (CapacitorHttp sends none); chat() then accepts only mode 'app'.
    const origin = request.headers.get('Origin')
    if (origin !== null && !ALLOWED.has(origin)) return new Response('Forbidden', { status: 403 })
    const cors = origin === null ? {} : { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
    if (!new URL(request.url).pathname.endsWith('/chat')) return new Response('Not found', { status: 404, headers: cors })
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
      })
    }
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { ...cors, Allow: 'POST, OPTIONS' } })

    // The IP keys the burst limit (and the site's hashed daily key); it is never stored or logged.
    const ip = request.headers.get('CF-Connecting-IP') ?? ''
    let out
    try {
      if (Number(request.headers.get('Content-Length')) > MAX_BODY) out = fallback()
      else if (!(await env.BURST.limit({ key: ip })).success) out = fallback()
      else out = await chat(env, await request.text(), { ip, origin, day: new Date().toISOString().slice(0, 10) })
    } catch (e) {
      console.error('guide: failed', e?.name)
      out = fallback()
    }
    return Response.json(out, { headers: { ...cors, 'Cache-Control': 'no-store' } })
  },
}
