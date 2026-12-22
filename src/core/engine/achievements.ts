import { ACHIEVEMENTS } from '../../content/achievements'
import type { GameState } from '../state/types'

export interface AchievementCheck {
  state: GameState
  /** Identifiants des succès obtenus par cette vérification, dans l'ordre du contenu. */
  unlocked: string[]
}

/**
 * Évalue les succès non encore obtenus (GDD §8). Fonction pure : `now` est injecté.
 * Renvoie l'état inchangé (même référence) si rien n'est débloqué.
 */
export function checkAchievements(state: GameState, now: number): AchievementCheck {
  const owned = state.permanent.achievements
  const unlocked: string[] = []
  for (const def of ACHIEVEMENTS) {
    if (owned[def.id] === undefined && def.condition(state)) unlocked.push(def.id)
  }
  if (unlocked.length === 0) return { state, unlocked }
  const achievements = { ...owned }
  for (const id of unlocked) achievements[id] = now
  return { state: { ...state, permanent: { ...state.permanent, achievements } }, unlocked }
}

export function achievementCount(state: GameState): number {
  return Object.keys(state.permanent.achievements).length
}
