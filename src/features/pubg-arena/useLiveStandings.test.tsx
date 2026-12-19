// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { demoStandings } from './leaderboard-data'
import { useLiveStandings } from './useLiveStandings'

const NOW = 1_800_000_000_000

describe('Live standings simulation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('updates scores after five seconds without mutating seed data', () => {
    const original = demoStandings.map((squad) => ({ ...squad }))
    const { result } = renderHook(() => useLiveStandings())

    expect(result.current.tick).toBe(0)

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(result.current.tick).toBe(1)
    expect(result.current.standings[0].killPts).toBe(
      original[0].killPts + 1,
    )
    expect(demoStandings).toEqual(original)
  })

  it('catches up immediately when returning to a visible tab', () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(
      'visible',
    )

    const { result } = renderHook(() => useLiveStandings())

    act(() => {
      vi.setSystemTime(NOW + 25_000)
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(result.current.tick).toBe(5)
  })

  it('removes its timer on unmount', () => {
    const { unmount } = renderHook(() => useLiveStandings())

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})