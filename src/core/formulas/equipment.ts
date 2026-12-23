import { BALANCE } from '../../content/balance'
import { EQUIPMENT_MAX_LEVEL, type EquipmentSlotDef } from '../../content/equipment'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { equipmentCostModifier, equipmentLevel } from './modifiers'

export interface EquipmentQuote {
  /** Niveau actuel (0 à 5). */
  level: number
  /** Niveau proposé à l'achat, ou null si l'emplacement est au maximum. */
  nextLevel: number | null
  cost: Decimal | null
  affordable: boolean
}

export function quoteEquipment(state: GameState, def: EquipmentSlotDef): EquipmentQuote {
  const level = equipmentLevel(state, def.id)
  if (level >= EQUIPMENT_MAX_LEVEL) return { level, nextLevel: null, cost: null, affordable: false }
  const cost = new Decimal(def.costs[level]).mul(equipmentCostModifier(state))
  return { level, nextLevel: level + 1, cost, affordable: state.run.dollars.gte(cost) }
}

export type EquipmentVisibility = 'hidden' | 'silhouette' | 'revealed'

/**
 * Déblocage progressif, comme les bâtiments (GDD §5) : un emplacement apparaît en silhouette à 33 %
 * du coût de son niveau 1 (dollars gagnés dans la ville), révélé à 100 % ou dès qu'on en possède un niveau.
 */
export function equipmentVisibility(state: GameState, def: EquipmentSlotDef): EquipmentVisibility {
  if (equipmentLevel(state, def.id) > 0) return 'revealed'
  const earned = state.run.stats.earned
  const first = def.costs[0]
  if (earned.gte(first)) return 'revealed'
  if (earned.gte(first * BALANCE.buildingSilhouetteRatio)) return 'silhouette'
  return 'hidden'
}
