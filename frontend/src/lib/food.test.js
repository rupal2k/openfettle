import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('./mobile.js', () => ({ MOBILE: true }))
vi.mock('./api.js', () => ({ api: vi.fn() }))
import { lookupBarcode, searchFoods } from './food.js'

const CODE = '3017620422003'
const product = { code: CODE, product_name: 'Spread', nutriments: { 'energy-kcal_100g': 539 } }
const res = (status, body) => ({ ok: status < 400, status, json: async () => body })
const stall = () => new Promise(() => {})
let fetchFn
beforeEach(() => { vi.useFakeTimers(); fetchFn = vi.fn(); vi.stubGlobal('fetch', fetchFn) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('a stalled first try is retried and the food is found', async () => {
  fetchFn.mockImplementationOnce(stall).mockResolvedValueOnce(res(200, { status: 1, product }))
  const p = lookupBarcode(CODE)
  await vi.advanceTimersByTimeAsync(8000)
  expect((await p).name).toBe('Spread')
})

it('two stalls end in a network error, for search and barcode', async () => {
  fetchFn.mockImplementation(stall)
  const both = Promise.all([expect(searchFoods('rice')).rejects.toThrow(/network/), expect(lookupBarcode(CODE)).rejects.toThrow(/network/)])
  await vi.advanceTimersByTimeAsync(16000)
  await both
  expect(fetchFn).toHaveBeenCalledTimes(4)
})

it('a server error is retried once and is not reported as an unknown food', async () => {
  fetchFn.mockResolvedValue(res(503))
  await expect(lookupBarcode(CODE)).rejects.toThrow('503')
  expect(fetchFn).toHaveBeenCalledTimes(2)
})

it('a rate limit is not retried', async () => {
  fetchFn.mockResolvedValue(res(429))
  await expect(searchFoods('rice')).rejects.toThrow('429')
  expect(fetchFn).toHaveBeenCalledTimes(1)
})

it('an unknown code is null, whether 404 or status 0', async () => {
  fetchFn.mockResolvedValueOnce(res(404)).mockResolvedValueOnce(res(200, { status: 0 }))
  expect(await lookupBarcode(CODE)).toBe(null)
  expect(await lookupBarcode(CODE)).toBe(null)
})
