import { useLayoutEffect } from 'react'
import { useGame } from '../store/gameStore'

const SYSTEM = '(prefers-color-scheme: dark)'

/** Pose la classe `theme-dark` sur <html> selon l'option, ou selon l'appareil (GDD §14.1). */
export function useTheme() {
  const theme = useGame((s) => s.game.permanent.settings.theme)
  useLayoutEffect(() => {
    const system = window.matchMedia(SYSTEM)
    const apply = () => document.documentElement.classList.toggle('theme-dark', theme === 'dark' || (theme === 'auto' && system.matches))
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])
}
