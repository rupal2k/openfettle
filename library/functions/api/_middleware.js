import { verifyAccess } from '../../src/lib.js'

// Every /api request: a signed-in admin (Cloudflare Access JWT, checked here too), and changes only from our own page.
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url)
  const localDev = env.DEV_NO_AUTH === '1' && ['localhost', '127.0.0.1'].includes(url.hostname)
  if (!localDev) {
    if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.ADMIN_EMAILS) return new Response('Admin sign-in is not configured', { status: 503 })
    if (!await verifyAccess(request.headers.get('Cf-Access-Jwt-Assertion'), env)) return new Response('Not signed in as an admin', { status: 403 })
  }
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 })
  const res = await next()
  res.headers.set('Cache-Control', 'no-store')
  return res
}
