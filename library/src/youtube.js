// What the admin API asks YouTube when a video is added. The app itself never contacts YouTube for the list.
const watch = id => 'https://www.youtube.com/watch?v=' + id

// { title, creator, channel, seconds|null } or null when YouTube has no shareable video with this id
export async function lookup(id) {
  const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(watch(id)))
  if (!r.ok) return null
  const o = await r.json()
  const channel = String(o.author_url ?? '').replace(/^http:/, 'https:')
  return { title: String(o.title ?? '').slice(0, 140), creator: String(o.author_name ?? ''), channel, seconds: await duration(id) }
}

// shortcut: reads the length from the watch page, which YouTube may change or block; the form then asks for it by hand
async function duration(id) {
  try {
    const r = await fetch(watch(id), { headers: { 'Accept-Language': 'en' } })
    const m = (await r.text()).match(/"lengthSeconds":"(\d+)"/)
    return m ? Number(m[1]) : null
  } catch { return null }
}

// 320x180 JPEG, or null
export async function thumbnail(id) {
  const r = await fetch(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`)
  return r.ok && (r.headers.get('content-type') ?? '').startsWith('image/') ? new Uint8Array(await r.arrayBuffer()) : null
}
