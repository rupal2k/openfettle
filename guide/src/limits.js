// Daily caps for Ask OpenFettle, kept in D1 (KV Free allows only 1,000 writes a day).
// Rows hold a key and a number only: no chat text, no IP.
export const PER_PERSON = 30
// Site <= ~30% of the day: measured 2026-12-21 on gpt-oss-20b, ~540 messages a day on 10,000 neurons
// (gpt-oss-20b); 0.3 x 540 = 162 (owner decision 2026-12-21). Recompute if the model changes.
export const SITE_BUDGET = 162

const bump = (env, k) =>
  env.DB.prepare('INSERT INTO counts (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(k).first()

const setMeta = (env, k, v) =>
  env.DB.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run()

// Counts one message and says whether it may go to the model. day = UTC 'YYYY-MM-DD'.
export async function check(env, { key, mode, day }) {
  const { results } = await env.DB.prepare('SELECT k, v FROM meta').all()
  const meta = Object.fromEntries(results.map(r => [r.k, r.v]))
  if (meta.spent === day) return 'spent'
  if (meta.day !== day) {
    await env.DB.prepare('DELETE FROM counts WHERE k NOT LIKE ?').bind(`${day}:%`).run()
    await setMeta(env, 'day', day)
  }
  if ((await bump(env, `${day}:p:${key}`)).n > PER_PERSON) return 'person'
  if (mode === 'site' && (await bump(env, `${day}:site`)).n > SITE_BUDGET) return 'site'
  return 'ok'
}

export const markSpent = (env, day) => setMeta(env, 'spent', day)
