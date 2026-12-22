import { nightAt } from '../content/daylight'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/** Part de nuit actuelle (0 à 1) ; toujours 0 si le joueur a désactivé le cycle. */
export function currentNight(): number {
  const { settings, stats } = useGame.getState().game.permanent
  return settings.dayNight ? nightAt(stats.playTimeMs + useUi.getState().timeShiftMs) : 0
}

export function useNight(): number {
  const shift = useUi((s) => s.timeShiftMs)
  return useGame((s) => (s.game.permanent.settings.dayNight ? nightAt(s.game.permanent.stats.playTimeMs + shift) : 0))
}
