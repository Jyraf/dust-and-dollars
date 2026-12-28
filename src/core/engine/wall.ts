import { ALLIES } from '../../content/allies'
import { BOSS_LOOKS, BOSSES, WALL, type BossDef } from '../../content/bosses'
import type { GameState } from '../state/types'

/**
 * Mur des primes (GDD §9.6) : une affiche par chef de gang battu et par premier ravisseur vaincu.
 * Les affiches des ravisseurs se déduisent du niveau des alliés.
 */
export interface WallSeries {
  id: string
  /** Affiches de la série ; `beaten` = nombre de victoires, 0 si l'affiche manque. */
  posters: { id: string; beaten: number }[]
  complete: boolean
  /** Ravisseurs de la Ligne : un bonus de série en plus, sans compter pour le mur complet. */
  extra?: true
}

let known: { bosses: unknown; allies: unknown; series: WallSeries[] } | null = null
export function wallSeries(state: GameState): WallSeries[] {
  const { bosses, allies } = state.permanent
  // Le mur ne change qu'à un duel gagné, mais la production le consulte à chaque instant.
  if (known?.bosses === bosses && known.allies === allies) return known.series
  const fresh = hang(bosses, allies)
  known = { bosses, allies, series: fresh }
  return fresh
}

function hang(bosses: GameState['permanent']['bosses'], allies: GameState['permanent']['allies']): WallSeries[] {
  const series = (id: string, posters: WallSeries['posters']): WallSeries => ({ id, posters, complete: posters.every((p) => p.beaten > 0) })
  const kidnappers = (line: boolean) => ALLIES.filter((ally) => !!ally.station === line).map((ally) => ({ id: ally.id, beaten: (allies[ally.id]?.level ?? 0) > 0 ? 1 : 0 }))
  return [
    ...BOSS_LOOKS.map((look) => series(look, BOSSES.filter((b) => b.look === look).map((b) => ({ id: b.id, beaten: bosses[b.id] ?? 0 })))),
    series('kidnappers', kidnappers(false)),
    { ...series('line', kidnappers(true)), extra: true },
  ]
}

/** Primes : +10 % par série complète. */
export const wallBountyMultiplier = (state: GameState): number => 1 + WALL.seriesBounty * wallSeries(state).filter((s) => s.complete).length
/** Production : ×1,25 quand toutes les affiches sont au mur (celles de la Ligne sont en plus). */
export const wallProductionMultiplier = (state: GameState): number => (wallSeries(state).every((s) => s.complete || s.extra) ? WALL.fullProduction : 1)

/**
 * Le chef qui se présente, d'après un tirage `roll` entre 0 et 1. Une fois sur deux au moins,
 * c'est un chef qui manque encore au mur.
 */
export function pickBoss(roll: number, beaten: Record<string, number>): BossDef {
  const missing = BOSSES.filter((b) => !beaten[b.id])
  const share = missing.length ? WALL.newBossShare : 0
  const [list, k] = roll < share ? [missing, roll / share] : [BOSSES, (roll - share) / (1 - share)]
  return list[Math.min(list.length - 1, Math.floor(k * list.length))]
}
