import { ID } from '../../src/lib.js'
import { publicJson, notFound } from '../../src/http.js'

// /quizzes/<videoId>.json: a video's quiz
export async function onRequestGet({ env, params }) {
  const id = String(params.file).replace(/\.json$/, '')
  if (!ID.test(id)) return notFound()
  const q = await env.DB.prepare("SELECT questions FROM quizzes WHERE kind = 'video' AND item_id = ?").bind(id).first('questions')
  return q ? publicJson({ id, questions: JSON.parse(q) }) : notFound()
}
