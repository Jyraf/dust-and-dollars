import { townsEver } from '../formulas/territory'
import { LEGEND, LEGENDS, LINE, shooterOf, STATIONS, STATIONS_BY_ID } from '../../content/line'
import { isBuilt, rescueReactionBonus } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { GameState, StationState } from '../state/types'
import { hireSecond } from './companions'
import { countDuel, type DuelOutcome } from './duels'
import { addChests, cleanSlots, slotCount } from './trinkets'

/** La Ligne du Pacifique (GDD §10.8) : versements, duel de la légende, ouverture de la gare. */
export type Currency = 'dollars' | 'ingots'

export const isLineOpen = (state: GameState): boolean => townsEver(state) >= LINE.unlockTowns
export { isBuilt }
/** La gare en chantier : la première qui n'est pas ouverte. */
export const currentStation = (state: GameState) => STATIONS.find((s) => !isBuilt(state, s.id))

const pocket = (state: GameState, currency: Currency): Decimal => (currency === 'dollars' ? state.run.dollars : state.layer1.ingots)
export const missing = (state: GameState, id: string, currency: Currency): Decimal =>
  Decimal.max(0, STATIONS_BY_ID[id].cost[currency].sub(state.permanent.line[id]?.[currency] ?? 0))

/** Ce qu'un versement prendrait : une part de ce que le joueur peut verser. Une part de la bourse remplirait tout dès qu'il est riche. */
export function depositAmount(state: GameState, id: string, currency: Currency, share: number): Decimal {
  const amount = Decimal.max(0, Decimal.min(pocket(state, currency), missing(state, id, currency)).mul(share))
  return currency === 'ingots' ? amount.floor() : amount
}

export const withStation = (state: GameState, id: string, patch: Partial<StationState>): GameState => ({
  ...state,
  permanent: { ...state.permanent, line: { ...state.permanent.line, [id]: { ...state.permanent.line[id], ...patch } } },
})

/** Verse une part de la bourse. État inchangé si ce n'est pas la gare en chantier, ou s'il n'y a rien à verser. */
export function deposit(state: GameState, id: string, currency: Currency, share: number): GameState {
  if (!isLineOpen(state) || currentStation(state)?.id !== id) return state
  const amount = depositAmount(state, id, currency, share)
  if (amount.lte(0)) return state
  // Le dernier versement tombe juste, sans reste d'arrondi.
  const paid = amount.gte(missing(state, id, currency)) ? STATIONS_BY_ID[id].cost[currency] : state.permanent.line[id][currency].add(amount)
  const next = withStation(state, id, { [currency]: paid })
  return currency === 'dollars'
    ? { ...next, run: { ...next.run, dollars: Decimal.max(0, next.run.dollars.sub(amount)) } }
    : { ...next, layer1: { ...next.layer1, ingots: next.layer1.ingots.sub(amount), ingotsSpent: next.layer1.ingotsSpent.add(amount) } }
}

/** Chantier payé : la légende attend. */
export const canFaceLegend = (state: GameState, id: string): boolean =>
  isLineOpen(state) && currentStation(state)?.id === id && missing(state, id, 'dollars').lte(0) && missing(state, id, 'ingots').lte(0)

/** Vitesse d'un tireur : la sienne, ou le record du joueur (ton double). */
function pace(state: GameState, id: string, hits: number): number {
  const { reactionMs, record } = shooterOf(id, hits), best = state.permanent.stats.bestReactionMs
  if (!record || best <= 0) return reactionMs
  return Math.max(LEGEND.record.minMs, Math.min(LEGEND.record.maxMs, best + LEGEND.record.marginMs))
}

/** Temps de réaction de la légende après `hits` touches. */
export function legendReactionMs(state: GameState, id: string, hits = 0): number {
  const defeats = state.permanent.line[id]?.defeats ?? 0
  const heat = LEGENDS[id].shooters.length > 1 ? 0 : LEGEND.reactionPerHit * hits
  return Math.min(LEGEND.reactionMax, pace(state, id, hits) + LEGEND.reactionPerDefeat * defeats) + rescueReactionBonus(state) - heat
}

/** Victoire : la gare ouvre, pour toujours. Défaite : rien n'est perdu, et la légende fatigue un peu. */
export function resolveLegend(state: GameState, id: string, outcome: DuelOutcome, now: number): GameState {
  if (!canFaceLegend(state, id)) return state
  const counted = countDuel(state, outcome)
  if (outcome.type !== 'win') return withStation(counted, id, { defeats: counted.permanent.line[id].defeats + 1 })
  const opened = withStation(counted, id, { builtAt: now })
  const { permanent } = opened
  const { trinkets } = permanent
  const slots = cleanSlots(trinkets.slots, trinkets.levels, slotCount(opened))
  return hireSecond(addChests({ ...counted, permanent: { ...permanent, trinkets: { ...trinkets, slots }, settings: { ...permanent.settings, scenery: id } } }, LINE.chests))
}
