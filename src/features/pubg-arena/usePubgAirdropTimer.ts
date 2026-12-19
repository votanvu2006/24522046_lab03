import { useEffect, useState } from 'react'
import { calculateRemainingMs } from './domain'

export function usePubgAirdropTimer(
  targetEpochMs: number,
  serverOffsetMs = 0,
) {
  const [clock, setClock] = useState(() => ({
    nowMs: Date.now(),
    targetEpochMs,
    serverOffsetMs,
  }))

  useEffect(() => {
    function syncClock() {
      setClock({
        nowMs: Date.now(),
        targetEpochMs,
        serverOffsetMs,
      })
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        syncClock()
      }
    }

    // A zero-delay task also synchronizes a changed target or offset.
    const initialSync = window.setTimeout(syncClock, 0)
    const interval = window.setInterval(syncClock, 200)

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange,
    )
    window.addEventListener('focus', syncClock)

    return () => {
      window.clearTimeout(initialSync)
      window.clearInterval(interval)

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange,
      )
      window.removeEventListener('focus', syncClock)
    }
  }, [targetEpochMs, serverOffsetMs])

  const remainingMs = calculateRemainingMs(
    targetEpochMs,
    clock.nowMs,
    serverOffsetMs,
  )

  return {
    remainingMs,
    nowMs: clock.nowMs,
    isLive: remainingMs === 0,
  }
}