import { create } from 'zustand'
import { gameStorage, useGame } from './gameStore'

/**
 * Affichage allégé (GDD §15.4) : même jeu, mais la rue bouge moins. En réglage automatique, il s'active tout seul
 * quand l'appareil n'arrive pas à suivre, et cet appareil s'en souvient.
 */
const KEY = 'dust-lite'

export interface FrameMeterOptions { warmUpMs: number; windowMs: number; minFps: number; strikes: number }
/** Le démarrage est toujours lourd : on attend. Un téléphone en économie d'énergie plafonne à 30 images : ce n'est pas un retard. */
const DEFAULTS: FrameMeterOptions = { warmUpMs: 6_000, windowMs: 4_000, minFps: 25, strikes: 2 }
/** Au-delà, l'onglet était caché ou l'appareil en veille : la mesure ne vaut rien. */
const HOLE_MS = 2_000

/** À appeler à chaque image ; vrai quand l'appareil est trop lent plusieurs mesures de suite. */
export function createFrameMeter({ warmUpMs, windowMs, minFps, strikes }: FrameMeterOptions = DEFAULTS): (now: number) => boolean {
  let begun: number | undefined, from = 0, last = 0, frames = 0, bad = 0
  return (now) => {
    begun ??= now
    if (now - begun < warmUpMs || now - last > HOLE_MS) {
      from = last = now
      frames = 0
      return false
    }
    last = now
    frames++
    if (now - from < windowMs) return false
    bad = (frames * 1_000) / (now - from) < minFps ? bad + 1 : 0
    from = now
    frames = 0
    return bad >= strikes
  }
}

/** Compter les images coûte : on regarde un court moment au début, puis de temps en temps. */
const LOOK_MS = 16_000
const REST_MS = 180_000

/** Surveille la vitesse de l'appareil et allège l'affichage s'il ne suit pas. */
export function watchSpeed(): () => void {
  let raf = 0, timer = 0
  const look = () => {
    if (useGame.getState().game.permanent.settings.quality !== 'auto' || useSlowDevice.getState().slow || document.hidden) return rest()
    const tooSlow = createFrameMeter(), until = performance.now() + LOOK_MS
    const frame = (now: number) => {
      if (tooSlow(now)) return markSlow()
      if (now > until) return rest()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  }
  const rest = () => { timer = window.setTimeout(look, REST_MS) }
  look()
  return () => {
    cancelAnimationFrame(raf)
    window.clearTimeout(timer)
  }
}

const remembered = (): boolean => {
  try { return gameStorage()?.getItem(KEY) === '1' } catch { return false }
}

const useSlowDevice = create<{ slow: boolean }>(() => ({ slow: remembered() }))

export function markSlow(): void {
  if (useSlowDevice.getState().slow) return
  useSlowDevice.setState({ slow: true })
  try { gameStorage()?.setItem(KEY, '1') } catch { /* Stockage plein ou refusé : on mesurera de nouveau la prochaine fois. */ }
}

export const isLite = (): boolean => {
  const { quality } = useGame.getState().game.permanent.settings
  return quality === 'light' || (quality === 'auto' && useSlowDevice.getState().slow)
}

export function useLite(): boolean {
  const quality = useGame((s) => s.game.permanent.settings.quality), slow = useSlowDevice((s) => s.slow)
  return quality === 'light' || (quality === 'auto' && slow)
}
