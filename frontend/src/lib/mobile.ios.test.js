import { describe, it, expect, vi } from 'vitest'

// The mobile build on iOS: MOBILE and ANDROID are fixed when lib/mobile.js is imported.
vi.stubEnv('VITE_MOBILE', '1')
globalThis.Capacitor = { getPlatform: () => 'ios' }
const calls = []
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Temporary: 'TEMPORARY', External: 'EXTERNAL', Cache: 'CACHE' },
  Filesystem: {
    readdir: async ({ directory }) => ({ files: directory === 'TEMPORARY' ? [{ name: 'WKFileUploadPanel-1', type: 'directory' }, { name: 'IMG_0001.jpeg', type: 'file' }] : [] }),
    rmdir: async o => { calls.push(['rmdir', o]) },
    deleteFile: async o => { calls.push(['deleteFile', o]) },
  },
}))
const { clearCaptures } = await import('./mobile.js')

describe('clearCaptures on iOS', () => {
  it('removes the photos WebKit copied into tmp/ (folders recursively), not Android paths', async () => {
    await clearCaptures()
    expect(calls).toEqual([
      ['rmdir', { path: 'WKFileUploadPanel-1', directory: 'TEMPORARY', recursive: true }],
      ['deleteFile', { path: 'IMG_0001.jpeg', directory: 'TEMPORARY' }],
    ])
  })
})
