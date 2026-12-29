import { useSyncExternalStore } from 'react'
import type { GameState } from '../core/state/types'
import { useGame } from './gameStore'

/**
 * La partie, pour la boutique et les panneaux : deux fois par seconde quand seul le temps passe, tout de suite
 * quand le joueur fait quelque chose. Les redessiner à chaque pas du jeu occupait un téléphone à plein temps.
 */
const EVERY_MS = 500

/** Ce que le joueur (ou une victoire) change : l'interface doit répondre sans attendre. */
export function changed(a: GameState, b: GameState): boolean {
  const [p, q] = [a.permanent, b.permanent]
  return a.run.buildings !== b.run.buildings || a.run.equipment !== b.run.equipment || a.run.rescued !== b.run.rescued || a.run.mythicAlly !== b.run.mythicAlly || p.trackedAlly !== q.trackedAlly || a.layer1 !== b.layer1
    || p.settings !== q.settings || p.allies !== q.allies || p.trinkets !== q.trinkets || p.mythics !== q.mythics || p.forge !== q.forge || p.line !== q.line || p.bosses !== q.bosses
    || p.achievements !== q.achievements || p.contracts !== q.contracts || p.expeditions !== q.expeditions || p.companion.active !== q.companion.active || p.companion.second.id !== q.companion.second.id
}

let shown = useGame.getState().game
let shownAt = -Infinity
const listeners = new Set<() => void>()
useGame.subscribe(({ game }) => {
  if (game === shown) return
  const now = performance.now()
  if (now - shownAt < EVERY_MS && !changed(shown, game)) return
  shown = game
  shownAt = now
  listeners.forEach((listener) => listener())
})
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useCalmGame = (): GameState => useSyncExternalStore(subscribe, () => shown)
