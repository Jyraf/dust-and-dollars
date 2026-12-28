import { create } from 'zustand'
import { HEIST } from '../content/events'
import { trinketValue } from '../core/formulas/modifiers'
import type { Decimal } from '../core/numbers/decimal'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Déroulement de l'attaque du train (GDD §9.10), en temps réel et hors de la sauvegarde.
 * Le butin est calculé et encaissé par core/engine/events.ts.
 */
export interface Heist {
  phase: 'ready' | 'grab' | 'over'
  /** Sacs ramassés : un par clic. */
  bags: number
  /** Fin de la phase en cours (performance.now()). */
  endsAt: number
  /** Temps pour ramasser, Sifflet compris (ms). */
  grabMs: number
  gain?: Decimal
  /** Meilleur score battu. */
  record?: boolean
}

interface HeistStore {
  heist: Heist | null
  start: () => void
  /** Clic ou Espace : ramasse un sac. Faux si le clic n'a pas compté. */
  grab: () => boolean
  close: () => void
}

let timer: number | undefined
/** À la fin, on ignore les clics un instant : le joueur martèle encore. */
const GRACE_MS = 700
let overAt = 0

export const useHeist = create<HeistStore>((set, get) => {
  const next = (heist: Heist, after: () => void, ms: number) => {
    set({ heist: { ...heist, endsAt: performance.now() + ms } })
    timer = window.setTimeout(after, ms)
  }
  const finish = () => {
    const { heist } = get()
    if (!heist) return
    overAt = performance.now()
    set({ heist: { ...heist, phase: 'over', ...useGame.getState().resolveHeist(heist.bags) } })
  }

  return {
    heist: null,

    start: () => {
      if (get().heist || useGame.getState().eventsPaused) return
      window.clearTimeout(timer)
      useGame.getState().setEventsPaused(true)
      useUi.getState().closePanel()
      const grabMs = HEIST.grabMs + trinketValue(useGame.getState().game, 'heistTime') * 1_000
      const heist: Heist = { phase: 'ready', bags: 0, endsAt: 0, grabMs }
      next(heist, () => next({ ...heist, phase: 'grab' }, finish, grabMs), HEIST.readyMs)
    },

    grab: () => {
      const { heist } = get()
      // Onglet ralenti : le minuteur peut sonner en retard, mais les clics s'arrêtent à l'heure.
      if (heist?.phase !== 'grab' || performance.now() >= heist.endsAt) return false
      set({ heist: { ...heist, bags: heist.bags + 1 } })
      return true
    },

    close: () => {
      if (get().heist?.phase !== 'over' || performance.now() - overAt < GRACE_MS) return
      useGame.getState().setEventsPaused(false)
      set({ heist: null })
    },
  }
})
