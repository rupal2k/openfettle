// Article text -> blocks, for the app's reader and the library admin's preview (library/public/admin/articletext.js
// is a byte-for-byte copy; library/src/lib.test.js checks they match). It only knows this small format:
//   ## Heading · a blank line between paragraphs · "- " list items · "1. " numbered steps · **bold** · *italic* · [text](https://link)
// Everything else stays plain text, so an article can never run code or load anything by itself.
// Blocks: { t: 'h', parts } · { t: 'p', parts } · { t: 'ul' | 'ol', items: [parts] }
// Parts:  { t: 'text' | 'b' | 'i', v } · { t: 'a', v, href } (https only)
const INLINE = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\]\n]{1,200})\]\((https:\/\/[^\s()<>"']{1,500})\)/g

export function inline(s) {
  const parts = []
  let last = 0
  for (const m of s.matchAll(INLINE)) {
    if (m.index > last) parts.push({ t: 'text', v: s.slice(last, m.index) })
    parts.push(m[1] ? { t: 'b', v: m[1] } : m[2] ? { t: 'i', v: m[2] } : { t: 'a', v: m[3], href: m[4] })
    last = m.index + m[0].length
  }
  if (last < s.length) parts.push({ t: 'text', v: s.slice(last) })
  return parts
}

export function parseArticle(text) {
  const blocks = []
  for (const chunk of String(text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean)
    if (!lines.length) continue
    let para = []
    const flush = () => { if (para.length) blocks.push({ t: 'p', parts: inline(para.join(' ')) }); para = [] }
    for (const line of lines) {
      if (line.startsWith('## ')) { flush(); blocks.push({ t: 'h', parts: inline(line.slice(3).trim()) }) }
      else if (/^([-*]|\d{1,2}[.)]) /.test(line)) {
        flush()
        const t = /^\d/.test(line) ? 'ol' : 'ul'
        const prev = blocks[blocks.length - 1]
        const item = inline(line.replace(/^([-*]|\d{1,2}[.)]) /, '').trim())
        if (prev?.t === t && prev.open) prev.items.push(item)
        else blocks.push({ t, items: [item], open: true })
      } else {
        if (blocks[blocks.length - 1]?.open) blocks[blocks.length - 1].open = false
        para.push(line)
      }
    }
    flush()
    for (const b of blocks) delete b.open
  }
  return blocks
}

// Reading time in whole minutes (about 200 words a minute), at least 1
export const readingMinutes = text => Math.max(1, Math.round(String(text ?? '').split(/\s+/).filter(Boolean).length / 200))
