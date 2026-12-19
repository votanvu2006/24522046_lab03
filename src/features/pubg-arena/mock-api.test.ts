import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { ClaimApiError, MockPubgApi } from './mock-api'
import type { PubgCrateDrop } from './types'

const NOW = 1_800_000_000_000

function createDrop(
  overrides: Partial<PubgCrateDrop> = {},
): PubgCrateDrop {
  return {
    id: 'test-drop',
    title: 'Test crate',
    priceVnd: 250_000,
    remainingStock: 2,
    dropOpensMs: NOW - 1_000,
    dropClosesMs: NOW + 60_000,
    ...overrides,
  }
}

describe('MockPubgApi claims', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)

    // The mock API uses window timers; Vitest runs these tests in Node.
    vi.stubGlobal('window', globalThis)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('deducts one item after a successful claim', async () => {
    const api = new MockPubgApi([createDrop()])

    const result = api.claim(
      'test-drop',
      'success',
      new AbortController().signal,
    )

    await vi.advanceTimersByTimeAsync(900)

    await expect(result).resolves.toEqual({
      remainingStock: 1,
    })
  })

  it('rejects simulated conflicts without consuming stock', async () => {
    const api = new MockPubgApi([createDrop()])

    const conflict = api
      .claim(
        'test-drop',
        'conflict',
        new AbortController().signal,
      )
      .catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(900)

    const error = await conflict

    expect(error).toBeInstanceOf(ClaimApiError)
    expect(error).toMatchObject({ status: 409 })

    const success = api.claim(
      'test-drop',
      'success',
      new AbortController().signal,
    )

    await vi.advanceTimersByTimeAsync(900)

    await expect(success).resolves.toEqual({
      remainingStock: 1,
    })
  })

  it('allows only one winner when two requests claim the last item', async () => {
    const api = new MockPubgApi([
      createDrop({ remainingStock: 1 }),
    ])

    const results = Promise.allSettled([
      api.claim(
        'test-drop',
        'success',
        new AbortController().signal,
      ),
      api.claim(
        'test-drop',
        'success',
        new AbortController().signal,
      ),
    ])

    await vi.advanceTimersByTimeAsync(900)

    const settled = await results

    expect(
      settled.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1)

    expect(
      settled.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1)

    const rejected = settled.find(
      (result) => result.status === 'rejected',
    )

    if (rejected?.status === 'rejected') {
      expect(rejected.reason).toMatchObject({ status: 409 })
    }
  })

  it('checks expiry when the request completes', async () => {
    const api = new MockPubgApi([
      createDrop({ dropClosesMs: NOW + 500 }),
    ])

    const result = api
      .claim(
        'test-drop',
        'success',
        new AbortController().signal,
      )
      .catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(900)

    expect(await result).toMatchObject({ status: 409 })
  })

  it('aborts pending requests without consuming stock', async () => {
    const api = new MockPubgApi([createDrop()])
    const controller = new AbortController()

    const cancelled = api
      .claim('test-drop', 'success', controller.signal)
      .catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(100)
    controller.abort()

    expect(await cancelled).toMatchObject({
      name: 'AbortError',
    })

    expect(vi.getTimerCount()).toBe(0)

    const success = api.claim(
      'test-drop',
      'success',
      new AbortController().signal,
    )

    await vi.advanceTimersByTimeAsync(900)

    await expect(success).resolves.toEqual({
      remainingStock: 1,
    })
  })

  it('rejects claims before opening', async () => {
    const api = new MockPubgApi([
      createDrop({ dropOpensMs: NOW + 10_000 }),
    ])

    const result = api
      .claim(
        'test-drop',
        'success',
        new AbortController().signal,
      )
      .catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(900)

    expect(await result).toMatchObject({ status: 409 })
  })
})