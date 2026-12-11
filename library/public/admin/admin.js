// Admin page for the video library: talks only to /api on this site (behind Cloudflare Access).
const $ = id => document.getElementById(id)
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const say = (text, kind = '', el = 'msg') => { $(el).textContent = text; $(el).className = kind }
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
let sections = [], draft = [], counts = {}

async function api(path, opts = {}) {
  const r = await fetch('/api/' + path, { ...opts, headers: { 'Content-Type': 'application/json' } })
  if (r.status === 204) return null
  const body = r.headers.get('content-type')?.includes('json') ? await r.json() : { error: await r.text() }
  if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status)
  return body
}

function fillSectionSelect(select, value) {
  select.replaceChildren(...(value ? [] : [new Option('Choose a section', '')]), ...sections.map(s => new Option(s.name, s.id)))
  select.value = value ?? ''
}

async function refresh() {
  const res = await api('videos'), videos = res.videos
  sections = res.sections; draft = sections.map(s => ({ ...s }))
  counts = Object.fromEntries(sections.map(s => [s.id, videos.filter(v => v.section === s.id).length]))
  $('count').textContent = `${videos.length} of ${res.max} videos.`
  fillSectionSelect($('section'), $('section').value || '')
  drawSections()
  const list = $('list'); list.replaceChildren()
  for (const sec of sections) {
    const vids = videos.filter(v => v.section === sec.id)
    if (!vids.length) continue
    const ul = el('ul')
    for (const v of vids) {
      const img = el('img', { src: `/thumbs/${v.id}.webp`, alt: '', loading: 'lazy' })
      const a = el('a', { href: 'https://www.youtube.com/watch?v=' + v.id, target: '_blank', rel: 'noopener', textContent: v.title })
      a.style.color = 'inherit'
      const meta = el('div', { className: 'c', textContent: `${v.creator} · ${fmt(v.seconds)} · ${v.lang} · added ${v.approved}` })
      const move = el('select'); move.setAttribute('aria-label', 'Section for ' + v.title); fillSectionSelect(move, v.section)
      move.onchange = async () => {
        move.disabled = true
        try { await api('videos/' + v.id, { method: 'PATCH', body: JSON.stringify({ section: move.value }) }); say(`Moved: ${v.title}`, 'ok'); await refresh() }
        catch (e) { say(e.message, 'err'); move.value = v.section; move.disabled = false }
      }
      const del = el('button', { className: 'del', textContent: 'Delete' }); del.setAttribute('aria-label', 'Delete ' + v.title)
      del.onclick = async () => {
        if (!confirm(`Delete "${v.title}" from the library?`)) return
        del.disabled = true
        try { await api('videos/' + v.id, { method: 'DELETE' }); say('Deleted: ' + v.title, 'ok'); await refresh() }
        catch (e) { say(e.message, 'err'); del.disabled = false }
      }
      ul.append(el('li', {}, img, el('span', {}, a, meta, move), del))
    }
    list.append(el('h2', { textContent: `${sec.name} (${vids.length})` }), ul)
  }
}

// --- Sections: edit a draft copy, then save the whole ordered list at once
const slug = (name, taken) => {
  let id = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20)
  if (!/^[a-z][a-z0-9-]{1,}$/.test(id)) id = 's-' + Date.now().toString(36)   // e.g. a Hindi name
  for (let n = 2, base = id; taken.includes(id); n++) id = `${base}-${n}`
  return id
}
function drawSections() {
  const ul = $('secs'); ul.replaceChildren()
  draft.forEach((s, i) => {
    const name = el('input', { value: s.name, maxLength: 40, required: true }); name.setAttribute('aria-label', 'Section name')
    name.oninput = () => { s.name = name.value }
    const btn = (text, label, fn, disabled, cls = 'ghost') => { const b = el('button', { type: 'button', className: cls, textContent: text, disabled }); b.setAttribute('aria-label', label); b.onclick = fn; return b }
    const swap = j => { [draft[i], draft[j]] = [draft[j], draft[i]]; drawSections() }
    const n = counts[s.id] || 0
    ul.append(el('li', {}, name,
      btn('↑', 'Move up: ' + s.name, () => swap(i - 1), i === 0),
      btn('↓', 'Move down: ' + s.name, () => swap(i + 1), i === draft.length - 1),
      btn(n ? `${n} videos` : 'Remove', n ? `${s.name} has ${n} videos; move or delete them to remove it` : 'Remove ' + s.name, () => { draft.splice(i, 1); drawSections() }, n > 0, n ? 'ghost' : 'del')))
  })
}
$('secadd').onclick = () => {
  const name = $('secname').value.trim()
  if (!name) return $('secname').focus()
  draft.push({ id: slug(name, draft.map(s => s.id)), name }); $('secname').value = ''; drawSections()
  say('Press Save sections to publish.', '', 'smsg')
}
$('secsave').onclick = async () => {
  $('secsave').disabled = true; say('Saving…', '', 'smsg')
  try { await api('sections', { method: 'PUT', body: JSON.stringify(draft) }); say('Sections saved.', 'ok', 'smsg'); await refresh() }
  catch (e) { say(e.message, 'err', 'smsg') }
  finally { $('secsave').disabled = false }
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
$('link').oninput = () => { $('details').disabled = true; $('by').textContent = ''; say('') }
// Enter in the link box looks it up (the form's own submit button is disabled until then, so the browser won't submit)
$('link').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('look').click() } }

$('add').onsubmit = async e => {
  e.preventDefault()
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
