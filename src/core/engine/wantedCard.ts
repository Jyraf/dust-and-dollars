import { ALLIES } from '../../content/allies'
import { ACHIEVEMENTS } from '../../content/achievements'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { wallSeries } from './wall'

/** Longueur maximale du nom sur la carte. */
export const OUTLAW_NAME_MAX = 22

/** Ce qu'affiche la carte WANTED à partager (GDD §9.7). */
export interface WantedCard {
  /** Nom choisi, ou vide. */
  name: string
  town: string
  townNumber: number
  /** Dollars gagnés depuis toujours : la récompense. */
  reward: Decimal
  kills: number
  /** Meilleur temps en duel (ms) ; 0 = aucun duel gagné. */
  bestReactionMs: number
  posters: { found: number; total: number }
  allies: { saved: number; total: number }
  achievements: { done: number; total: number }
}

export const cleanOutlawName = (name: string): string => name.replace(/\s+/g, ' ').trimStart().slice(0, OUTLAW_NAME_MAX)

export function wantedCard(state: GameState): WantedCard {
  const { stats, allies, achievements, settings } = state.permanent
  const posters = wallSeries(state).flatMap((s) => s.posters)
  return {
    name: settings.outlawName.trim(),
    town: state.layer1.townName,
    townNumber: state.layer1.townsFounded + 1,
    reward: stats.totalEarned,
    kills: stats.kills,
    bestReactionMs: stats.bestReactionMs,
    posters: { found: posters.filter((p) => p.beaten > 0).length, total: posters.length },
    allies: { saved: ALLIES.filter((a) => (allies[a.id]?.level ?? 0) > 0).length, total: ALLIES.length },
    achievements: { done: Object.keys(achievements).length, total: ACHIEVEMENTS.length },
  }
}
