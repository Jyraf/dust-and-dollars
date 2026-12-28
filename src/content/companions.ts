import { ALLIES } from './allies'
import { BOSSES } from './bosses'

/**
 * Compagnons (GDD §6.7) : un seul actif à la fois, deux avec la gare des Grandes Plaines ; il tire tout seul pendant que le jeu est ouvert.
 * Ajouter un compagnon = une ligne ici, ses textes (`companions.<id>`) et ses dessins (`companion.<id>` et `.attack`).
 */
export type CompanionId = 'armadillo' | 'raccoon' | 'opossum' | 'giraffe' | 'coyote' | 'buffalo' | 'raven' | 'vulture' | 'skunk' | 'mule' | 'turtle' | 'rattlesnake' | 'beaver' | 'grizzly' | 'hen'

export type CompanionCondition =
  | { type: 'towns' | 'tumbleweeds' | 'duelsLost' | 'events' | 'crits' | 'kills' | 'bossWins' | 'wall' | 'rescues' | 'bought' | 'offlineHours' | 'mythicGear'; value: number }
  /** Une gare de la Ligne, ouverte. */
  | { type: 'station'; stationId: string; value: 1 }
  | { type: 'owned'; buildingId: string; value: number }

export type CompanionTalent =
  /** Un tir sur `value` est critique à coup sûr. */
  | { type: 'critEvery'; value: number; pay?: number }
  /** Attrape les virevoltants que le joueur a laissé filer. */
  | { type: 'catchTumbleweeds'; value: number }
  | { type: 'buffDurationMult' | 'eventFreqMult'; value: number }
  /** Tous les tirs, ceux de Billy compris, rapportent `value` fois plus. */
  | { type: 'shotMult'; value: number }
  /** Chefs de gang et ravisseurs dégainent `value` ms plus tard. */
  | { type: 'duelSlow'; value: number }
  /** Tire `value` fois plus vite la nuit. */
  | { type: 'nightSpeed'; value: number }
  /** Renverse `value` bandits d'un coup, mais met `slow` fois plus de temps. */
  | { type: 'stampede'; value: number; slow: number }
  /** Un seul coup, énorme, qui met `slow` fois plus de temps. */
  | { type: 'heavy'; value: number; slow: number }
  /** Un tir sur `every` paralyse : le prochain tir de Billy vaut `value` fois plus. */
  | { type: 'paralyze'; every: number; value: number }
  /** Prix des bâtiments multiplié par `value`. */
  | { type: 'buildingCost'; value: number }
  /** Verse à la Forge, toutes les `everyMs`, de l'argent qui ne sort pas de la bourse. */
  | { type: 'forge'; everyMs: number; productionSeconds: number }
  /** Tire aussi pendant l'absence du joueur, dans la limite du hors-ligne. */
  | { type: 'offlineShots'; value: number }
  /** Rapporte un objet brillant toutes les `everyMs`. */
  | { type: 'treasure'; everyMs: number; productionSeconds: number; bounties: number }

/** Façon d'attaquer, pour l'animation. */
export type CompanionMove = 'roll' | 'dash' | 'gun' | 'bonk' | 'leap' | 'charge' | 'dive' | 'drop' | 'spray' | 'egg' | 'kick' | 'slide' | 'strike' | 'log' | 'maul'

export interface CompanionDef {
  id: CompanionId
  condition: CompanionCondition
  talent: CompanionTalent
  move: CompanionMove
  /** Tant qu'on ne l'a pas, l'onglet ne montre qu'un indice (`companions.<id>.hint`). */
  secret?: boolean
}

