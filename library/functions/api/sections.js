import { validateSections, touch } from '../../src/lib.js'

const bad = (error, status = 400) => Response.json({ error }, { status })

// Replace the whole ordered list [{ id, name }]: adds, renames, reorders and removes in one go.
// A section that still has videos cannot be removed (move or delete them first).
export async function onRequestPut({ request, env }) {
  let list
  try { list = await request.json() } catch { return bad('Send JSON') }
  const errs = validateSections(list)
  if (errs.length) return bad(errs.join('; '))
  const keep = list.map(s => s.id)
  const marks = keep.map(() => '?').join(', ')
  const used = (await env.DB.prepare(`SELECT section, count(*) AS n FROM (SELECT section FROM videos UNION ALL SELECT section FROM articles) WHERE section NOT IN (${marks}) GROUP BY section`)
    .bind(...keep).all()).results
  if (used.length) return bad(`Move or delete the videos and articles in ${used.map(u => `"${u.section}" (${u.n})`).join(', ')} first`, 409)
  await env.DB.batch([env.DB.prepare('DELETE FROM sections'),
    ...list.map((s, i) => env.DB.prepare('INSERT INTO sections (id, name, pos) VALUES (?, ?, ?)').bind(s.id, s.name.trim(), i + 1)),
    touch(env.DB)])
  return Response.json(list.map(s => ({ id: s.id, name: s.name.trim() })))
}
