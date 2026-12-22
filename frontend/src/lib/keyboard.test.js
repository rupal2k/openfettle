import { describe, it, expect } from 'vitest'
import { nextKeyboard, scrollNeeded } from './keyboard.js'

const run = (...steps) => steps.reduce((s, [h, editing = false, w = 414]) => nextKeyboard(s, { w, h, editing }), null).open

describe('nextKeyboard', () => {
  it('iPhone 11 and Android: opens while typing, closes with the keyboard', () => {
    expect(run([896], [481, true])).toBe(true)
    expect(run([896], [481, true], [896, true])).toBe(false)
    expect(run([780, false, 360], [438, true, 360])).toBe(true)
  })
  it('stays open when Send takes the focus for a moment', () => expect(run([896], [481, true], [481, false])).toBe(true))
  it('a split-screen window is not a keyboard, and typing in it still works', () => {
    expect(run([780], [380])).toBe(false)
    expect(run([780], [380], [180, true])).toBe(true)
    expect(run([780], [380], [180, true], [380, true])).toBe(false)
  })
  it('rotating with a text field focused is not a keyboard', () => expect(run([780, true, 360], [320, true, 800])).toBe(false))
  it('a toolbar-sized change is not a keyboard', () => expect(run([780], [700, true])).toBe(false))
})

describe('scrollNeeded', () => {
  it('does not move while the text box is in view', () => expect(scrollNeeded(346, 481, null)).toBe(0))
  it('scrolls just enough to clear the keyboard', () => expect(scrollNeeded(499, 481, null)).toBe(30))
  it('or the tab bar, when it is showing', () => expect(scrollNeeded(850, 896, 804)).toBe(58))
})
