import { validateQuiz, cleanQuiz, itemExists, today, touch } from '../../../../src/lib.js'
import { json, bad, body } from '../../../../src/http.js'

// /api/quizzes/<video|article>/<id>: the quiz on one item
export async function onRequestGet({ env, params }) {
  const q = await env.DB.prepare('SELECT questions FROM quizzes WHERE kind = ? AND item_id = ?').bind(params.kind, params.id).first('questions')
  return json({ questions: q ? JSON.parse(q) : null })
}

export async function onRequestPut({ request, env, params }) {
  if (!await itemExists(env.DB, params.kind, params.id)) return bad('Not in the library', 404)
  const b = await body(request)
  const errs = validateQuiz(b?.questions)
  if (errs.length) return bad(errs.join('; '))
  const questions = cleanQuiz(b.questions)
  await env.DB.batch([env.DB.prepare('INSERT INTO quizzes (kind, item_id, questions, updated) VALUES (?, ?, ?, ?) ON CONFLICT(kind, item_id) DO UPDATE SET questions = excluded.questions, updated = excluded.updated')
    .bind(params.kind, params.id, JSON.stringify(questions), today()), touch(env.DB)])
  return json({ questions })
}

export async function onRequestDelete({ env, params }) {
  const [del] = await env.DB.batch([env.DB.prepare('DELETE FROM quizzes WHERE kind = ? AND item_id = ?').bind(params.kind, params.id), touch(env.DB)])
  return del.meta.changes ? new Response(null, { status: 204 }) : bad('No quiz on this item', 404)
}
