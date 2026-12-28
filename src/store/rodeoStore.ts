import { create } from 'zustand'
import { canRide } from '../core/engine/companions'
import { useDuel } from './duelStore'
import { useEscape } from './escapeStore'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Déroulement du rodéo (GDD §6.7), en temps réel et hors de la sauvegarde. La physique est dans core/escape/rodeo.ts,
 * le résultat dans core/engine/companions.ts.
 */
export interface Rodeo {
  id: string
  /** `ready` : en selle, la bête attend. `ride` : ça secoue. `fallen` : à terre. `held` : elle se calme. `tamed` : la fiche. */
  phase: 'ready' | 'ride' | 'fallen' | 'held' | 'tamed'
  falls: number
  /** Essai du debug : rien n'est enregistré. */
  rehearsal: boolean
}
interface RodeoStore {
  rodeo: Rodeo | null
  start: (id: string, rehearsal?: boolean) => void
  /** Le premier appui lâche la bête. */
  go: () => void
  fall: () => void
  hold: () => void
  leave: () => void
}
export const FALLEN_MS = 1_500
const HELD_MS = 1_100
let timer: number | undefined

export const useRodeo = create<RodeoStore>((set, get) => {
  const patch = (change: Partial<Rodeo>) => set((s) => ({ rodeo: s.rodeo && { ...s.rodeo, ...change } }))
  const later = (from: Rodeo['phase'], to: Rodeo['phase'], ms: number) => { timer = window.setTimeout(() => { if (get().rodeo?.phase === from) patch({ phase: to }) }, ms) }
  return {
    rodeo: null,
    start: (id, rehearsal = false) => {
      const { game, eventsPaused, setEventsPaused } = useGame.getState()
      if (get().rodeo || eventsPaused || useDuel.getState().duel || useEscape.getState().escape || (!rehearsal && !canRide(game, id))) return
      setEventsPaused(true)
      useUi.getState().closePanel()
      set({ rodeo: { id, phase: 'ready', falls: rehearsal ? 0 : (game.permanent.companion.falls[id] ?? 0), rehearsal } })
    },
    go: () => { if (get().rodeo?.phase === 'ready') patch({ phase: 'ride' }) },
    fall: () => {
      const { rodeo } = get()
      if (rodeo?.phase !== 'ride') return
      if (!rodeo.rehearsal) useGame.getState().fallOff(rodeo.id)
      patch({ phase: 'fallen', falls: rodeo.falls + 1 })
      later('fallen', 'ready', FALLEN_MS)
    },
    hold: () => {
      const { rodeo } = get()
      if (rodeo?.phase !== 'ride') return
      if (!rodeo.rehearsal) useGame.getState().tameCompanion(rodeo.id)
      patch({ phase: 'held' })
      later('held', 'tamed', HELD_MS)
    },
    leave: () => {
      if (!get().rodeo) return
      window.clearTimeout(timer)
      useGame.getState().setEventsPaused(false)
      set({ rodeo: null })
    },
  }
})
