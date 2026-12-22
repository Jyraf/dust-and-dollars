import type { GameState } from '../state/types'

/** Rappel de sauvegarde (GDD §15.5) : la partie ne vit que dans ce navigateur. Durées en temps de jeu. */
const HOUR = 3_600_000
export const BACKUP = { firstMs: HOUR, afterSaveMs: 5 * HOUR, laterMs: 2 * HOUR } as const

export const backupDue = (state: GameState): boolean => state.permanent.stats.playTimeMs >= state.permanent.nextBackupAt

export function postponeBackup(state: GameState, delayMs: number): GameState {
  return { ...state, permanent: { ...state.permanent, nextBackupAt: state.permanent.stats.playTimeMs + delayMs } }
}
