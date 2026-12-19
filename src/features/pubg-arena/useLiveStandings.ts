import { useEffect, useMemo, useState } from 'react'
import { demoStandings } from './leaderboard-data'

export function useLiveStandings() {
  const [startedAt] = useState(() => Date.now())
  const [tick, setTick] = useState(0)

  useEffect(() => {
    function sync() {
      const elapsed = Math.max(0, Date.now() - startedAt)
      setTick(Math.floor(elapsed / 5000))
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        sync()
      }
    }

    const interval = window.setInterval(sync, 1000)

    window.addEventListener('focus', sync)
    document.addEventListener(
      'visibilitychange',
      onVisibilityChange,
    )

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', sync)
      document.removeEventListener(
        'visibilitychange',
        onVisibilityChange,
      )
    }
  }, [startedAt])

  const standings = useMemo(
    () =>
      demoStandings.map((squad, index) => ({
        ...squad,
        killPts: squad.killPts + tick * (index + 1),
        placementPts:
          squad.placementPts + Math.floor(tick / 3) * (index + 1),
        wwcdCount:
          squad.wwcdCount +
          Math.floor((tick + index * 3) / 12),
      })),
    [tick],
  )

  return { standings, tick }
}