import { create } from 'zustand'
import { MYTHIC_ALLIES, type EscapeKind } from '../content/mythicAllies'
import { isTied } from '../core/engine/mythicAllies'
import { useDuel } from './duelStore'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Déroulement de la libération d'un allié (GDD §6.8), en temps réel et hors de la sauvegarde.
 * Les règles de chaque mini-jeu sont dans core/escape, le résultat dans core/engine/mythicAllies.ts.
 */
export interface Escape {
  allyId: string
  kind: EscapeKind
  /** `play` : on joue. `boom` : la mèche vient de sauter. `opening` : les liens tombent. `free` : libre. */
  phase: 'play' | 'boom' | 'opening' | 'free'
  /** Essais ratés : le suivant est un peu plus facile. */
  slips: number
  /** Charges déjà coupées. */
  charge: number
  /** La dynamite lui a sauté au nez au moins une fois. */
  messy: boolean
  /** Essai du debug : rien n'est enregistré. */
  rehearsal: boolean
}

interface EscapeStore {
  escape: Escape | null
  start: (allyId: string, rehearsal?: boolean) => void
  /** Un raté : seulement compté, la partie en cours continue. */
  slip: () => void
  boom: () => void
  nextCharge: () => void
  free: () => void
  /** Partir : une fois libre, ou en le laissant attaché pour plus tard. */
  leave: () => void
}

/** Le temps de voir la fumée. */
const BOOM_MS = 1_700
/** Et celui de voir tomber les cordes, ou la porte s'ouvrir. */
const OPEN_MS = 950
let timer: number | undefined

export const useEscape = create<EscapeStore>((set, get) => {
  const patch = (change: Partial<Escape>) => set((s) => ({ escape: s.escape && { ...s.escape, ...change } }))
  const count = () => {
    const { escape } = get()
    if (!escape) return
    if (!escape.rehearsal) useGame.getState().slipEscape(escape.allyId)
    patch({ slips: escape.slips + 1 })
  }
  return {
    escape: null,
    start: (allyId, rehearsal = false) => {
      const { game, eventsPaused, setEventsPaused } = useGame.getState()
      const def = MYTHIC_ALLIES[allyId]
      if (!def || get().escape || eventsPaused || useDuel.getState().duel || (!rehearsal && !isTied(game, allyId))) return
      setEventsPaused(true)
      useUi.getState().closePanel()
      set({ escape: { allyId, kind: def.escape, phase: 'play', slips: rehearsal ? 0 : game.permanent.allies[allyId]!.slips, charge: 0, messy: false, rehearsal } })
    },
    slip: () => { if (get().escape?.phase === 'play') count() },
    boom: () => {
      if (get().escape?.phase !== 'play') return
      count()
      patch({ phase: 'boom', messy: true })
      timer = window.setTimeout(() => { if (get().escape?.phase === 'boom') patch({ phase: 'play' }) }, BOOM_MS)
    },
    nextCharge: () => patch({ charge: (get().escape?.charge ?? 0) + 1 }),
    free: () => {
      const { escape } = get()
      if (escape?.phase !== 'play') return
      if (!escape.rehearsal) useGame.getState().freeAlly(escape.allyId)
      patch({ phase: 'opening' })
      timer = window.setTimeout(() => { if (get().escape?.phase === 'opening') patch({ phase: 'free' }) }, OPEN_MS)
    },
    leave: () => {
      const { escape } = get()
      if (!escape) return
      window.clearTimeout(timer)
      // Il a renoncé à celui-ci : le prochain sera plus simple.
      if (escape.phase === 'play' && escape.kind !== 'lock') count()
      useGame.getState().setEventsPaused(false)
      set({ escape: null })
    },
  }
})

// Le ravisseur battu, on passe tout de suite aux liens.
useDuel.subscribe(({ duel: now }, { duel: before }) => {
  if (!now && before?.target.kind === 'mythic' && before.target.star === 0 && before.outcome?.type === 'win') useEscape.getState().start(before.target.allyId)
})
