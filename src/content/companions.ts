/**
 * Compagnons (GDD §6.7) : un seul actif à la fois, il tire tout seul pendant que le jeu est ouvert.
 * Ajouter un compagnon = une ligne ici, ses textes (`companions.<id>`) et ses dessins (`companion.<id>` et `.attack`).
 */
export type CompanionId = 'armadillo' | 'raccoon' | 'opossum' | 'giraffe' | 'coyote' | 'buffalo' | 'raven'

export type CompanionCondition =
  | { type: 'towns' | 'tumbleweeds' | 'duelsLost' | 'events' | 'crits'; value: number }
  | { type: 'owned'; buildingId: string; value: number }

export type CompanionTalent =
  /** Un tir sur `value` est critique à coup sûr. */
  | { type: 'critEvery'; value: number }
  /** Attrape les virevoltants que le joueur a laissé filer. */
  | { type: 'catchTumbleweeds' }
  | { type: 'buffDurationMult' | 'eventFreqMult'; value: number }
  /** Tire `value` fois plus vite la nuit. */
  | { type: 'nightSpeed'; value: number }
  /** Renverse `value` bandits d'un coup, mais met `slow` fois plus de temps. */
  | { type: 'stampede'; value: number; slow: number }
  /** Rapporte un objet brillant toutes les `everyMs`. */
  | { type: 'treasure'; everyMs: number; productionSeconds: number; bounties: number }

/** Façon d'attaquer, pour l'animation. */
export type CompanionMove = 'roll' | 'dash' | 'gun' | 'bonk' | 'leap' | 'charge' | 'dive'

export interface CompanionDef {
  id: CompanionId
  condition: CompanionCondition
  talent: CompanionTalent
  move: CompanionMove
}

export const COMPANIONS: readonly CompanionDef[] = [
  { id: 'armadillo', condition: { type: 'towns', value: 1 }, talent: { type: 'critEvery', value: 5 }, move: 'roll' },
  { id: 'raccoon', condition: { type: 'tumbleweeds', value: 100 }, talent: { type: 'catchTumbleweeds' }, move: 'dash' },
  { id: 'opossum', condition: { type: 'duelsLost', value: 10 }, talent: { type: 'buffDurationMult', value: 1.25 }, move: 'gun' },
  { id: 'giraffe', condition: { type: 'events', value: 50 }, talent: { type: 'eventFreqMult', value: 1.15 }, move: 'bonk' },
  { id: 'buffalo', condition: { type: 'owned', buildingId: 'ranch', value: 100 }, talent: { type: 'stampede', value: 4, slow: 2 }, move: 'charge' },
  { id: 'coyote', condition: { type: 'towns', value: 4 }, talent: { type: 'nightSpeed', value: 3 }, move: 'leap' },
  { id: 'raven', condition: { type: 'crits', value: 10_000 }, talent: { type: 'treasure', everyMs: 600_000, productionSeconds: 30, bounties: 60 }, move: 'dive' },
]

export const COMPANIONS_BY_ID: Record<string, CompanionDef> = Object.fromEntries(COMPANIONS.map((c) => [c.id, c]))

export const COMPANION = {
  /** Temps entre deux tirs, par niveau (ms). Le niveau est commun à tous les compagnons. */
  intervalMs: [2_000, 1_700, 1_400, 1_200, 1_000, 850, 700, 600, 500],
  /** Expérience totale (un point par bandit abattu) pour atteindre le niveau 2, 3… 9. */
  xp: [300, 1_500, 5_000, 12_000, 25_000, 48_000, 90_000, 160_000],
  /** Aucun compagnon avant d'avoir fondé ce nombre de villes. */
  fromTowns: 1,
} as const

export const COMPANION_MAX_LEVEL = COMPANION.intervalMs.length
