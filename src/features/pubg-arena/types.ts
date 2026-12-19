export type DropPhase =
  | 'WARMUP'
  | 'AIRDROP_LIVE'
  | 'LOOTED_OUT'
  | 'EXPIRED'

export interface PubgCrateDrop {
  readonly id: string
  readonly title: string
  readonly priceVnd: number
  readonly remainingStock: number
  readonly dropOpensMs: number
  readonly dropClosesMs: number
}

export interface PubgVnSquadStanding {
  readonly squadId: string
  readonly squadName: string
  readonly wwcdCount: number
  readonly placementPts: number
  readonly killPts: number
}