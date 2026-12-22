import { useEffect } from 'react'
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
