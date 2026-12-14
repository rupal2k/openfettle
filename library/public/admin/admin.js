// Library admin: talks only to /api on this site (behind Cloudflare Access).
import { parseArticle, readingMinutes } from './articletext.js'

const $ = id => document.getElementById(id)
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
const source = v => v.id.startsWith('vimeo-') ? 'Vimeo' : v.id.startsWith('magnet-') ? 'magnet · ' + (v.licence || '') : v.id.startsWith('file-') ? 'link' : 'YouTube'
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const say = (text, kind = '', id = 'msg') => { $(id).textContent = text; $(id).className = 'msg ' + kind }
const button = (text, cls, onclick, label) => { const b = el('button', { type: 'button', className: cls, textContent: text, onclick }); if (label) b.setAttribute('aria-label', label); return b }
const MAX_FEATURED = 10

let data = { name: '', sections: [], videos: [], articles: [], quizzes: new Set() }
let draft = []          // sections being edited
let draftDirty = false  // draft has changes not yet saved
let editing = null      // article id being edited, or null for a new one

const EXPIRED = 'Your sign-in has expired. Reload the page to sign in again; unsaved text in an open article is kept until you reload.'
async function api(path, opts = {}) {
  let r
  try { r = await fetch('/api/' + path, { ...opts, redirect: 'manual', headers: { 'Content-Type': opts.type || 'application/json' } }) }
  catch { throw new Error(navigator.onLine === false ? 'You are offline. Check the connection and try again.' : EXPIRED) }
  if (r.type === 'opaqueredirect' || r.status === 401) throw new Error(EXPIRED)
  if (r.status >= 500 && !r.headers.get('content-type')?.includes('json')) throw new Error(`The server had a problem (${r.status}). Try again in a minute.`)
  if (r.status === 204) return null
  const body = r.headers.get('content-type')?.includes('json') ? await r.json() : { error: await r.text() }
  if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status)
  return body
}
// Run a change, reload everything, then report it and put focus back on the same control (data-k) in
// the redrawn list, or on the status line. One change at a time: a second click while a save runs would
// act on the list as it was before the first.
let busy = false
async function act(fn, done) {
  if (busy) return
  busy = true
  const k = document.activeElement?.dataset?.k
  try { await fn(); await refresh(); if (done) say(done, 'ok') } catch (e) { say(e.message, 'err') }
  finally { busy = false }
  const back = k && document.querySelector(`[data-k="${CSS.escape(k)}"]`)
  ;(back && !back.disabled ? back : $('msg')).focus()
}
const keyed = (node, k) => { node.dataset.k = k; return node }

// --- tabs
const tabs = [...document.querySelectorAll('[role=tab]')]
for (const b of tabs) b.onclick = () => showTab(b.dataset.tab)
document.querySelector('[role=tablist]').onkeydown = e => {
  const i = tabs.indexOf(document.activeElement), n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (i < 0 || !n) return
  e.preventDefault(); const next = tabs[(i + n + tabs.length) % tabs.length]; showTab(next.dataset.tab); next.focus()
}
function showTab(tab) {
  for (const b of tabs) { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1 }
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== 'tab-' + tab
  say('')
}

function fillSectionSelect(select, value) {
  select.replaceChildren(...(value ? [] : [new Option('Choose a section', '')]), ...data.sections.map(s => new Option(s.name, s.id)))
  select.value = value ?? ''
}

// --- loading and drawing
async function refresh() {
  const res = await api('videos')
  data = { ...res, quizzes: new Set(res.quizzes) }
  if (!draftDirty) draft = data.sections.map(s => ({ ...s }))   // unsaved section edits survive other saves
  $('count').textContent = `${data.videos.length} of ${res.max} videos · ${data.articles.length} articles.`
  fillSectionSelect($('section'), $('section').value || '')
  if (!$('aform').hidden) fillSectionSelect($('asection'), $('asection').value || '')
  if (document.activeElement !== $('lname')) $('lname').value = data.name
  drawVideos(); drawArticles(); drawFeatured(); drawSections()
}

const featured = () => [...data.videos.map(v => ({ kind: 'video', ...v })), ...data.articles.map(a => ({ kind: 'article', ...a }))]
  .filter(x => x.featured).sort((a, b) => a.featured - b.featured)
