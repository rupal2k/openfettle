import { describe, it, expect } from 'vitest'
import { keyboardOpen, scrollNeeded } from './keyboard.js'

describe('keyboardOpen', () => {
  it('iPhone 11: closed, open, and at any text-size zoom', () => {
    expect(keyboardOpen({ height: 896, scale: 1 }, 896)).toBe(false)
    expect(keyboardOpen({ height: 481, scale: 1 }, 896)).toBe(true)
    expect(keyboardOpen({ height: 689, scale: 1.3 }, 896)).toBe(false)   // Larger Text, no keyboard
    expect(keyboardOpen({ height: 437, scale: 1.1 }, 896)).toBe(true)
  })
})

describe('scrollNeeded', () => {
  it('does not move while the text box is in view', () => expect(scrollNeeded(346, 481, null)).toBe(0))
  it('scrolls just enough to clear the keyboard', () => expect(scrollNeeded(499, 481, null)).toBe(30))
  it('or the tab bar, when it is showing', () => expect(scrollNeeded(850, 896, 804)).toBe(58))
})
