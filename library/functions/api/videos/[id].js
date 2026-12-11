import { ID, touch } from '../../../src/lib.js'

export async function onRequestDelete({ env, params }) {
  if (!ID.test(params.id)) return Response.json({ error: 'bad id' }, { status: 400 })
  const [del] = await env.DB.batch([env.DB.prepare('DELETE FROM videos WHERE id = ?').bind(params.id), touch(env.DB)])
  return del.meta.changes ? new Response(null, { status: 204 }) : Response.json({ error: 'Not in the library' }, { status: 404 })
}
