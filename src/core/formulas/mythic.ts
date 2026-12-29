import { townsEver } from './territory'
import { EQUIPMENT_MAX_LEVEL } from '../../content/equipment'
import { MYTHIC, MYTHICS } from '../../content/mythic'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { equipmentLevel, mythicLevel } from './modifiers'

/** La Forge (GDD §5.10) : une seule cagnotte, puis le joueur choisit la pièce. */
export const mythicCount = (state: GameState): number => MYTHICS.filter((def) => mythicLevel(state, def.id) > 0).length
export const mythicStars = (state: GameState): number => MYTHICS.reduce((sum, def) => sum + Math.max(0, mythicLevel(state, def.id) - 1), 0)
export const forgeOpen = (state: GameState): boolean => townsEver(state) >= MYTHIC.towns
/** Les huit pièces réunies, la Forge ne fait plus que des étoiles. */
export const forgeStars = (state: GameState): boolean => mythicCount(state) === MYTHICS.length

/** Le prix dépend de ce qu'on possède déjà, pas de la pièce : l'ordre est libre, et une cagnotte entamée ne renchérit pas. */
export function forgeCost(state: GameState): Decimal {
  const count = mythicCount(state)
  const base = new Decimal(MYTHIC.cost).mul(new Decimal(MYTHIC.growth).pow(Math.min(count, MYTHICS.length - 1)))
  return forgeStars(state) ? base.mul(new Decimal(MYTHIC.starGrowth).pow(mythicStars(state) + 1)) : base
}
export const forgeMissing = (state: GameState): Decimal => Decimal.max(0, forgeCost(state).sub(state.permanent.forge))
/** Cagnotte pleine : il ne reste qu'à choisir. */
export const forgeReady = (state: GameState): boolean => forgeOpen(state) && forgeMissing(state).lte(0)

/** Ce qu'un versement prendrait : une part de ce que le joueur peut verser. Une part de la bourse remplirait tout dès qu'il est riche. */
export const forgeAmount = (state: GameState, share: number): Decimal =>
  forgeOpen(state) ? Decimal.max(0, Decimal.min(state.run.dollars, forgeMissing(state)).mul(share)) : new Decimal(0)

/** Pourquoi cet emplacement ne peut pas être choisi : pièce normale pas au maximum, ou étoiles pas encore ouvertes. */
export function forgeLock(state: GameState, id: string): 'level' | 'set' | null {
  if (mythicLevel(state, id) > 0) return forgeStars(state) ? null : 'set'
  return equipmentLevel(state, id) < EQUIPMENT_MAX_LEVEL ? 'level' : null
}
