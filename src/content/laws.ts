/** Lois du Gouverneur (GDD §10.7) : deux par territoire, chacune avec un avantage et un défaut. */
export type LawId = 'cleanHands' | 'quickTrigger' | 'monopoly' | 'curfew' | 'duelLaw' | 'smallTowns'
export interface LawDef {
  id: LawId
  /** Signatures pour la débloquer, une fois pour toutes ; 0 = offerte. */
  cost: number
}
export const LAWS: readonly LawDef[] = [
  { id: 'cleanHands', cost: 0 },
  { id: 'quickTrigger', cost: 0 },
  { id: 'monopoly', cost: 0 },
  { id: 'curfew', cost: 2 },
  { id: 'duelLaw', cost: 2 },
  { id: 'smallTowns', cost: 2 },
]
export const LAWS_BY_ID = Object.fromEntries(LAWS.map((law) => [law.id, law])) as Record<LawId, LawDef>
/** Lois qui se contredisent. */
export const LAW_CLASHES: readonly (readonly [LawId, LawId])[] = [['cleanHands', 'quickTrigger']]

export const LAW = {
  cleanHands: { production: 4 },
  quickTrigger: { shots: 10, production: 0.5 },
  monopoly: { chosen: 20, others: 0.5 },
  curfew: { golden: 3, offline: 0.5 },
  duelLaw: { everyMs: 5 * 60_000, gain: 3, chestEvery: 5, chests: 3 },
  smallTowns: { cost: 0.5, max: 200 },
} as const

/** Décrets : signés une fois, valables dans tous les territoires. */
export type DecreeId = 'settlers' | 'foreman' | 'tailor' | 'thirdSeat'
export const DECREES: readonly { id: DecreeId; cost: number }[] = [
  { id: 'settlers', cost: 1 },
  { id: 'foreman', cost: 1 },
  { id: 'tailor', cost: 2 },
  { id: 'thirdSeat', cost: 4 },
]
export const DECREE = {
  /** Exemplaires offerts des premiers bâtiments, à chaque nouvelle ville. */
  settlers: { kinds: 3, count: 10 },
  /** Ce que le Contremaître et le Tailleur laissent dans la bourse, en minutes de production. Au-delà de dix, une ville neuve ne démarrerait plus. */
  reserves: [0, 1, 5, 10],
  /** Achats du Contremaître à chaque passage (deux par seconde). */
  perVisit: 10,
} as const

export const GOVERNOR = {
  /** Lois votées par territoire, avant le décret du troisième siège. */
  seats: 2,
  /** Gare qui ouvre la porte de l'Union. */
  station: 'pacific',
  /** Lingots gagnés dans le territoire pour la première signature ; chaque fois que le total est multiplié par `step`, une de plus. */
  firstIngots: 100_000,
  step: 3,
  /** Ce que pèsent, après le premier territoire, les bonus de recettes gardés (formulas/territory). */
  income: 1e-4,
} as const