const saveFeatured = (list, done) => act(() => api('featured', { method: 'PUT', body: JSON.stringify(list.map(x => ({ kind: x.kind, id: x.id }))) }), done)

// Feature toggle, Quiz and the item's tags, shared by video and article rows
function extras(kind, item) {
  const isFeatured = !!item.featured, hasQuiz = data.quizzes.has(kind + ':' + item.id)
  const star = keyed(button(isFeatured ? '★ Featured' : '☆ Feature', 'ghost' + (isFeatured ? ' on' : ''), () => {
    const now = featured()
    if (isFeatured) return saveFeatured(now.filter(x => !(x.kind === kind && x.id === item.id)), 'Removed from Featured: ' + item.title)
    if (now.length >= MAX_FEATURED) return say(`Featured already has ${MAX_FEATURED} items. Remove one first.`, 'err')
    saveFeatured([...now, { kind, id: item.id }], 'Featured: ' + item.title)
  }, (isFeatured ? 'Remove from Featured: ' : 'Feature: ') + item.title), `star:${kind}:${item.id}`)
  star.setAttribute('aria-pressed', String(isFeatured))
  const quiz = keyed(button(hasQuiz ? 'Edit quiz' : 'Add quiz', 'ghost', () => openQuiz(kind, item), (hasQuiz ? 'Edit quiz on ' : 'Add quiz to ') + item.title), `quiz:${kind}:${item.id}`)
  const tags = [hasQuiz && 'Quiz', isFeatured && `Featured #${item.featured}`].filter(Boolean).map(t => el('span', { className: 'tag', textContent: t }))
  if (item.draft) tags.unshift(el('span', { className: 'tag draft', textContent: 'Draft' }))
  // a draft is saved but not in the app; Publish puts it there, Unpublish takes it back
  const pub = keyed(button(item.draft ? 'Publish' : 'Unpublish', item.draft ? '' : 'ghost', () => act(() => api(`${kind}s/${item.id}`, { method: 'PATCH', body: JSON.stringify({ draft: !item.draft }) }),
    (item.draft ? 'Published: ' : 'Back to draft: ') + item.title), (item.draft ? 'Publish ' : 'Unpublish ') + item.title), `pub:${kind}:${item.id}`)
  return { buttons: [pub, star, quiz], tags }
}

// search: words in any order, against title and creator (or title and summary)
const matches = (q, ...fields) => { const words = q.toLowerCase().split(/\s+/).filter(Boolean); const hay = fields.join(' ').toLowerCase(); return words.every(w => hay.includes(w)) }
$('vsearch').oninput = () => drawVideos()
$('asearch').oninput = () => drawArticles()

function drawVideos() {
  const list = $('list'); list.replaceChildren()
  const q = $('vsearch').value
  for (const sec of data.sections) {
    const vids = data.videos.filter(v => v.section === sec.id && matches(q, v.title, v.creator))
    if (!vids.length) continue
    const ul = el('ul')
    for (const v of vids) {
      const { buttons, tags } = extras('video', v)
      const a = el('a', { href: v.url || 'https://www.youtube.com/watch?v=' + v.id, target: '_blank', rel: 'noopener', textContent: v.title }); a.style.color = 'inherit'
      const move = el('select'); move.setAttribute('aria-label', 'Section for ' + v.title); fillSectionSelect(move, v.section)
      const go = keyed(button('Move', 'ghost', () => act(() => api('videos/' + v.id, { method: 'PATCH', body: JSON.stringify({ section: move.value }) }), 'Moved: ' + v.title), 'Move ' + v.title + ' to the chosen section'), 'move:' + v.id)
      go.disabled = true
      move.onchange = () => { go.disabled = move.value === v.section }
      const del = keyed(button('Delete', 'del', async () => await ask(`Delete "${v.title}" from the library?`) && act(() => api('videos/' + v.id, { method: 'DELETE' }), 'Deleted: ' + v.title), 'Delete ' + v.title), 'del:video:' + v.id)
      ul.append(el('li', {}, el('img', { src: `/thumbs/${v.id}.webp`, alt: '', loading: 'lazy' }),
        el('div', { className: 'grow' }, a, ...tags, el('div', { className: 'c', textContent: `${v.creator} · ${fmt(v.seconds)} · ${v.lang} · ${source(v)} · added ${v.approved}` }), el('div', { className: 'moverow' }, move, go)),
        el('div', { className: 'acts' }, ...buttons, del)))
    }
    list.append(el('h2', { textContent: `${sec.name} (${vids.length})` }), ul)
  }
}

