import { useEffect, useSyncExternalStore } from 'react'
import { useGame } from '../store/gameStore'

const SYSTEM = '(prefers-reduced-motion: reduce)'

/** Pose la classe `reduce-motion` sur <html> si l'option ou le réglage du système le demande (GDD §14.4). */
export function useReducedMotion() {
  const option = useGame((s) => s.game.permanent.settings.reduceMotion)
  useEffect(() => {
    const system = window.matchMedia(SYSTEM)
    const apply = () => document.documentElement.classList.toggle('reduce-motion', option || system.matches)
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [option])
}

const watch = (changed: () => void) => {
  const system = window.matchMedia(SYSTEM)
  system.addEventListener('change', changed)
  return () => system.removeEventListener('change', changed)
}
/** Vrai si les animations sont réduites, pour ce qui est animé par le code et non par la feuille de style. */
export function useStill(): boolean {
  const option = useGame((s) => s.game.permanent.settings.reduceMotion)
  return useSyncExternalStore(watch, () => window.matchMedia(SYSTEM).matches) || option
}