export const COMPANIONS: readonly CompanionDef[] = [
  { id: 'armadillo', condition: { type: 'towns', value: 1 }, talent: { type: 'critEvery', value: 5 }, move: 'roll' },
  { id: 'raccoon', condition: { type: 'tumbleweeds', value: 100 }, talent: { type: 'catchTumbleweeds', value: 1 }, move: 'dash' },
  { id: 'opossum', condition: { type: 'duelsLost', value: 10 }, talent: { type: 'buffDurationMult', value: 1.25 }, move: 'gun' },
  { id: 'giraffe', condition: { type: 'events', value: 50 }, talent: { type: 'eventFreqMult', value: 1.15 }, move: 'bonk' },
  { id: 'buffalo', condition: { type: 'owned', buildingId: 'ranch', value: 100 }, talent: { type: 'stampede', value: 4, slow: 2 }, move: 'charge' },
  { id: 'coyote', condition: { type: 'towns', value: 4 }, talent: { type: 'nightSpeed', value: 3 }, move: 'leap' },
  { id: 'raven', condition: { type: 'crits', value: 10_000 }, talent: { type: 'treasure', everyMs: 600_000, productionSeconds: 30, bounties: 60 }, move: 'dive' },
  { id: 'vulture', condition: { type: 'kills', value: 50_000 }, talent: { type: 'shotMult', value: 1.25 }, move: 'drop' },
  { id: 'skunk', condition: { type: 'bossWins', value: 10 }, talent: { type: 'duelSlow', value: 100 }, move: 'spray' },
  { id: 'rattlesnake', condition: { type: 'rescues', value: 30 }, talent: { type: 'paralyze', every: 5, value: 2 }, move: 'strike' },
  { id: 'turtle', condition: { type: 'offlineHours', value: 48 }, talent: { type: 'offlineShots', value: 1 }, move: 'slide' },
  { id: 'beaver', condition: { type: 'bought', value: 10_000 }, talent: { type: 'buildingCost', value: 0.92 }, move: 'log' },
  { id: 'mule', condition: { type: 'mythicGear', value: 1 }, talent: { type: 'forge', everyMs: 300_000, productionSeconds: 45 }, move: 'kick' },
  { id: 'grizzly', condition: { type: 'station', stationId: 'pacific', value: 1 }, talent: { type: 'heavy', value: 30, slow: 10 }, move: 'maul' },
  { id: 'hen', condition: { type: 'wall', value: BOSSES.length + ALLIES.filter((a) => !a.station).length }, talent: { type: 'critEvery', value: 1 }, move: 'egg', secret: true },
]

export const COMPANIONS_BY_ID: Record<string, CompanionDef> = Object.fromEntries(COMPANIONS.map((c) => [c.id, c]))

export const COMPANION = {
  /** Temps entre deux tirs, par niveau (ms). Le niveau est commun à tous les compagnons. */
  intervalMs: [2_000, 1_700, 1_400, 1_200, 1_000, 850, 700, 600, 500],
  /** Expérience totale (un point par bandit abattu) pour atteindre le niveau 2, 3… 9. */
  xp: [300, 1_500, 5_000, 12_000, 25_000, 48_000, 90_000, 160_000],
  /** Aucun compagnon avant d'avoir fondé ce nombre de villes. */
  fromTowns: 1,
  /** Gare de la Ligne qui en laisse travailler deux. */
  secondStation: 'plains',
} as const

/** Compagnons mythiques (GDD §6.7) : la complicité, puis le rodéo, puis des étoiles sans fin. */
export const BOND = {
  /** Complicité qui ouvre le rodéo, la même pour chaque animal. */
  goal: 20_000,
  /** La première étoile, puis autant de plus à chaque étoile. */
  star: 20_000,
  /** Force du talent d'un mythique, et ce qu'ajoute chaque étoile. */
  talent: 2,
  perStar: 0.1,
} as const

/** Les talents qui casseraient le jeu sans plafond : chaque étoile comble une part de ce qui manque. */
const nearing = (from: number, limit: number, stars: number) => limit - (limit - from) * 0.93 ** stars

/** Le talent d'un compagnon mythique : doublé, puis un peu plus à chaque étoile. */
function mythicTalent(talent: CompanionTalent, stars: number): CompanionTalent {
  const force = BOND.talent + BOND.perStar * stars
  switch (talent.type) {
    case 'critEvery':
      // La poule ne rate déjà aucun critique : les siens paient plus.
      return talent.value === 1 ? { ...talent, pay: force } : { ...talent, value: Math.max(1, talent.value / force) }
    case 'buffDurationMult': case 'eventFreqMult': case 'shotMult': case 'paralyze':
      return { ...talent, value: 1 + (talent.value - 1) * force }
    case 'duelSlow':
      return { ...talent, value: Math.round(nearing(talent.value * 2, talent.value * 3, stars)) }
    case 'buildingCost':
      return { ...talent, value: 1 - nearing((1 - talent.value) * 2, 0.35, stars) }
    case 'nightSpeed':
      return { ...talent, value: nearing(talent.value * 2, talent.value * 4, stars) }
    case 'treasure':
      return { ...talent, productionSeconds: talent.productionSeconds * force, bounties: talent.bounties * force }
    case 'forge':
      return { ...talent, productionSeconds: talent.productionSeconds * force }
    case 'stampede': case 'heavy': case 'catchTumbleweeds': case 'offlineShots':
      return { ...talent, value: talent.value * force }
  }
}
const raised = new Map<string, CompanionDef>()
/** Le compagnon tel qu'il est à cette étape (0 ordinaire, 1 mythique, puis les étoiles) ; toujours le même objet pour la même étape. */
export function companionAt(id: string, stage: number): CompanionDef | undefined {
  const def = COMPANIONS_BY_ID[id]
  if (!def || stage <= 0) return def
  const key = `${id}/${stage}`, known = raised.get(key) ?? { ...def, talent: mythicTalent(def.talent, stage - 1) }
  raised.set(key, known)
  return known
}

export const COMPANION_MAX_LEVEL = COMPANION.intervalMs.length