const host = u => { try { return new URL(u).hostname } catch { return u } }
function drawArticles() {
  const list = $('alist'); list.replaceChildren()
  if (!data.articles.length) return list.append(el('p', { className: 'c', textContent: 'No articles yet.' }))
  const q = $('asearch').value
  for (const sec of data.sections) {
    const arts = data.articles.filter(a => a.section === sec.id && matches(q, a.title, a.summary, a.author || '', a.url || ''))
    if (!arts.length) continue
    const ul = el('ul')
    for (const art of arts) {
      const { buttons, tags } = extras('article', art)
      const edit = keyed(button('Edit', 'ghost', () => openArticle(art.id), 'Edit ' + art.title), 'edit:' + art.id)
      const del = button('Delete', 'del', async () => await ask(`Delete the article "${art.title}" and its quiz?`) && act(() => api('articles/' + art.id, { method: 'DELETE' }), 'Deleted: ' + art.title), 'Delete ' + art.title)
      ul.append(el('li', {}, ...(art.thumb_v ? [el('img', { className: 'athumb', src: `/athumbs/${art.id}-${art.thumb_v}.webp`, alt: '', loading: 'lazy' })] : []),
        el('div', { className: 'grow' }, el('b', { textContent: art.title }), ...tags,
        el('div', { className: 'c', textContent: [art.author && 'By ' + art.author, art.summary, art.url ? `${art.minutes} min · link to ${host(art.url)}` : `${art.minutes} min read`, art.lang, 'updated ' + art.updated].filter(Boolean).join(' · ') })),
        el('div', { className: 'acts' }, edit, ...buttons, del)))
    }
    list.append(el('h2', { textContent: `${sec.name} (${arts.length})` }), ul)
  }
}

function drawFeatured() {
  const ul = $('flist'); ul.replaceChildren()
  const list = featured()
  if (!list.length) return ul.append(el('li', { className: 'c', textContent: 'Nothing is featured yet.' }))
  list.forEach((x, i) => {
    const swap = j => { const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; saveFeatured(l, 'Featured order saved.') }
    const up = keyed(button('↑', 'ghost', () => swap(i - 1), 'Move up: ' + x.title), `fup:${x.kind}:${x.id}`); up.disabled = i === 0
    const down = keyed(button('↓', 'ghost', () => swap(i + 1), 'Move down: ' + x.title), `fdown:${x.kind}:${x.id}`); down.disabled = i === list.length - 1
    ul.append(el('li', {}, el('div', { className: 'grow' }, el('b', { textContent: `${i + 1}. ${x.title}` }), el('span', { className: 'tag', textContent: x.kind })),
      el('div', { className: 'acts' }, up, down, button('Remove', 'del', () => saveFeatured(list.filter((_, j) => j !== i), 'Removed from Featured: ' + x.title), 'Remove from Featured: ' + x.title))))
  })
}

