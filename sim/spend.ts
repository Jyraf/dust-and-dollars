/**
 * Dépense des lingots par le joueur simulé (GDD §12.1) : niveau par niveau, il prend le meilleur gain de revenu
 * par lingot, mesuré sur la ville qu'il vient de quitter et pondéré par la part production / clic de celle-ci.
 * Pour atteindre un nœud encore verrouillé, il évalue le lot « ancêtres manquants + nœud ».
 */
import { PRESTIGE_NODES, type PrestigeNodeDef } from '../src/content/prestigeNodes'
import { buyNode } from '../src/core/engine/prestige'
import { costModifier, duelGainMultiplier, eventDurationMultiplier, eventFrequencyMultiplier, nodeLevel } from '../src/core/formulas/modifiers'
import { nodePath } from '../src/core/formulas/prestige'
import { totalProduction } from '../src/core/formulas/buildings'
import { clickIncomePerSecond, withStreak } from './player'
import { withoutBuffs } from '../src/core/engine/events'
import type { GameState } from '../src/core/state/types'

/** Part des chefs de gang dans les gains d'événements : 5 % × 30 min contre 35 % × 10 min, virevoltants compris. */
export const DUEL_SHARE = 0.2

export function spendIngots(state: GameState, lastTown: GameState, cps: number): GameState {
  const { stats } = lastTown.run
  const total = stats.earned.toNumber()
  const clickShare = cps > 0 ? stats.earnedFromClicks.toNumber() / total : 0
  const eventShare = stats.earnedFromEvents.toNumber() / total
  const productionShare = stats.earnedFromProduction.toNumber() / total

  const calm = withStreak(withoutBuffs(lastTown), cps)
  /** Logarithme du revenu de la ville quittée avec cet arbre (un rabais compte comme un surplus de production). */
  const score = (nodes: Record<string, number>): number => {
    const probe: GameState = { ...calm, layer1: { ...lastTown.layer1, nodes } }
    return (
      productionShare * Math.log(totalProduction(probe).toNumber()) +
      (clickShare > 0 ? clickShare * Math.log(clickIncomePerSecond(probe, cps).toNumber()) : 0) +
      // Les gains d'événements suivent la production ; fréquence, durée et duels s'y ajoutent.
      eventShare * Math.log(totalProduction(probe).toNumber() * eventFrequencyMultiplier(probe) * eventDurationMultiplier(probe)) +
      eventShare * DUEL_SHARE * Math.log(duelGainMultiplier(probe)) -
      Math.log(costModifier(probe))
    )
  }

  let current = state
  for (;;) {
    const { nodes, ingots } = current.layer1
    const base = score(nodes)
    let best: PrestigeNodeDef[] | null = null
    let bestValue = 0
    for (const def of PRESTIGE_NODES) {
      if (nodeLevel(current, def.id) >= def.maxLevel) continue
      const { path, cost } = nodePath(current, def)
      if (ingots.lt(cost)) continue
      const after = { ...nodes }
      for (const n of path) after[n.id] = (after[n.id] ?? 0) + 1
      const value = (score(after) - base) / cost.toNumber()
      if (value > bestValue) {
        bestValue = value
        best = path
      }
    }
    if (!best) return current
    for (const def of best) current = buyNode(current, def.id)
  }
}
