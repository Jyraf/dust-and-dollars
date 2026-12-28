/**
 * Le battement de la rue : dix fois par seconde, juste après le pas du jeu (GDD §15.4).
 * Tout ce qui s'anime image par image s'y accroche. La page ne se redessine alors qu'une fois par battement,
 * au lieu d'une fois par minuterie ou par animation CSS : c'est ce qui coûtait le plus cher aux petits appareils.
 */
type Listener = (now: number) => void
const listeners = new Set<Listener>()

export function onBeat(listener: Listener): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function beat(now: number): void {
  for (const listener of listeners) listener(now)
}