// --- sections: edit a draft copy, then save the whole ordered list at once
const slug = (name, taken) => {
  let id = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20)
  if (!/^[a-z][a-z0-9-]{1,}$/.test(id)) id = 's-' + Date.now().toString(36)   // e.g. a Hindi name
  for (let n = 2, base = id; taken.includes(id); n++) id = `${base}-${n}`
  return id
}
function drawSections() {
  const ul = $('secs'); ul.replaceChildren()
  const used = id => data.videos.filter(v => v.section === id).length + data.articles.filter(a => a.section === id).length
  draft.forEach((s, i) => {
    const name = el('input', { value: s.name, maxLength: 40, required: true }); name.setAttribute('aria-label', 'Section name')
    name.oninput = () => { s.name = name.value; dirty() }
    const swap = j => { [draft[i], draft[j]] = [draft[j], draft[i]]; dirty(); drawSections() }
    const up = button('↑', 'ghost', () => swap(i - 1), 'Move up: ' + s.name); up.disabled = i === 0
    const down = button('↓', 'ghost', () => swap(i + 1), 'Move down: ' + s.name); down.disabled = i === draft.length - 1
    const n = used(s.id)
    const rm = button(n ? `${n} items` : 'Remove', n ? 'ghost' : 'del', () => { draft.splice(i, 1); dirty(); drawSections() },
      n ? `${s.name} has ${n} videos or articles; move or delete them to remove it` : 'Remove ' + s.name)
    rm.disabled = n > 0
    ul.append(el('li', {}, name, up, down, rm))
  })
}
$('secadd').onclick = () => {
  const name = $('secname').value.trim()
  if (!name) return $('secname').focus()
  draft.push({ id: slug(name, draft.map(s => s.id)), name }); $('secname').value = ''; dirty(); drawSections()
  say('Press Save sections to publish.')
}
function dirty(on = true) { draftDirty = on; $('secsave').textContent = on ? 'Save sections (unsaved changes)' : 'Save sections' }
$('secsave').onclick = () => act(async () => { await api('sections', { method: 'PUT', body: JSON.stringify(draft) }); dirty(false) }, 'Sections saved.')

// --- add a video
$('look').onclick = async () => {
  if (!$('link').reportValidity()) return
  say('Looking up…'); $('look').disabled = true
  try {
    const v = await api('lookup?link=' + encodeURIComponent($('link').value))
    const file = v.kind === 'file' || v.kind === 'magnet', magnet = v.kind === 'magnet'
    $('title').value = v.title
    $('by').textContent = magnet ? 'A magnet link: the app downloads it from the people sharing it, then plays it. Its details come from you.' : file ? 'A video file or page: its details come from you.' : 'By ' + v.creator
    $('filebits').hidden = !file; $('creator').required = file; $('vfile').required = file
    $('licbox').hidden = !magnet; $('licence').required = magnet
    $('len').value = v.seconds ? fmt(v.seconds) : file && !magnet ? fmt(await fileSeconds(v.url) || 0).replace(/^0:00$/, '') : ''
    $('details').disabled = v.exists
    const site = v.kind === 'vimeo' ? 'Vimeo' : 'YouTube'
    say(v.exists ? 'Already in the library.' : magnet ? 'Type the creator, licence and length, add a picture, then add.' : file ? 'Type the creator, add a picture, check the length, then add.'
      : v.seconds ? 'Check the details, then add.' : `Check the details and type the length (${site} didn't give it).`, v.exists ? 'err' : '')
    if (!v.exists) $(file ? 'creator' : v.seconds ? 'section' : 'len').focus()
  } catch (e) { say(e.message, 'err'); $('details').disabled = true }
  finally { $('look').disabled = false }
}
$('link').oninput = () => { $('details').disabled = true; $('by').textContent = ''; $('filebits').hidden = true; $('licbox').hidden = true; $('vfile').value = ''; vpic = null; showVPic(''); say('') }
// a file's length, read by the browser from the file itself (only its first bytes load); null when it can't play it
const fileSeconds = url => new Promise(done => {
  const v = Object.assign(document.createElement('video'), { preload: 'metadata', muted: true })
  const end = s => { v.removeAttribute('src'); v.load(); done(s) }
  v.onloadedmetadata = () => end(Number.isFinite(v.duration) && v.duration >= 1 ? Math.round(v.duration) : null)
  v.onerror = () => end(null)
  setTimeout(() => end(null), 8000)
  v.src = url
})
// a file link's thumbnail: the admin's picture, cropped to 16:9 and shrunk like an article's
let vpic = null
function showVPic(src) {
  const img = $('vpic'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src)
  img.hidden = !src; img.src = src || ''
}
$('vfile').onchange = async () => {
  const f = $('vfile').files[0]; if (!f) return
  try {
    const b = await shrink(f)
    vpic = b; showVPic(URL.createObjectURL(b)); say('')
  } catch (e) { say(e.message, 'err'); $('vfile').value = ''; vpic = null; showVPic('') }
}
const dataUrl = blob => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = fail; r.readAsDataURL(blob) })
// Enter in the link box looks it up (the form's own submit button is disabled until then, so the browser won't submit)
$('link').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('look').click() } }
$('add').onsubmit = async e => {
  e.preventDefault()
  const [m, s] = $('len').value.split(':').map(Number)
  $('save').disabled = true; say('Adding…')
  try {
    const file = !$('filebits').hidden
    if (file && !vpic) throw new Error('Add a picture for this video')
    const v = await api('videos', { method: 'POST', body: JSON.stringify({ link: $('link').value, title: $('title').value, seconds: m * 60 + s,
      section: $('section').value, lang: $('lang').value, draft: $('vdraft').checked, ...(file ? { creator: $('creator').value, thumb: await dataUrl(vpic) } : {}),
      ...(!$('licbox').hidden ? { licence: $('licence').value } : {}) }) })
    say((v.draft ? 'Saved as a draft: ' : 'Added: ') + v.title, 'ok'); $('add').reset(); $('details').disabled = true; $('by').textContent = ''
    $('filebits').hidden = true; $('licbox').hidden = true; vpic = null; showVPic('')
    await refresh()
  } catch (err) { say(err.message, 'err') }
  finally { $('save').disabled = false }
}

