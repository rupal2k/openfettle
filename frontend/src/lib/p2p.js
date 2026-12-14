// Plays a magnet video inside the app with WebTorrent (MIT, src/vendor/webtorrent). In a WebView it can only reach
// peers over WebRTC (through wss:// trackers) and web seeds (ws= in the link), never the DHT or plain TCP peers,
// so a magnet plays only when someone shares it that way. Peers see this phone's connection address while it loads.
// shortcut: fetches the whole file, then plays it from memory; stream through WebTorrent's service worker if long videos come.
const VIDEO = /\.(mp4|m4v|webm|mov)$/i
export const MAX_BYTES = 500 * 1024 * 1024
const WAIT = 60e3   // no metadata within this: nobody is sharing it right now

// The largest video file in the torrent, as a blob: URL. onProgress(fraction 0-1, peers).
// Throws Error whose message is a code: 'none' (nobody sharing), 'novideo', 'big', 'fail' (the sheet words them).
export async function loadMagnet(magnet, { onProgress = () => {}, signal } = {}) {
  const { default: WebTorrent } = await import('../vendor/webtorrent/webtorrent.min.js')
  const client = new WebTorrent({ dht: false, lsd: false, natUpnp: false, natPmp: false })
  const stop = () => client.destroy()
  signal?.addEventListener('abort', stop)
  try {
    const torrent = await new Promise((done, fail) => {
      const timer = setTimeout(() => fail(new Error('none')), WAIT)
      client.on('error', () => { clearTimeout(timer); fail(new Error('fail')) })
      client.add(magnet, { destroyStoreOnDestroy: true }, t => { clearTimeout(timer); done(t) })
    })
    const file = torrent.files.filter(f => VIDEO.test(f.name)).sort((a, b) => b.length - a.length)[0]
    if (!file) throw new Error('novideo')
    if (file.length > MAX_BYTES) throw new Error('big')
    for (const f of torrent.files) f === file ? f.select() : f.deselect()
    const tick = () => onProgress(file.progress, torrent.numPeers)
    torrent.on('download', tick); tick()
    const blob = await file.blob()
    // the video is in memory now: leave the swarm at once, so this phone stops sharing and its address stops showing
    torrent.off('download', tick); stop()
    const url = URL.createObjectURL(blob)
    return { url, name: file.name, close: () => URL.revokeObjectURL(url) }
  } catch (e) { stop(); throw new Error(['none', 'novideo', 'big'].includes(e?.message) ? e.message : 'fail') }
}
