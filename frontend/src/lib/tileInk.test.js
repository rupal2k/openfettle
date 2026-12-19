import { describe, it, expect } from 'vitest'
import { tileInk } from './format.js'

describe('tileInk', () => {
  it('picks the text colour with the higher contrast', () => {
    expect(tileInk('rgb(255, 69, 58)')).toBe('#0c0e12')   // red: white is 3.4:1, black 6:1
    expect(tileInk('rgb(10, 132, 255)')).toBe('#0c0e12')  // sky
    expect(tileInk('rgb(163, 230, 53)')).toBe('#0c0e12')  // lime
    expect(tileInk('rgb(13, 110, 99)')).toBe('#fff')       // deep teal
    expect(tileInk('rgb(0, 0, 0)')).toBe('#fff')
  })
})
