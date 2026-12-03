import { describe, it, expect } from 'vitest'
import { onClearDrafts, clearDrafts } from './drafts.js'

describe('form drafts (re-audit N2)', () => {
  it('every registered draft is cleared at once', () => {
    let a = 'typed', b = { x: 1 }
    onClearDrafts(() => { a = null }); onClearDrafts(() => { b = {} })
    clearDrafts()
    expect([a, b]).toEqual([null, {}])
  })
})
