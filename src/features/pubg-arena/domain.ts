import type { DropPhase, PubgCrateDrop } from './types'

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

export function formatVnd(value: number): string {
  return currencyFormatter.format(value)
}

export function calculateRemainingMs(
  targetEpochMs: number,
  nowMs: number,
  serverOffsetMs = 0,
): number {
  return Math.max(0, targetEpochMs - (nowMs + serverOffsetMs))
}

export function getDropPhase(
  drop: PubgCrateDrop,
  nowMs: number,
  serverOffsetMs = 0,
): DropPhase {
  const serverNow = nowMs + serverOffsetMs

  if (serverNow < drop.dropOpensMs) {
    return 'WARMUP'
  }

  if (serverNow >= drop.dropClosesMs) {
    return 'EXPIRED'
  }

  if (drop.remainingStock <= 0) {
    return 'LOOTED_OUT'
  }

  return 'AIRDROP_LIVE'
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000)

  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}