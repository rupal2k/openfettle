import { catalogue } from '../src/lib.js'

export async function onRequestGet({ env }) {
  return new Response(JSON.stringify(await catalogue(env.DB), null, 1), { headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600',
    'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } })
}
