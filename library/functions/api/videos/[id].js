import { ID, touch } from '../../../src/lib.js'

const bad = (error, status = 400) => Response.json({ error }, { status })

// Move a video to another section: { section }; publish it or take it back to draft: { draft: true | false }
export async function onRequestPatch({ request, env, params }) {
  if (!ID.test(params.id)) return bad('bad id')
  let body
  try { body = await request.json() } catch { return bad('Send JSON') }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Send a JSON object')
  if (typeof body.draft === 'boolean' && body.section === undefined) {
    const [upd] = await env.DB.batch([env.DB.prepare('UPDATE videos SET draft = ? WHERE id = ?').bind(body.draft ? 1 : 0, params.id), touch(env.DB)])
    return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
  }
  if (!await env.DB.prepare('SELECT 1 FROM sections WHERE id = ?').bind(String(body.section)).first()) return bad('unknown section')
  const [upd] = await env.DB.batch([env.DB.prepare('UPDATE videos SET section = ? WHERE id = ?').bind(body.section, params.id), touch(env.DB)])
  return upd.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}

export async function onRequestDelete({ env, params }) {
  if (!ID.test(params.id)) return bad('bad id')
  const [del] = await env.DB.batch([env.DB.prepare('DELETE FROM videos WHERE id = ?').bind(params.id),
    env.DB.prepare("DELETE FROM quizzes WHERE kind = 'video' AND item_id = ?").bind(params.id), touch(env.DB)])
  return del.meta.changes ? new Response(null, { status: 204 }) : bad('Not in the library', 404)
}