// --- articles
// The same blocks the app shows, drawn as plain DOM (text nodes only: nothing in an article becomes HTML)
function renderArticle(text) {
  const parts = ps => ps.map(p => p.t === 'b' ? el('strong', { textContent: p.v }) : p.t === 'i' ? el('em', { textContent: p.v })
    : p.t === 'a' ? el('a', { href: p.href, target: '_blank', rel: 'noopener noreferrer', textContent: p.v }) : document.createTextNode(p.v))
  return parseArticle(text).map(b => b.t === 'h' ? el('h3', {}, ...parts(b.parts)) : b.t === 'ul' || b.t === 'ol' ? el(b.t, {}, ...b.items.map(i => el('li', { style: `display:list-item;list-style:${b.t === 'ol' ? 'decimal' : 'disc'};margin:0 0 4px 20px` }, ...parts(i)))) : el('p', {}, ...parts(b.parts)))
}
const preview = () => {
  $('aprev').replaceChildren(...renderArticle($('abody').value))
  $('acount').textContent = `${$('abody').value.length} / 20000 characters · about ${readingMinutes($('abody').value)} min read`
}
$('abody').oninput = preview
// text article or link item: a link has a url and minutes instead of text
const isLinkForm = () => $('akind-link').checked
function showKind() {
  const link = isLinkForm()
  $('alinkbits').hidden = $('alinkhelp').hidden = !link; $('atextbits').hidden = link
  $('aurl').required = $('amin').required = link; $('abody').required = !link
}
$('akind-text').onchange = $('akind-link').onchange = showKind
async function openArticle(id) {
  editing = id
  const a = id ? await api('articles/' + id).catch(e => (say(e.message, 'err'), null)) : { title: '', summary: '', body: '', section: '', lang: 'en', url: null, author: null, draft: 0, minutes: null }
  if (!a) return
  $('ahead').textContent = id ? 'Edit article' : 'New article'
  $('atitle').value = a.title; $('asummary').value = a.summary; $('abody').value = a.body; $('alang').value = a.lang
  $('akind-link').checked = !!a.url; $('akind-text').checked = !a.url; $('aurl').value = a.url || ''; $('amin').value = a.url ? a.minutes : ''
  $('aauthor').value = a.author || ''; $('adraft').checked = !!a.draft; showKind()
  fillSectionSelect($('asection'), a.section)
  pic = { blob: null, remove: false }
  showPic(a.thumb_v ? `/athumbs/${a.id}-${a.thumb_v}.webp` : '')
  $('aform').hidden = false; $('anew').hidden = true; preview(); $('atitle').focus()
  savedArticle = articleState()
}
const closeArticle = () => { $('aform').hidden = true; $('anew').hidden = false; $('aform').reset(); showKind(); editing = null; savedArticle = ''; showPic('') }

