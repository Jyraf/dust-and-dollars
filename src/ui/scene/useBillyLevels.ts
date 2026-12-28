import { useMemo } from 'react'
import { BILLY_LAYERS, type BillyLayer } from '../../assets/sprites/billy'
import { gearLook } from '../../core/formulas/modifiers'
import { useGame } from '../../store/gameStore'

/** Dessin de chaque pièce visible sur Billy. */
export function useBillyLevels(): Record<BillyLayer, number> {
  // L'équipement ne change qu'à un achat : inutile de tout recalculer à chaque pas du jeu.
  const equipment = useGame((s) => s.game.run.equipment), mythics = useGame((s) => s.game.permanent.mythics)
  return useMemo(() => {
    const { game } = useGame.getState()
    return Object.fromEntries(BILLY_LAYERS.map((layer) => [layer, gearLook(game, layer)])) as Record<BillyLayer, number>
  }, [equipment, mythics])
}
