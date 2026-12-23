import { useLayoutEffect } from 'react'
import { useGame } from '../store/gameStore'
import { dress } from './looks/looks'

const SYSTEM = '(prefers-color-scheme: dark)'

/** Pose le style choisi et la classe `theme-dark` sur <html> selon l'option, ou selon l'appareil (GDD §14.1). */
export function useTheme() {
  const style = useGame((s) => s.game.permanent.settings.style)
  useLayoutEffect(() => dress(style), [style])
  const theme = useGame((s) => s.game.permanent.settings.theme)
  useLayoutEffect(() => {
    const system = window.matchMedia(SYSTEM)
    const apply = () => document.documentElement.classList.toggle('theme-dark', theme === 'dark' || (theme === 'auto' && system.matches))
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])
}
