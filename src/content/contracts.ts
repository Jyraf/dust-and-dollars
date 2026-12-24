import type { GameState } from '../core/state/types'
import type { GainDef } from './events'

/**
 * Contrats du jour (GDD §10.9) : un par famille, les mêmes pour tout le monde ce jour-là.
 * Un contrat avance avec un compteur permanent, depuis sa valeur du matin.
 */
export interface ContractDef {
  id: string
  goal: number
  value: (state: GameState) => number
}

const stat = (key: 'kills' | 'crits' | 'buildingsBought' | 'eventsCaught' | 'tumbleweedsCaught' | 'duelsWon') => (s: GameState) => s.permanent.stats[key]

export const CONTRACT_FAMILIES: readonly (readonly ContractDef[])[] = [
  [
    { id: 'kills', goal: 1_500, value: stat('kills') },
    { id: 'crits', goal: 250, value: stat('crits') },
    { id: 'companion', goal: 300, value: (s) => s.permanent.companion.shots + s.permanent.companion.second.shots },
  ],
  [
    { id: 'buildings', goal: 200, value: stat('buildingsBought') },
    { id: 'minutes', goal: 45, value: (s) => Math.floor(s.permanent.stats.playTimeMs / 60_000) },
  ],
  [
    { id: 'events', goal: 6, value: stat('eventsCaught') },
    { id: 'tumbleweeds', goal: 5, value: stat('tumbleweedsCaught') },
    { id: 'duels', goal: 1, value: stat('duelsWon') },
  ],
]
export const CONTRACTS_BY_ID: Record<string, ContractDef> = Object.fromEntries(CONTRACT_FAMILIES.flat().map((c) => [c.id, c]))

export const CONTRACT = {
  /** Paie d'un contrat ; les trois remplis donnent en plus une malle. */
  gain: { productionSeconds: 600, bounties: 1_500 } as GainDef,
  chests: 1,
} as const
