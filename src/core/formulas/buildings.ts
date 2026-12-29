import { BALANCE } from '../../content/balance'
import { BUILDINGS, type BuildingDef } from '../../content/buildings'
import { Decimal } from '../numbers/decimal'
import type { BuyMode, GameState } from '../state/types'
import { LAW } from '../../content/laws'
import { hasLaw } from './territory'
import { buildingAllyMultiplier, costModifier, isBuilt, monopolyMultiplier, perState, productionMultiplier } from './modifiers'

/** Coût total de `amount` unités quand on en possède déjà `owned`. */
export function buildingCost(def: BuildingDef, owned: number, amount: number, modifier = 1): Decimal {
  if (amount <= 0) return new Decimal(0)
  return Decimal.sumGeometricSeries(amount, def.baseCost * modifier, BALANCE.buildingCostGrowth, owned)
}

/** Nombre maximal d'unités achetables avec `money`. */
export function maxAffordable(def: BuildingDef, owned: number, money: Decimal, modifier = 1): number {
  const count = Decimal.affordGeometricSeries(money, def.baseCost * modifier, BALANCE.buildingCostGrowth, owned)
  let n = Math.max(0, Math.floor(count.toNumber()))
  // Sécurité contre les erreurs d'arrondi aux frontières.
  while (n > 0 && buildingCost(def, owned, n, modifier).gt(money)) n--
  return n
}

export interface PurchaseQuote {
  amount: number
  cost: Decimal
  affordable: boolean
}

/** Exemplaires permis de chaque bâtiment : « Petites villes » les limite. */
export const buildingLimit = (state: GameState): number => (hasLaw(state, 'smallTowns') ? LAW.smallTowns.max : Infinity)

/** Quantité et coût affichés sur le bouton d'achat selon le mode. */
export function quotePurchase(state: GameState, def: BuildingDef, mode: BuyMode): PurchaseQuote {
  const owned = state.run.buildings[def.id] ?? 0
  const modifier = costModifier(state), room = buildingLimit(state) - owned
  if (room <= 0) return { amount: 0, cost: new Decimal(0), affordable: false }
  if (mode === 'max') {
    const amount = Math.min(room, maxAffordable(def, owned, state.run.dollars, modifier))
    if (amount === 0) {
      const cost = buildingCost(def, owned, 1, modifier)
      return { amount: 1, cost, affordable: false }
    }
    return { amount, cost: buildingCost(def, owned, amount, modifier), affordable: true }
  }
  const amount = Math.min(room, mode), cost = buildingCost(def, owned, amount, modifier)
  return { amount, cost, affordable: state.run.dollars.gte(cost) }
}

/** Nombre de paliers de quantité atteints. */
export function milestonesReached(count: number): number {
  const list = BALANCE.buildingMilestones
  let reached = list.filter((m) => count >= m).length
  const last = list[list.length - 1]
  if (count >= last) reached += Math.floor((count - last) / BALANCE.buildingMilestoneStepAfter)
  return reached
}

/** Prochain palier de quantité (pour l'affichage). */
export function nextMilestone(count: number): number {
  const list = BALANCE.buildingMilestones
  const next = list.find((m) => m > count)
  if (next !== undefined) return next
  const last = list[list.length - 1]
  const step = BALANCE.buildingMilestoneStepAfter
  return last + (Math.floor((count - last) / step) + 1) * step
}

/** Production d'un type de bâtiment ($/s), avant allié et multiplicateurs globaux. */
export function buildingProduction(def: BuildingDef, count: number): Decimal {
  if (count <= 0) return new Decimal(0)
  return new Decimal(def.baseProduction).mul(count).mul(Decimal.pow(2, milestonesReached(count)))
}

/** Multiplicateur de production globale (GDD §7), agrégé dans modifiers.ts. */
export function globalProductionMultiplier(state: GameState): Decimal {
  return new Decimal(productionMultiplier(state))
}

/** Production réelle de `count` exemplaires d'un bâtiment ($/s), tous multiplicateurs compris. */
export function buildingOutput(state: GameState, def: BuildingDef, count: number): Decimal {
  return buildingProduction(def, count).mul(buildingAllyMultiplier(state, def.id) * monopolyMultiplier(state, def.id)).mul(globalProductionMultiplier(state))
}

/** Production totale ($/s). */
export const totalProduction = perState((state: GameState): Decimal => {
  let sum = new Decimal(0)
  for (const def of BUILDINGS) {
    sum = sum.add(buildingProduction(def, state.run.buildings[def.id] ?? 0).mul(buildingAllyMultiplier(state, def.id) * monopolyMultiplier(state, def.id)))
  }
  return sum.mul(globalProductionMultiplier(state))
})

export type BuildingVisibility = 'hidden' | 'silhouette' | 'revealed'

/** En vente : tous, sauf ceux qu'une gare de la Ligne doit d'abord ouvrir. */
export const isForSale = (state: GameState, def: BuildingDef): boolean => !def.station || isBuilt(state, def.station)

/** Déblocage progressif (GDD §4.4). */
export function buildingVisibility(state: GameState, def: BuildingDef, index: number): BuildingVisibility {
  const owned = state.run.buildings[def.id] ?? 0
  if (!isForSale(state, def)) return 'hidden'
  if (index === 0 || owned > 0) return 'revealed'
  const earned = state.run.stats.earned
  if (earned.gte(def.baseCost)) return 'revealed'
  if (earned.gte(def.baseCost * BALANCE.buildingSilhouetteRatio)) {
    return state.permanent.revealedBuildings.includes(def.id) ? 'revealed' : 'silhouette'
  }
  return 'hidden'
}

/** Palier visuel atteint (0 si aucun bâtiment). */
export function visualTier(count: number): number {
  return BALANCE.buildingVisualTiers.filter((t) => count >= t).length
}
