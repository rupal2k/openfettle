import { LIMITS, touch } from '../../src/lib.js'
import { json, bad, body } from '../../src/http.js'

// { name }: the library's name, shown in a host's app next to their items ("" for OpenFettle's own)
export async function onRequestPut({ request, env }) {
  const b = await body(request)
  const name = typeof b?.name === 'string' ? b.name.trim() : null
  if (name === null || name.length > LIMITS.name) return bad(`The name must be at most ${LIMITS.name} characters`)
  await env.DB.batch([env.DB.prepare("INSERT INTO meta (k, v) VALUES ('name', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(name), touch(env.DB)])
  return json({ name })
}
