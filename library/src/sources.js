// Where a video can come from: YouTube, Vimeo, any other https link (a file on an R2 bucket, say), or a magnet
// link (BitTorrent), which the app hands to whatever torrent app the phone has; OpenFettle never joins the swarm.
// The id is what the list, thumbnails and quizzes key on: YouTube keeps its own 11-character id, so the
// 1.13 app (which only knows those) still reads the list and skips the other kinds.
import { lookup as ytLookup, thumbnail as ytThumb } from './youtube.js'
import { youtubeId } from './lib.js'

const MAX_URL = 500, MAX_MAGNET = 2000
const sha12 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
  .map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12)

// { kind, id, url } for a link, or null when it is not a usable https link
export async function parseLink(s) {
  s = String(s ?? '').trim()
  const yt = youtubeId(s)
  if (yt) return { kind: 'youtube', id: yt, url: null }
  if (/^magnet:\?/i.test(s)) {
    // only the info hash names the video (40 hex or 32 base32); the name and trackers ride along in the link
    const q = new URLSearchParams(s.slice(8))
    const xt = q.getAll('xt').map(x => x.match(/^urn:btih:([a-f0-9]{40}|[a-z2-7]{32})$/i)?.[1]).find(Boolean)
    if (!xt || s.length > MAX_MAGNET || /[\s<>"]/.test(s)) return null
    return { kind: 'magnet', id: 'magnet-' + await sha12(xt.toLowerCase()), url: s, name: q.get('dn') ?? '' }
  }
  let u
  try { u = new URL(s) } catch { return null }
  if (u.protocol !== 'https:' || s.length > MAX_URL || u.username || u.password) return null
  const host = u.hostname.replace(/^www\./, '')
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    // vimeo.com/123, vimeo.com/123/hash (unlisted), vimeo.com/channels/x/123, player.vimeo.com/video/123?h=hash
    const parts = u.pathname.split('/').filter(Boolean)
    const i = parts.findIndex(p => /^\d{1,12}$/.test(p))
    if (i < 0) return null
    const hash = u.searchParams.get('h') ?? (/^[a-f0-9]{6,20}$/.test(parts[i + 1] ?? '') ? parts[i + 1] : null)
    return { kind: 'vimeo', id: 'vimeo-' + parts[i], url: `https://vimeo.com/${parts[i]}${hash ? '/' + hash : ''}` }
  }
  if (host === 'youtube.com' || host === 'youtu.be' || host.endsWith('.youtube.com')) return null   // a YouTube page that isn't a video
  return { kind: 'file', id: 'file-' + await sha12(u.href), url: u.href }
}

// What the link's own site says: { title, creator, channel, seconds|null }, or null when it has no such video.
// A file link has nothing to ask, so its details come from the admin form.
export async function lookup(src) {
  if (src.kind === 'youtube') return ytLookup(src.id)
  if (src.kind === 'vimeo') {
    const r = await fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent(src.url))
    if (!r.ok) return null
    const o = await r.json()
    const channel = /^https:\/\/vimeo\.com\//.test(o.author_url ?? '') ? o.author_url : src.url
    return { title: String(o.title ?? '').slice(0, 140), creator: String(o.author_name ?? ''), channel,
      seconds: Number.isInteger(o.duration) && o.duration > 0 ? o.duration : null, thumb: o.thumbnail_url }
  }
  if (src.kind === 'magnet') return { title: src.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[._]+/g, ' ').trim().slice(0, 140), creator: '', channel: '', seconds: null }
  return { title: decodeURIComponent(new URL(src.url).pathname.split('/').pop() || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[-_]+/g, ' ').trim().slice(0, 140),
    creator: '', channel: src.url, seconds: null }
}

// The thumbnail's bytes for YouTube and Vimeo, or null. Files bring their own picture from the admin.
export async function thumbnail(src, info) {
  if (src.kind === 'youtube') return ytThumb(src.id)
  if (src.kind !== 'vimeo' || !/^https:\/\/i\.vimeocdn\.com\//.test(info?.thumb ?? '')) return null
  const r = await fetch(info.thumb)
  if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) return null
  const b = new Uint8Array(await r.arrayBuffer())
  return b.length <= 200 * 1024 ? b : null
}
