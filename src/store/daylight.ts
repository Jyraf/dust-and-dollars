import { nightAt } from '../content/daylight'
import { hasLaw } from '../core/formulas/territory'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/** Part de nuit actuelle (0 à 1) ; toujours 0 si le joueur a désactivé le cycle. */
export function currentNight(): number {
  const { settings, stats } = useGame.getState().game.permanent
  if (hasLaw(useGame.getState().game, 'curfew')) return 1
  return settings.dayNight ? nightAt(stats.playTimeMs + useUi.getState().timeShiftMs) : 0
}

/** Par petits pas : la rue se fond d'un pas à l'autre, sans tout redessiner dix fois par seconde au crépuscule. */
export function useNight(): number {
  const shift = useUi((s) => s.timeShiftMs)
  return useGame((s) => hasLaw(s.game, 'curfew') ? 1 : (s.game.permanent.settings.dayNight ? Math.round(nightAt(s.game.permanent.stats.playTimeMs + shift) * 24) / 24 : 0))
}