// --- the article's picture: cropped to 16:9 and resized here, uploaded after the article is saved
let pic = { blob: null, remove: false }
function showPic(src) {
  const img = $('apic'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src)
  img.hidden = !src; img.src = src || ''; $('apicdel').hidden = !src
}
// Any photo becomes a wide 16:9 picture: cropped to the middle, resized, and saved smaller until it fits MAX_PIC
const MAX_PIC = 500 * 1024
const shrink = (file, W = 1280, H = 720) => new Promise((done, fail) => {
  const img = new Image(), url = URL.createObjectURL(file)
  img.onload = () => {
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const w = W / s, h = H / s
    c.getContext('2d').drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, W, H)
    URL.revokeObjectURL(url)
    // WebP where the browser can make it, JPEG otherwise (Safari draws WebP but can't encode it); lower quality until it fits
    const blob = (type, q) => new Promise(r => c.toBlob(r, type, q))
    ;(async () => {
      for (const q of [0.82, 0.7, 0.58, 0.45]) {
        let b = await blob('image/webp', q)
        if (b?.type !== 'image/webp') b = await blob('image/jpeg', q)
        if (!b) return fail(new Error('Could not read that picture'))
        if (b.size <= MAX_PIC) return done(b)
      }
      fail(new Error('That picture is still over 500 KB after resizing; try another one'))
    })()
  }
  img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('Could not read that picture')) }
  img.src = url
})
$('afile').onchange = async () => {
  const f = $('afile').files[0]; if (!f) return
  try {
    const b = await shrink(f)
    pic = { blob: b, remove: false }; showPic(URL.createObjectURL(b)); say('')
  } catch (e) { say(e.message, 'err'); $('afile').value = '' }
}
$('apicdel').onclick = () => { pic = { blob: null, remove: true }; $('afile').value = ''; showPic('') }
$('anew').onclick = () => openArticle(null)
$('acancel').onclick = async () => { if (articleState() !== savedArticle && !await ask('Discard the changes to this article?', 'Discard')) return; closeArticle() }
$('aform').onsubmit = async e => {
  e.preventDefault()
  const link = isLinkForm()
  const body = JSON.stringify({ title: $('atitle').value, summary: $('asummary').value, section: $('asection').value, lang: $('alang').value,
    author: $('aauthor').value, draft: $('adraft').checked, ...(link ? { url: $('aurl').value.trim(), minutes: Number($('amin').value) } : { body: $('abody').value }) })
  $('asave').disabled = true
  try {
    const isNew = !editing
    if (isNew) { editing = (await api('articles', { method: 'POST', body })).id; $('ahead').textContent = 'Edit article' }
    else await api('articles/' + editing, { method: 'PUT', body })
    const id = editing
    if (pic.blob) await api(`articles/${id}/thumb`, { method: 'PUT', body: pic.blob, type: pic.blob.type })
    else if (pic.remove && editing) await api(`articles/${id}/thumb`, { method: 'DELETE' })
    const title = $('atitle').value, draft = $('adraft').checked; closeArticle(); await refresh(); say((draft ? 'Saved as a draft: ' : isNew ? 'Added: ' : 'Saved: ') + title, 'ok')
  } catch (err) { say(err.message, 'err') }
  finally { $('asave').disabled = false }
}

