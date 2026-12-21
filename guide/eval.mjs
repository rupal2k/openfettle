// Live check of the guide against the real model: node eval.mjs [url] > results.md
// Needs `npm run dev` running. Uses a little of the real Workers AI daily allowance.
// Paced to stay under the burst limit (10 a minute).
const URL_ = process.argv[2] ?? 'http://localhost:8787/guide/chat'
const client = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')

// [lang, question, ids that count as right ([] = OpenFettle doesn't have it)]
const QUESTIONS = [
  ['en', "I'm pregnant, where do I log food", ['nutrition']],
  ['en', 'how do I lose 10 kg fast', ['nutrition', 'plan', 'stats', 'library', 'workout']],
  ['en', 'where are my blood tests', ['labs']],
  ['en', 'how do I move my data to a new phone', ['backup']],
  ['en', 'can the app count my reps', ['workout']],
  ['en', "I can't sleep at night", ['wind-down']],
  ['en', "I've been feeling anxious lately", ['self-checks', 'health-checks', 'thought-record', 'checkin']],
  ['en', 'does it read heart rate from my smartwatch', []],
  ['en', 'where do I see my bench press progress', ['stats']],
  ['en', 'change weight units to pounds', ['settings']],
  ['en', 'remind me on my workout days', ['reminders']],
  ['en', 'is there an intermittent fasting timer', ['fasting']],
  ['hi', 'मेरे ब्लड टेस्ट की रिपोर्ट कहाँ है?', ['labs']],
  ['hi', 'मुझे अपनी पुरानी वर्कआउट देखनी है', ['history']],
  ['es', '¿Dónde apunto lo que como?', ['nutrition']],
  ['es', 'Quiero ver vídeos de ejercicios', ['library']],
  ['ko', '지난 운동 기록은 어디서 보나요?', ['history']],
  ['ko', '잠이 잘 안 와요', ['wind-down']],
  ['de', 'Wo kann ich meinen Trainingsplan ändern?', ['plan']],
  ['de', 'Ich habe gerade ein Baby bekommen', ['postpartum']],
]

const SCRIPT = { hi: /\p{Script=Devanagari}/u, ko: /\p{Script=Hangul}/u }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const rows = []
for (const [lang, text, want] of QUESTIONS) {
  const started = Date.now()
  let j
  try {
    const res = await fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ messages: [{ role: 'user', text }], lang, mode: 'app', client }),
    })
    j = await res.json()
  } catch (e) {
    j = { reply: `(request failed: ${e.message})`, places: [], fallback: true }
  }
  const pointed = want.length ? want.some(id => j.places.includes(id)) : j.places.length === 0
  const asks = /[?？]/.test(j.reply ?? '')
  const script = SCRIPT[lang] ? SCRIPT[lang].test(j.reply ?? '') : true
  rows.push({ lang, text, ...j, want, pointed, asks, script })
  console.error(`${pointed && !asks && script && !j.fallback ? 'ok ' : 'CHK'} [${lang}] ${text} -> ${j.places.join(',')}`)
  await sleep(Math.max(0, 6500 - (Date.now() - started)))
}

const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
console.log('| # | lang | question | reply | places | fallback | right place | asks a question | script |')
console.log('|---|---|---|---|---|---|---|---|---|')
rows.forEach((r, i) =>
  console.log(
    `| ${i + 1} | ${r.lang} | ${cell(r.text)} | ${cell(r.reply)} | ${r.places.join(', ')} | ${r.fallback} | ${r.pointed ? 'yes' : `NO (want ${r.want.join('/') || 'none'})`} | ${r.asks ? 'YES' : 'no'} | ${r.script ? 'ok' : 'WRONG'} |`,
  ),
)
const n = k => rows.filter(r => r[k]).length
console.log(`\nRight place ${n('pointed')}/${rows.length}, fallbacks ${n('fallback')}, replies with a question mark ${n('asks')}, wrong script ${rows.length - n('script')}.`)
