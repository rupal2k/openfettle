import { describe, it, expect } from 'vitest'
import { parseArticle, inline, readingMinutes } from './articleText.js'

describe('parseArticle', () => {
  it('reads headings, paragraphs and lists', () => {
    const b = parseArticle('## Why protein\n\nIt helps you **recover**.\nSecond line.\n\n- eggs\n- *dal*\n\nDone.')
    expect(b.map(x => x.t)).toEqual(['h', 'p', 'ul', 'p'])
    expect(b[1].parts).toEqual([{ t: 'text', v: 'It helps you ' }, { t: 'b', v: 'recover' }, { t: 'text', v: '. Second line.' }])
    expect(b[2].items).toEqual([[{ t: 'text', v: 'eggs' }], [{ t: 'i', v: 'dal' }]])
  })
  it('splits a paragraph from a list that follows it without a blank line', () => {
    expect(parseArticle('Shopping list:\n- oats\n- milk\nThat is all.').map(x => x.t)).toEqual(['p', 'ul', 'p'])
  })
  it('makes links only for https addresses', () => {
    expect(inline('[NHS](https://www.nhs.uk/live-well/)')).toEqual([{ t: 'a', v: 'NHS', href: 'https://www.nhs.uk/live-well/' }])
    for (const s of ['[x](javascript:alert(1))', '[x](http://insecure.example)', '[x](data:text/html,hi)', '[x]( https://a.b)'])
      expect(inline(s).every(p => p.t === 'text'), s).toBe(true)
  })
  it('keeps anything else as plain text', () => {
    const b = parseArticle('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n# not a heading\n\n**unclosed')
    expect(b.every(x => x.t === 'p' && x.parts.every(p => p.t === 'text'))).toBe(true)
    expect(b[0].parts[0].v).toBe('<script>alert(1)</script>')
  })
  it('copes with empty, odd line endings and huge input', () => {
    expect(parseArticle('')).toEqual([]); expect(parseArticle(null)).toEqual([])
    expect(parseArticle('a\r\n\r\nb').length).toBe(2)
    expect(parseArticle('*'.repeat(50000) + '[a](https://x.y)'.repeat(2000)).length).toBe(1)
  })
  it('works out reading time', () => {
    expect(readingMinutes('')).toBe(1); expect(readingMinutes('word '.repeat(1000))).toBe(5)
  })
  it('reads numbered steps as an ordered list, separate from bullets', () => {
    expect(parseArticle('1. Soak\n2. Cook\n\n- salt\n- oil\n\n3) Serve')).toEqual([
      { t: 'ol', items: [[{ t: 'text', v: 'Soak' }], [{ t: 'text', v: 'Cook' }]] },
      { t: 'ul', items: [[{ t: 'text', v: 'salt' }], [{ t: 'text', v: 'oil' }]] },
      { t: 'ol', items: [[{ t: 'text', v: 'Serve' }]] }])
    expect(parseArticle('2026 was a year')).toEqual([{ t: 'p', parts: [{ t: 'text', v: '2026 was a year' }] }])
  })
})