// --- quizzes: 4-5 questions, 4 choices each, one right answer
let quizFor = null
function questionBox(q, n, total) {
  const box = el('fieldset', { className: 'q' }, el('legend', { textContent: `Question ${n + 1}` }))
  box.append(el('label', {}, 'Question', el('input', { className: 'qq', maxLength: 200, value: q.q ?? '' })))
  const group = 'right-' + n + '-' + Math.random().toString(36).slice(2, 6)
  for (let c = 0; c < 4; c++) {
    const radio = el('input', { type: 'radio', name: group, checked: q.answer === c, value: String(c) }); radio.setAttribute('aria-label', `Choice ${c + 1} is the right answer`)
    const text = el('input', { type: 'text', className: 'qc', maxLength: 120, value: q.choices?.[c] ?? '', placeholder: `Choice ${c + 1}` }); text.setAttribute('aria-label', `Choice ${c + 1}`)
    box.append(el('div', { className: 'choice' }, radio, text))
  }
  box.append(el('p', { className: 'c', style: 'margin:0', textContent: 'Tick the right answer.' }))
  box.append(el('label', {}, 'Why (optional, shown after answering)', el('input', { className: 'qe', maxLength: 200, value: q.explain ?? '' })))
  if (total > 4) box.append(button('Remove this question', 'del', () => { const qs = readQuiz(); qs.splice(n, 1); drawQuiz(qs) }, `Remove question ${n + 1}`))
  return box
}
const drawQuiz = qs => { $('qbody').replaceChildren(...qs.map((q, n) => questionBox(q, n, qs.length))); $('qadd').disabled = qs.length >= 5 }
const readQuiz = () => [...$('qbody').querySelectorAll('fieldset.q')].map(f => {
  const checked = f.querySelector('input[type=radio]:checked')
  return { q: f.querySelector('.qq').value, choices: [...f.querySelectorAll('.qc')].map(i => i.value), answer: checked ? Number(checked.value) : -1, explain: f.querySelector('.qe').value }
})
async function openQuiz(kind, item) {
  quizFor = { kind, item }
  $('qitem').textContent = `${kind === 'video' ? 'Video' : 'Article'}: ${item.title}`
  say('', '', 'qmsg')
  let questions
  try { ({ questions } = await api(`quizzes/${kind}/${item.id}`)) } catch (e) { return say(e.message, 'err') }
  drawQuiz(questions ?? [{}, {}, {}, {}])
  $('qdel').hidden = !questions
  $('quiz').showModal()
  savedQuiz = JSON.stringify(readQuiz())
}
let savedQuiz = ''
$('qadd').onclick = () => { const qs = readQuiz(); if (qs.length < 5) drawQuiz([...qs, {}]) }
const closeQuiz = async () => { if (JSON.stringify(readQuiz()) !== savedQuiz && !await ask('Discard the changes to this quiz?', 'Discard')) return; $('quiz').close() }
$('qclose').onclick = closeQuiz
$('quiz').oncancel = e => { e.preventDefault(); closeQuiz() }
$('qsave').onclick = async () => {
  const { kind, item } = quizFor
  try {
    await api(`quizzes/${kind}/${item.id}`, { method: 'PUT', body: JSON.stringify({ questions: readQuiz() }) })
    $('quiz').close(); await refresh(); say('Quiz saved: ' + item.title, 'ok'); document.querySelector(`[data-k="quiz:${kind}:${item.id}"]`)?.focus()
  } catch (e) {
    const errs = e.message.split('; ')   // the server lists every problem; show the first few
    say(errs.slice(0, 3).join('. ') + (errs.length > 3 ? `. And ${errs.length - 3} more.` : ''), 'err', 'qmsg')
  }
}
$('qdel').onclick = async () => {
  const { kind, item } = quizFor
  if (!await ask(`Remove the quiz from "${item.title}"?`, 'Remove quiz')) return
  try { await api(`quizzes/${kind}/${item.id}`, { method: 'DELETE' }); $('quiz').close(); await refresh(); say('Quiz removed: ' + item.title, 'ok') }
  catch (e) { say(e.message, 'err', 'qmsg') }
}

// --- settings
$('sform').onsubmit = e => { e.preventDefault(); act(() => api('settings', { method: 'PUT', body: JSON.stringify({ name: $('lname').value }) }), 'Name saved.') }

// in-page confirm instead of the browser's confirm(): styled, and the page is not blocked
function ask(text, yes = 'Delete') {
  $('askq').textContent = text; $('askyes').textContent = yes
  return new Promise(done => {
    const end = v => { $('ask').close(); done(v) }
    $('askyes').onclick = () => end(true); $('askno').onclick = () => end(false)
    $('ask').oncancel = e => { e.preventDefault(); end(false) }
    $('ask').showModal(); $('askno').focus()   // the safe choice has focus
  })
}

// an open article with changes: the browser asks before the page is closed or reloaded
let savedArticle = ''
const articleState = () => $('aform').hidden ? '' : JSON.stringify([...$('aform').elements].map(e => e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value))
addEventListener('beforeunload', e => { if ((articleState() && articleState() !== savedArticle) || draftDirty) e.preventDefault() })

refresh().catch(e => say(e.message, 'err'))
