import { ID } from '../../src/lib.js'
import { publicJson, notFound } from '../../src/http.js'

// /quizzes/<videoId>.json: a video's quiz
export async function onRequestGet({ env, params }) {
  const id = String(params.file).replace(/\.json$/, '')
  if (!ID.test(id)) return notFound()
  const q = await env.DB.prepare("SELECT q.questions FROM quizzes q JOIN videos v ON v.id = q.item_id WHERE q.kind = 'video' AND q.item_id = ? AND v.draft = 0").bind(id).first('questions')
  return q ? publicJson({ id, questions: JSON.parse(q) }) : notFound()
}
