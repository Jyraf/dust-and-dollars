import { ALLIES, ALLIES_BY_ID, ALLY_MAX_LEVEL } from '../../content/allies'
import { DUEL } from '../../content/events'
import { GRAND_DUEL, MYTHIC_ALLIES, MYTHIC_STAGE, POWER } from '../../content/mythicAllies'
import { allyLevel, buffDurationMultiplier, equipmentLevel, hasPower, isMythicAlly, rescueReactionBonus } from '../formulas/modifiers'
import { totalProduction } from '../formulas/buildings'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { conditionValue, counterBase, rescueRetryMs, withAlly } from './allies'
import { countDuel, type DuelOutcome } from './duels'
import { creditEventGain, withoutBuffs } from './events'

/** Alliés mythiques (GDD §6.8) : suivi, grand duel, libération et pouvoirs qui tournent tout seuls. */

const stageOf = (state: GameState, id: string): number => state.permanent.allies[id]?.mythic ?? 0
export { isMythicAlly }

/** Le ravisseur est battu : il ne reste qu'à défaire les liens. */
export const isTied = (state: GameState, id: string): boolean => stageOf(state, id) === MYTHIC_STAGE.tied
/** L'allié suivi, s'il y en a un et qu'il n'est pas déjà mythique. */
export function trackedAlly(state: GameState): string | null {
  const id = state.permanent.trackedAlly
  return ALLIES_BY_ID[id] && !isMythicAlly(state, id) ? id : null
}
/** Un seul allié mythique par ville. */
export const mythicDoneHere = (state: GameState): boolean => state.run.mythicAlly !== ''
export const mythicAllies = (state: GameState): string[] => ALLIES.filter((a) => isMythicAlly(state, a.id)).map((a) => a.id)

/** On ne change plus d'avis une fois le ravisseur battu. */
export const canTrack = (state: GameState, id: string): boolean => {
  const current = trackedAlly(state)
  return !!MYTHIC_ALLIES[id] && allyLevel(state, id) >= ALLY_MAX_LEVEL && !isMythicAlly(state, id) && !(current && isTied(state, current))
}
export function trackAlly(state: GameState, id: string): GameState {
  if (!canTrack(state, id) || state.permanent.trackedAlly === id) return state
  // L'indulgence du ravisseur précédent ne suit pas.
  return withAlly({ ...state, permanent: { ...state.permanent, trackedAlly: id } }, id, { defeats: 0, retryAt: 0 })
}

/** Avancement de la condition dans cette ville. */
export const mythicProgress = (state: GameState, id: string): { value: number; threshold: number } => ({ value: conditionValue(state, ALLIES_BY_ID[id]), threshold: MYTHIC_ALLIES[id].threshold })

/** Le ravisseur attend au bout de la rue (hors délai après une défaite). */
export function grandDuelReady(state: GameState): boolean {
  const id = trackedAlly(state)
  if (!id || mythicDoneHere(state) || isTied(state, id)) return false
  const { value, threshold } = mythicProgress(state, id)
  return value >= threshold
}
export const canGrandDuel = (state: GameState): boolean => grandDuelReady(state) && rescueRetryMs(state, state.permanent.trackedAlly) === 0
/** Il y a quelque chose à faire pour l'allié suivi : le duel, ou ses liens. */
export const mythicCalls = (state: GameState): boolean => {
  const id = trackedAlly(state)
  return !!id && (isTied(state, id) || grandDuelReady(state))
}

/** Temps que met le ravisseur à tirer : il fatigue après chaque défaite du joueur. */
export const grandDuelMs = (state: GameState, id: string): number =>
  Math.min(DUEL.rescueReactionMax, GRAND_DUEL.reactionMs + DUEL.rescueReactionPerDefeat * (state.permanent.allies[id]?.defeats ?? 0)) + rescueReactionBonus(state)
export const grandDuelRules = (state: GameState): { rounds: number; shields: number } => ({
  rounds: GRAND_DUEL.rounds - (equipmentLevel(state, 'revolver') >= DUEL.revolverHitLevel ? 1 : 0),
  shields: equipmentLevel(state, 'vest') >= DUEL.vestShieldLevel ? 1 : 0,
})

/** Victoire : le ravisseur ne reviendra pas, reste à détacher l'allié. Défaite : nouvel essai après un délai. */
export function resolveGrandDuel(state: GameState, outcome: DuelOutcome): GameState {
  if (!canGrandDuel(state)) return state
  const id = state.permanent.trackedAlly
  const counted = countDuel(state, outcome)
  const { stats, allies } = counted.permanent
  if (outcome.type !== 'win') return withAlly(counted, id, { defeats: allies[id].defeats + 1, retryAt: stats.playTimeMs + DUEL.rescueRetryMs })
  return withAlly({ ...counted, run: { ...counted.run, mythicAlly: id } }, id, { mythic: MYTHIC_STAGE.tied, defeats: 0, retryAt: 0, slips: 0 })
}

