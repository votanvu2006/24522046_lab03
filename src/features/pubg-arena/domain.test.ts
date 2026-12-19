import { describe, expect, it } from 'vitest'
import {
  calculateRemainingMs,
  formatCountdown,
  formatVnd,
  getDropPhase,
} from './domain'
import type { PubgCrateDrop } from './types'

const drop: PubgCrateDrop = {
  id: 'test-drop',
  title: 'Test crate',
  priceVnd: 250_000,
  remainingStock: 2,
  dropOpensMs: 10_000,
  dropClosesMs: 20_000,
}

describe('Airdrop countdown', () => {
  it('calculates remaining time from the target epoch', () => {
    expect(calculateRemainingMs(10_000, 4_000)).toBe(6_000)
  })

  it('catches up after a long gap without counting missed ticks', () => {
    expect(calculateRemainingMs(100_000, 10_000)).toBe(90_000)

    // Simulates returning after 70 seconds without intermediate ticks.
    expect(calculateRemainingMs(100_000, 80_000)).toBe(20_000)
  })

  it('applies the server clock offset', () => {
    expect(calculateRemainingMs(10_000, 4_000, 2_000)).toBe(4_000)
    expect(calculateRemainingMs(10_000, 4_000, -2_000)).toBe(8_000)
  })

  it('never returns negative remaining time', () => {
    expect(calculateRemainingMs(10_000, 12_000)).toBe(0)
  })

  it('formats countdowns without showing zero too early', () => {
    expect(formatCountdown(1)).toBe('00:00:01')
    expect(formatCountdown(1_001)).toBe('00:00:02')
    expect(formatCountdown(3_661_000)).toBe('01:01:01')
    expect(formatCountdown(-100)).toBe('00:00:00')
  })
})

describe('Airdrop phases', () => {
  it('is WARMUP before opening', () => {
    expect(getDropPhase(drop, 9_999)).toBe('WARMUP')
  })

  it('opens exactly at the opening timestamp', () => {
    expect(getDropPhase(drop, 10_000)).toBe('AIRDROP_LIVE')
  })

  it('is LOOTED_OUT when live stock is zero', () => {
    expect(
      getDropPhase({ ...drop, remainingStock: 0 }, 15_000),
    ).toBe('LOOTED_OUT')
  })

  it('expires exactly at closing, even if stock is zero', () => {
    expect(
      getDropPhase({ ...drop, remainingStock: 0 }, 20_000),
    ).toBe('EXPIRED')
  })

  it('uses the server offset when determining phase', () => {
    expect(getDropPhase(drop, 9_000, 1_000)).toBe('AIRDROP_LIVE')
  })
})

describe('Vietnamese currency formatting', () => {
  it('formats VND without decimal places', () => {
    // Normalize non-breaking spaces used by Intl.
    const result = formatVnd(250_000).replace(/\s/g, ' ')

    expect(result).toBe('250.000 ₫')
  })
})