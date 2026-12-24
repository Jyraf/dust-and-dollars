import { LEGEND, LINE, STATIONS, STATIONS_BY_ID } from '../../content/line'
import { rescueReactionBonus } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { GameState, StationState } from '../state/types'
import { countDuel, type DuelOutcome } from './duels'
import { addChests } from './trinkets'

/** La Ligne du Pacifique (GDD §10.8) : versements, duel de la légende, ouverture de la gare. */
export type Currency = 'dollars' | 'ingots'

export const isLineOpen = (state: GameState): boolean => state.layer1.townsFounded >= LINE.unlockTowns
export const isBuilt = (state: GameState, id: string): boolean => (state.permanent.line[id]?.builtAt ?? 0) > 0
/** La gare en chantier : la première qui n'est pas ouverte. */
export const currentStation = (state: GameState) => STATIONS.find((s) => !isBuilt(state, s.id))

const pocket = (state: GameState, currency: Currency): Decimal => (currency === 'dollars' ? state.run.dollars : state.layer1.ingots)
export const missing = (state: GameState, id: string, currency: Currency): Decimal =>
  Decimal.max(0, STATIONS_BY_ID[id].cost[currency].sub(state.permanent.line[id]?.[currency] ?? 0))

/** Ce qu'un versement prendrait vraiment : une part de la bourse, sans dépasser ce qui manque. */
export function depositAmount(state: GameState, id: string, currency: Currency, share: number): Decimal {
  const wanted = pocket(state, currency).mul(share)
  return Decimal.max(0, Decimal.min(currency === 'ingots' ? wanted.floor() : wanted, missing(state, id, currency)))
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

export function legendReactionMs(state: GameState, id: string): number {
  const defeats = state.permanent.line[id]?.defeats ?? 0
  return Math.min(LEGEND.reactionMax, LEGEND.reactionMs + LEGEND.reactionPerDefeat * defeats) + rescueReactionBonus(state)
}

/** Victoire : la gare ouvre, pour toujours. Défaite : rien n'est perdu, et la légende fatigue un peu. */
export function resolveLegend(state: GameState, id: string, outcome: DuelOutcome, now: number): GameState {
  if (!canFaceLegend(state, id)) return state
  const counted = countDuel(state, outcome)
  if (outcome.type !== 'win') return withStation(counted, id, { defeats: counted.permanent.line[id].defeats + 1 })
  const { permanent } = withStation(counted, id, { builtAt: now })
  return addChests({ ...counted, permanent: { ...permanent, settings: { ...permanent.settings, scenery: id } } }, LINE.chests)
}
