import { BALANCE } from '../../content/balance'
import { PRESTIGE_NODES, PRESTIGE_NODES_BY_ID, type PrestigeNodeDef } from '../../content/prestigeNodes'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { ingotGainBonus, nodeLevel } from './modifiers'

/** Lingots et arbre de prestige (GDD §10.1 et §10.5). */

/** Lingots correspondant à un total de dollars gagnés : floor(10 × (L / seuil)^0,4). */
export function totalIngots(totalEarned: Decimal): Decimal {
  if (totalEarned.lte(0)) return new Decimal(0)
  // La petite marge relative absorbe les erreurs d'arrondi de la puissance aux valeurs exactes.
  return totalEarned.div(BALANCE.ingotThreshold).pow(BALANCE.ingotExponent).mul(BALANCE.ingotFactor * (1 + 1e-12)).floor()
}

/** Dollars gagnés au total nécessaires pour atteindre `ingots` lingots (réciproque de totalIngots). */
export function dollarsForIngots(ingots: Decimal): Decimal {
  return ingots.div(BALANCE.ingotFactor).pow(1 / BALANCE.ingotExponent).mul(BALANCE.ingotThreshold)
}

/** Lingots gagnés si l'on fonde une nouvelle ville maintenant. */
export function ingotGain(state: GameState): Decimal {
  return Decimal.max(0, totalIngots(state.permanent.stats.totalEarned).sub(state.layer1.ingotsEarned))
}

/** Lingots offerts en plus par les Routes. Ils ne comptent pas dans `ingotsEarned`, sinon ils manqueraient à la ville suivante. */
export const ingotBonus = (state: GameState): Decimal => ingotGain(state).mul(ingotGainBonus(state)).floor()

/** Coût du niveau `level` (1 = premier). */
export function nodeCost(def: PrestigeNodeDef, level: number): Decimal {
  return new Decimal(Math.round(def.cost * def.growth ** (level - 1)))
}

export interface NodeQuote {
  level: number
  /** null si le nœud est au niveau maximum. */
  cost: Decimal | null
  /** Le parent a au moins 1 niveau. */
  unlocked: boolean
  affordable: boolean
}

/** Devis du niveau suivant, avec une bourse donnée (par défaut : les lingots en poche). */
export function quoteNode(state: GameState, def: PrestigeNodeDef, ingots: Decimal = state.layer1.ingots): NodeQuote {
  const level = nodeLevel(state, def.id)
  const unlocked = def.parent === null || nodeLevel(state, def.parent) > 0
  const cost = level >= def.maxLevel ? null : nodeCost(def, level + 1)
  return { level, cost, unlocked, affordable: unlocked && cost !== null && ingots.gte(cost) }
}

/** Achats nécessaires, dans l'ordre, pour gagner un niveau de `def` : ancêtres manquants, puis lui-même. */
export function nodePath(state: GameState, def: PrestigeNodeDef): { path: PrestigeNodeDef[]; cost: Decimal } {
  const path = [def]
  for (let id = def.parent; id !== null && nodeLevel(state, id) === 0; id = PRESTIGE_NODES_BY_ID[id].parent) {
    path.unshift(PRESTIGE_NODES_BY_ID[id])
  }
  const cost = path.reduce((sum, n) => sum.add(nodeCost(n, nodeLevel(state, n.id) + 1)), new Decimal(0))
  return { path, cost }
}

/** Nœuds dont on pourrait gagner un niveau avec cette bourse, ancêtres compris ; du plus cher au moins cher. */
export function reachableNodes(state: GameState, ingots: Decimal): PrestigeNodeDef[] {
  return PRESTIGE_NODES.filter((def) => nodeLevel(state, def.id) < def.maxLevel)
    .map((def) => ({ def, cost: nodePath(state, def).cost }))
    .filter(({ cost }) => cost.lte(ingots))
    .sort((a, b) => b.cost.cmp(a.cost))
    .map(({ def }) => def)
}

/** Nœuds dont un niveau est achetable avec cette bourse. */
export function affordableNodes(state: GameState, ingots: Decimal = state.layer1.ingots): PrestigeNodeDef[] {
  return PRESTIGE_NODES.filter((def) => quoteNode(state, def, ingots).affordable)
}