/** Raté : il reste attaché, et l'essai suivant sera un peu plus facile. */
export const slipEscape = (state: GameState, id: string): GameState => (isTied(state, id) ? withAlly(state, id, { slips: state.permanent.allies[id].slips + 1 }) : state)

/** Libre : mythique pour toujours. */
export function freeAlly(state: GameState, id: string): GameState {
  if (!isTied(state, id)) return state
  const free = withAlly(state, id, { mythic: MYTHIC_STAGE.free, slips: 0, base: counterBase(state, id) })
  return { ...free, permanent: { ...free.permanent, trackedAlly: '' } }
}

/** Ce que les pouvoirs viennent de faire, pour le montrer. */
export interface PowerReport {
  tune: boolean
  interest: Decimal | null
  informer: boolean
}

/** Intérêts d'une minute : une part de la bourse, dans la limite de quelques secondes de production. */
export const interestOf = (state: GameState): Decimal =>
  Decimal.min(state.run.dollars.mul(POWER.interest.share), totalProduction(withoutBuffs(state)).mul(POWER.interest.maxSeconds))

/** Écoule `dtMs` de jeu ouvert : piano, intérêts, bandit dénoncé et balle de l'Armurier. État inchangé (même référence) sans pouvoir à minuterie. */
export function advancePowers(state: GameState, dtMs: number): { state: GameState; report: PowerReport } {
  const report: PowerReport = { tune: false, interest: null, informer: false }
  let next = state
  const timers = { ...state.permanent.powers }
  let running = false
  /** Nombre de fois où la minuterie `id` a sonné. */
  const ring = (id: 'tune' | 'interest' | 'informer', everyMs: number): number => {
    if (!hasPower(state, id)) return 0
    running = true
    const total = (timers[id] ?? 0) + dtMs
    timers[id] = total % everyMs
    return Math.floor(total / everyMs)
  }
  if (ring('tune', POWER.tune.everyMs)) {
    report.tune = true
    next = { ...next, run: { ...next.run, buffs: { ...next.run.buffs, tune: next.run.buffs.tune + POWER.tune.forMs * buffDurationMultiplier(state) } } }
  }
  const minutes = ring('interest', POWER.interest.everyMs)
  if (minutes) {
    const gain = interestOf(state).mul(minutes)
    if (gain.gt(0)) next = creditEventGain(next, (report.interest = gain))
  }
  if (ring('informer', POWER.informer.everyMs)) {
    report.informer = true
    next = { ...next, run: { ...next.run, bandit: { ...next.run.bandit, golden: true } } }
  }
  if (hasPower(state, 'bullet') && (timers.bullet ?? 0) < POWER.bullet.everyMs) {
    running = true
    timers.bullet = Math.min(POWER.bullet.everyMs, (timers.bullet ?? 0) + dtMs)
  }
  return { state: running ? { ...next, permanent: { ...next.permanent, powers: timers } } : next, report }
}

/** Debug : l'allié est au niveau maximum, suivi, et sa condition est remplie. */
export function debugGrandDuel(state: GameState, id: string): GameState {
  if (!MYTHIC_ALLIES[id]) return state
  const { condition } = ALLIES_BY_ID[id], { threshold } = MYTHIC_ALLIES[id]
  const buildings = { ...state.run.buildings }
  if (condition.type === 'owned') buildings[condition.buildingId] = Math.max(threshold, buildings[condition.buildingId] ?? 0)
  if (condition.type === 'totalBuildings') buildings.prospector = Math.max(threshold, buildings.prospector ?? 0)
  const ready = { ...state, run: { ...state.run, buildings, mythicAlly: '' }, permanent: { ...state.permanent, trackedAlly: id } }
  return withAlly(ready, id, { level: ALLY_MAX_LEVEL, notice: 0, mythic: 0, defeats: 0, retryAt: 0, slips: 0, base: counterBase(state, id) - threshold })
}
/** Debug : tous mythiques, ou plus aucun. */
export function debugMythicAllies(state: GameState, all: boolean): GameState {
  let next: GameState = { ...state, run: { ...state.run, mythicAlly: '' }, permanent: { ...state.permanent, trackedAlly: '', powers: {} } }
  for (const { id } of ALLIES) next = withAlly(next, id, all ? { level: ALLY_MAX_LEVEL, notice: 0, mythic: MYTHIC_STAGE.free, slips: 0 } : { mythic: 0, slips: 0 })
  return next
}
