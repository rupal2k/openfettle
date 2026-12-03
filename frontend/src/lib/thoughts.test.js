import { describe, it, expect } from 'vitest'
import { cleanThought, cleanThoughts, mergeThoughts, TRAPS } from './thoughts.js'

const r = (id, at, extra = {}) => ({ id, d: '2026-12-04', at, thought: 'I will fail', ...extra })

describe('thought records', () => {
  it('keeps a record with a thought; drops one without, or with a bad date', () => {
    expect(cleanThought(r('a', 1))).toMatchObject({ id: 'a', thought: 'I will fail', before: null, traps: [] })
    expect(cleanThought(r('a', 1, { thought: '  ' }))).toBeNull()
    expect(cleanThought(r('a', 1, { d: '2026-02-30' }))).toBeNull()
  })
  it('cleans untrusted fields: levels 0-10, known traps, text capped', () => {
    const c = cleanThought(r('a', 1, { before: 11, after: 3, traps: ['labelling', 'labelling', 'nope'], balanced: 'x'.repeat(5000) }))
    expect([c.before, c.after, c.traps, c.balanced.length]).toEqual([null, 3, ['labelling'], 1000])
    expect(TRAPS).toHaveLength(8)
  })
  it('sync: union by id, a deletion on either device wins', () => {
    const m = mergeThoughts([r('a', 1), r('b', 2)], [r('b', 2), r('c', 3)], ['c'], ['a'])
    expect(m.map(x => x.id)).toEqual(['b'])
    expect(cleanThoughts([r('x', 2), r('x', 2)])).toHaveLength(1)
  })
})

describe('thought records: audit fixes', () => {
  it('two id-less records from the same day stay apart (M4)', () => {
    const out = cleanThoughts([{ d: '2026-12-01', thought: 'x' }, { d: '2026-12-01', thought: 'y' }])
    expect(out).toHaveLength(2)
    expect(out[0].id).not.toBe(out[1].id)
    expect(cleanThought({ d: '2026-12-01', thought: 'x' }).id).toBe(cleanThought({ d: '2026-12-01', thought: 'x' }).id)   // stable across imports
  })
  it('keeps far more deletions than records, so old ones never come back (L1)', () => {
    const gone = Array.from({ length: 301 }, (_, i) => 'tr-' + i)
    expect(mergeThoughts([], [{ id: 'tr-0', d: '2026-12-01', at: 1, thought: 'x' }], gone, [])).toHaveLength(0)
  })
})

describe('id-less import ids use every text field (re-audit N9)', () => {
  it('same day and thought, different situation: two records', () => {
    expect(cleanThoughts([{ d: '2026-12-01', thought: 'x', situation: 'a' }, { d: '2026-12-01', thought: 'x', situation: 'b' }])).toHaveLength(2)
  })
})
