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
import { usePubgAirdropTimer } from './usePubgAirdropTimer'

const NOW = 1_800_000_000_000

describe('usePubgAirdropTimer', () => {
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

  it('updates remaining time from the current clock', () => {
    const { result } = renderHook(() =>
      usePubgAirdropTimer(NOW + 10_000),
    )

    expect(result.current.remainingMs).toBe(10_000)

    act(() => {
      vi.advanceTimersByTime(2_000)
    })

    expect(result.current.remainingMs).toBe(8_000)
    expect(result.current.isLive).toBe(false)
  })

  it('resynchronizes immediately when the tab becomes visible', () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(
      'visible',
    )

    const { result } = renderHook(() =>
      usePubgAirdropTimer(NOW + 60_000),
    )

    // Change wall-clock time without running intermediate ticks.
    act(() => {
      vi.setSystemTime(NOW + 45_000)
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(result.current.remainingMs).toBe(15_000)
  })

  it('resynchronizes when the window regains focus', () => {
    const { result } = renderHook(() =>
      usePubgAirdropTimer(NOW + 60_000),
    )

    act(() => {
      vi.setSystemTime(NOW + 50_000)
      window.dispatchEvent(new Event('focus'))
    })

    expect(result.current.remainingMs).toBe(10_000)
  })

  it('updates when the target and server offset change', () => {
    const { result, rerender } = renderHook(
      ({ target, offset }) =>
        usePubgAirdropTimer(target, offset),
      {
        initialProps: {
          target: NOW + 10_000,
          offset: 0,
        },
      },
    )

    rerender({
      target: NOW + 20_000,
      offset: 3_000,
    })

    act(() => {
      vi.advanceTimersByTime(0)
    })

    expect(result.current.remainingMs).toBe(17_000)
  })

  it('clamps to zero after the target is reached', () => {
    const { result } = renderHook(() =>
      usePubgAirdropTimer(NOW + 1_000),
    )

    act(() => {
      vi.advanceTimersByTime(2_000)
    })

    expect(result.current.remainingMs).toBe(0)
    expect(result.current.isLive).toBe(true)
  })

  it('cleans up timers and listeners on unmount', () => {
    const documentRemove = vi.spyOn(
      document,
      'removeEventListener',
    )
    const windowRemove = vi.spyOn(window, 'removeEventListener')

    const { unmount } = renderHook(() =>
      usePubgAirdropTimer(NOW + 60_000),
    )

    unmount()

    expect(vi.getTimerCount()).toBe(0)

    expect(documentRemove).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function),
    )

    expect(windowRemove).toHaveBeenCalledWith(
      'focus',
      expect.any(Function),
    )
  })
})