import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const play = vi.fn(() => Promise.resolve())
vi.mock('@capacitor/core', () => ({ registerPlugin: name => (name === 'Vibrate' ? { play } : {}) }))
const { vibrate } = await import('./sound.js')
const platform = p => { globalThis.Capacitor = { getPlatform: () => p } }

describe('vibrate', () => {
  beforeEach(() => { play.mockClear() })
  afterEach(() => { delete globalThis.Capacitor; delete navigator.vibrate })

  it('uses navigator.vibrate on Android', () => {
    platform('android'); navigator.vibrate = vi.fn()
    vibrate([200, 100, 200])
    expect(navigator.vibrate).toHaveBeenCalledWith([200, 100, 200])
    expect(play).not.toHaveBeenCalled()
  })

  it('on iOS plays the pattern through the Vibrate plugin, even if navigator.vibrate were defined', async () => {
    platform('ios'); navigator.vibrate = vi.fn()
    vibrate([200, 100, 200])
    vibrate(30)
    vibrate(0)
    await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(3))
    expect(play.mock.calls.map(c => c[0])).toEqual([{ pattern: [200, 100, 200] }, { pattern: [30] }, { pattern: [0] }])
    expect(navigator.vibrate).not.toHaveBeenCalled()
  })

  it('does nothing in a browser without navigator.vibrate', async () => {
    vibrate(30)
    await new Promise(r => setTimeout(r, 20))
    expect(play).not.toHaveBeenCalled()
  })
})
