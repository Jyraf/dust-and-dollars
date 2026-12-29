import { BALANCE } from '../../content/balance'
import { totalProduction } from '../formulas/buildings'
import { expectedIncomePerClick } from '../formulas/combat'
import { companionSpeed, lanternMultiplier, offlineSettings, workingCompanions } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { companionInterval, companionLevel } from './companions'
import { withoutBuffs } from './events'
import { tick } from './tick'

/** Progression hors-ligne (GDD §11) : production sans bonus temporaires × min(absence, plafond) × taux. */
export interface OfflineReport {
  gain: Decimal
  /** Durée réelle d'absence (ms). */
  absenceMs: number
  /** Durée réellement créditée, après plafond (ms). */
  creditedMs: number
  rate: number
  /** Part gagnée par la tortue, comprise dans `gain`. */
  shots: Decimal
}

export interface OfflineResult {
  state: GameState
  /** null si rien n'a été gagné (absence trop courte, ou aucun bâtiment). */
  report: OfflineReport | null
}

/** Ce que la tortue abat en `ms` d'absence, critiques en moyenne ; zéro si elle se repose. */
function offlineShots(state: GameState, ms: number): Decimal {
  const turtle = workingCompanions(state).find((def) => def.talent.type === 'offlineShots')
  return turtle?.talent.type === 'offlineShots' ? expectedIncomePerClick(state).mul((turtle.talent.value * ms) / companionInterval(turtle, companionLevel(state), false, companionSpeed(state))) : new Decimal(0)
}

/** Le délai après un duel perdu contre un ravisseur s'écoule aussi pendant l'absence, même courte. */
function shortenWaits(state: GameState, absenceMs: number): GameState {
  const { allies, stats } = state.permanent
  if (!(absenceMs > 0) || !Object.values(allies).some((ally) => ally.retryAt > stats.playTimeMs)) return state
  const rested = Object.fromEntries(Object.entries(allies).map(([id, ally]) => [id, ally.retryAt > stats.playTimeMs ? { ...ally, retryAt: Math.max(stats.playTimeMs, ally.retryAt - absenceMs) } : ally]))
  return { ...state, permanent: { ...state.permanent, allies: rested } }
}

/**
 * Crédite une absence. Pas de clic, pas d'événement ; les bonus temporaires sont figés et reprennent au retour.
 * Une horloge reculée (absence négative) ne change rien.
 */
export function applyOffline(before: GameState, absenceMs: number): OfflineResult {
  const state = shortenWaits(before, absenceMs)
  if (!(absenceMs > BALANCE.offlineMinMs)) return { state, report: null }
  const { capHours, rate } = offlineSettings(state)
  const creditedMs = Math.min(absenceMs, capHours * 3_600_000)
  const calm = withoutBuffs(state), shots = offlineShots(calm, creditedMs)
  const gain = totalProduction(calm).mul(((creditedMs / 1000) * rate) / lanternMultiplier(state)).add(shots)
  if (gain.lte(0)) return { state, report: null }
  const run = state.run.stats
  const perm = state.permanent.stats
  return {
    state: {
      ...state,
      run: {
        ...state.run,
        dollars: state.run.dollars.add(gain),
        stats: { ...run, earned: run.earned.add(gain), earnedOffline: run.earnedOffline.add(gain) },
      },
      layer1: { ...state.layer1, earned: state.layer1.earned.add(gain) },
      permanent: {
        ...state.permanent,
        stats: { ...perm, totalEarned: perm.totalEarned.add(gain), offlineMs: perm.offlineMs + creditedMs },
      },
    },
    report: { gain, absenceMs, creditedMs, rate, shots },
  }
}

/**
 * Rattrape un trou alors que le jeu était ouvert (onglet ralenti, ordinateur en veille).
 * La première heure compte à 100 % ; au-delà, l'ordinateur dormait : règles hors-ligne.
 */
export function catchUp(state: GameState, gapMs: number): OfflineResult {
  const openMs = Math.min(gapMs, BALANCE.openCatchUpMs)
  return applyOffline(tick(state, openMs), gapMs - openMs)
}

/** Réunit deux absences dont la première n'a pas encore été lue par le joueur. */
export function mergeReports(a: OfflineReport | null, b: OfflineReport | null): OfflineReport | null {
  if (!a || !b) return b ?? a
  return {
    gain: a.gain.add(b.gain),
    absenceMs: a.absenceMs + b.absenceMs,
    creditedMs: a.creditedMs + b.creditedMs,
    rate: b.rate,
    shots: a.shots.add(b.shots),
  }
}
