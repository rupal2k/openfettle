// Admin page for the video library: talks only to /api on this site (behind Cloudflare Access).
const SECTIONS = [['form', 'Form and technique'], ['workouts', 'Follow-along workouts'],
  ['mobility', 'Warm-up, mobility and yoga'], ['calm', 'Breathing and calm'], ['food', 'Food basics']]
const $ = id => document.getElementById(id)
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const say = (text, kind = '') => { $('msg').textContent = text; $('msg').className = kind }

$('section').add(new Option('Choose a section', ''))
for (const [id, name] of SECTIONS) $('section').add(new Option(name, id))

async function api(path, opts = {}) {
  const r = await fetch('/api/' + path, { ...opts, headers: { 'Content-Type': 'application/json' } })
  if (r.status === 204) return null
  const body = r.headers.get('content-type')?.includes('json') ? await r.json() : { error: await r.text() }
  if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status)
  return body
}

async function refresh() {
  const { max, videos } = await api('videos')
  $('count').textContent = `${videos.length} of ${max} videos.`
  const list = $('list'); list.replaceChildren()
  for (const [id, name] of SECTIONS) {
    const vids = videos.filter(v => v.section === id)
    if (!vids.length) continue
    const h = document.createElement('h2'); h.textContent = `${name} (${vids.length})`
    const ul = document.createElement('ul')
    for (const v of vids) {
      const li = document.createElement('li'), img = new Image(), text = document.createElement('span'), del = document.createElement('button')
      img.src = `/thumbs/${v.id}.webp`; img.alt = ''; img.loading = 'lazy'
      const a = document.createElement('a'); a.href = 'https://www.youtube.com/watch?v=' + v.id; a.target = '_blank'; a.rel = 'noopener'
      a.textContent = v.title; a.style.color = 'inherit'
      const meta = document.createElement('div'); meta.className = 'c'; meta.textContent = `${v.creator} · ${fmt(v.seconds)} · ${v.lang} · added ${v.approved}`
      text.append(a, meta)
      del.className = 'del'; del.textContent = 'Delete'; del.setAttribute('aria-label', 'Delete ' + v.title)
      del.onclick = async () => {
        if (!confirm(`Delete "${v.title}" from the library?`)) return
        del.disabled = true
        try { await api('videos/' + v.id, { method: 'DELETE' }); say('Deleted: ' + v.title, 'ok'); await refresh() }
        catch (e) { say(e.message, 'err'); del.disabled = false }
      }
      li.append(img, text, del); ul.append(li)
    }
    list.append(h, ul)
  }
}

$('look').onclick = async () => {
  if (!$('link').reportValidity()) return
  say('Looking up…'); $('look').disabled = true
  try {
    const v = await api('lookup?link=' + encodeURIComponent($('link').value))
    $('title').value = v.title; $('by').textContent = 'By ' + v.creator
    $('len').value = v.seconds ? fmt(v.seconds) : ''
    $('details').disabled = v.exists
    say(v.exists ? 'Already in the library.' : v.seconds ? 'Check the details, then add.' : "Check the details and type the length (YouTube didn't give it).", v.exists ? 'err' : '')
    if (!v.exists) $(v.seconds ? 'section' : 'len').focus()
  } catch (e) { say(e.message, 'err'); $('details').disabled = true }
  finally { $('look').disabled = false }
}
$('link').oninput = () => { $('details').disabled = true; $('by').textContent = '' }

$('add').onsubmit = async e => {
  e.preventDefault()
  if ($('details').disabled) return $('look').click()   // Enter in the link box looks it up
  const [m, s] = $('len').value.split(':').map(Number)
  $('save').disabled = true; say('Adding…')
  try {
    const v = await api('videos', { method: 'POST', body: JSON.stringify({ link: $('link').value, title: $('title').value, seconds: m * 60 + s, section: $('section').value, lang: $('lang').value }) })
    say('Added: ' + v.title, 'ok'); $('add').reset(); $('details').disabled = true; $('by').textContent = ''
    await refresh()
  } catch (err) { say(err.message, 'err') }
  finally { $('save').disabled = false }
}

refresh().catch(e => say(e.message, 'err'))
