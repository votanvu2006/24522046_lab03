import type { PubgCrateDrop } from './types'

export function createDemoDrops(nowMs: number): PubgCrateDrop[] {
  return [
    {
      id: 'pvs-vip-pass',
      title: 'PVS Finals VIP Pass + 5,000 G-Coin',
      priceVnd: 1_250_000,
      remainingStock: 12,
      dropOpensMs: nowMs + 30_000,
      dropClosesMs: nowMs + 180_000,
    },
    {
      id: 'gcoin-crate',
      title: 'G-Coin Contraband Crate',
      priceVnd: 250_000,
      remainingStock: 8,
      dropOpensMs: nowMs - 10_000,
      dropClosesMs: nowMs + 120_000,
    },
    {
      id: 'sold-out-crate',
      title: 'Limited Championship Crate',
      priceVnd: 450_000,
      remainingStock: 0,
      dropOpensMs: nowMs - 30_000,
      dropClosesMs: nowMs + 120_000,
    },
    {
      id: 'expired-pass',
      title: 'Early Bird Finals Pass',
      priceVnd: 500_000,
      remainingStock: 3,
      dropOpensMs: nowMs - 120_000,
      dropClosesMs: nowMs - 10_000,
    },
  ]
}