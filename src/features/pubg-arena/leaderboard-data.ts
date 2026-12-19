import type { PubgVnSquadStanding } from './types'

export const demoStandings: readonly PubgVnSquadStanding[] = [
  {
    squadId: 'te',
    squadName: 'The Expendables',
    wwcdCount: 4,
    placementPts: 68,
    killPts: 112,
  },
  {
    squadId: 'ces',
    squadName: 'Cerberus Esports',
    wwcdCount: 3,
    placementPts: 75,
    killPts: 108,
  },
  {
    squadId: 'roy',
    squadName: 'Roy Esports',
    wwcdCount: 2,
    placementPts: 61,
    killPts: 96,
  },
  {
    squadId: 'agg',
    squadName: 'AGG',
    wwcdCount: 2,
    placementPts: 59,
    killPts: 102,
  },
]

export type KillFeedEvent = {
  id: string
  squadId: string
  attacker: string
  victim: string
  weapon: string
  matchTime: string
}

const weapons = ['M416', 'Beryl M762', 'Mini14', 'AWM'] as const

export const demoKillFeed: readonly KillFeedEvent[] = Array.from(
  { length: 2000 },
  (_, index) => {
    const squad = demoStandings[index % demoStandings.length]
    const seconds = index % 3600

    return {
      id: `kill-${index + 1}`,
      squadId: squad.squadId,
      attacker: `${squad.squadId.toUpperCase()}_Player${(index % 4) + 1}`,
      victim: `Opponent_${index + 1}`,
      weapon: weapons[index % weapons.length],
      matchTime: [
        Math.floor(seconds / 60),
        seconds % 60,
      ]
        .map((value) => String(value).padStart(2, '0'))
        .join(':'),
    }
  },
).reverse()