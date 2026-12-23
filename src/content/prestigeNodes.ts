/**
 * Arbre de prestige (GDD §10.5) : 22 nœuds à niveaux, une racine et 4 branches. Coûts en lingots d'or.
 * Ajouter un nœud = une ligne ici et ses textes (`nodes.<id>`).
 */
export type NodeEffectType =
  // Multiplicateurs : valeur^niveau.
  | 'prodMult'
  | 'bountyMult'
  | 'fameMult'
  | 'costMult'
  | 'eventFreqMult'
  | 'eventDurationMult'
  | 'duelGainMult'
  | 'goldenChanceMult'
  // Ajouts : valeur × niveau.
  | 'critAdd'
  | 'critCapAdd'
  | 'bossReactionAdd'
  | 'rescueReactionAdd'
  | 'offlineCapAdd'
  | 'offlineRateAdd'
  | 'streakMaxAdd'
  | 'streakGraceAdd'
  | 'shotShareAdd'
  | 'goldenSecondsAdd'

export interface NodeEffect {
  type: NodeEffectType
  /** Valeur pour un niveau. */
  value: number
}

export type NodeBranch = 'root' | 'economy' | 'trigger' | 'bounties' | 'pioneer'

export interface PrestigeNodeDef {
  id: string
  branch: NodeBranch
  parent: string | null
  maxLevel: number
  /** Coût du niveau 1, puis × growth à chaque niveau (arrondi à l'entier). */
  cost: number
  growth: number
  effects: readonly NodeEffect[]
  sprite: string
}

export const PRESTIGE_NODES: readonly PrestigeNodeDef[] = [
  { id: 'R0', branch: 'root', parent: null, maxLevel: 1, cost: 1, growth: 1, effects: [{ type: 'prodMult', value: 1.5 }, { type: 'bountyMult', value: 1.5 }], sprite: 'deco.flag' },

  { id: 'E1', branch: 'economy', parent: 'R0', maxLevel: 25, cost: 3, growth: 2.2, effects: [{ type: 'prodMult', value: 1.25 }], sprite: 'building.stagecoach.1' },
  { id: 'E2', branch: 'economy', parent: 'E1', maxLevel: 5, cost: 25, growth: 4, effects: [{ type: 'costMult', value: 0.95 }], sprite: 'building.generalStore.1' },
  { id: 'E3', branch: 'economy', parent: 'E2', maxLevel: 10, cost: 30, growth: 3.5, effects: [{ type: 'prodMult', value: 1.5 }], sprite: 'event.giantNugget' },
  { id: 'E4', branch: 'economy', parent: 'E3', maxLevel: 3, cost: 300, growth: 4, effects: [{ type: 'prodMult', value: 1.5 }], sprite: 'building.ranch.1' },
  { id: 'E5', branch: 'economy', parent: 'E4', maxLevel: 1, cost: 2_000, growth: 1, effects: [{ type: 'prodMult', value: 2 }], sprite: 'building.bank.5' },

  { id: 'G1', branch: 'trigger', parent: 'R0', maxLevel: 20, cost: 3, growth: 2.2, effects: [{ type: 'fameMult', value: 1.4 }], sprite: 'icon.revolver.1' },
  { id: 'G2', branch: 'trigger', parent: 'G1', maxLevel: 5, cost: 25, growth: 3, effects: [{ type: 'critAdd', value: 0.01 }, { type: 'streakMaxAdd', value: 0.05 }], sprite: 'icon.scarf.2' },
  { id: 'G3', branch: 'trigger', parent: 'G2', maxLevel: 5, cost: 40, growth: 3.5, effects: [{ type: 'fameMult', value: 2.8 }, { type: 'shotShareAdd', value: 0.002 }], sprite: 'icon.revolver.3' },
  { id: 'G4', branch: 'trigger', parent: 'G3', maxLevel: 3, cost: 400, growth: 5, effects: [{ type: 'fameMult', value: 1.8 }, { type: 'streakMaxAdd', value: 0.1 }], sprite: 'icon.belt.3' },
  { id: 'G5', branch: 'trigger', parent: 'G4', maxLevel: 1, cost: 3_000, growth: 1, effects: [{ type: 'critAdd', value: 0.1 }, { type: 'critCapAdd', value: 0.1 }, { type: 'streakGraceAdd', value: 3_000 }], sprite: 'icon.revolver.5' },
  { id: 'G6', branch: 'trigger', parent: 'G5', maxLevel: 1, cost: 50_000, growth: 1, effects: [{ type: 'fameMult', value: 5 }], sprite: 'icon.hat.5' },

  { id: 'P1', branch: 'bounties', parent: 'R0', maxLevel: 20, cost: 4, growth: 2.2, effects: [{ type: 'bountyMult', value: 1.25 }, { type: 'goldenSecondsAdd', value: 0.5 }], sprite: 'event.wantedPoster' },
  { id: 'P2', branch: 'bounties', parent: 'P1', maxLevel: 3, cost: 100, growth: 5, effects: [{ type: 'bountyMult', value: 1.5 }, { type: 'goldenChanceMult', value: 1.25 }], sprite: 'event.whisky' },
  { id: 'P3', branch: 'bounties', parent: 'P2', maxLevel: 4, cost: 300, growth: 3, effects: [{ type: 'bossReactionAdd', value: 25 }, { type: 'duelGainMult', value: 1.5 }], sprite: 'icon.boots.3' },
  { id: 'P4', branch: 'bounties', parent: 'P3', maxLevel: 5, cost: 150, growth: 3.5, effects: [{ type: 'bountyMult', value: 2 }, { type: 'goldenSecondsAdd', value: 2 }], sprite: 'building.sheriff.1' },

  { id: 'Q1', branch: 'pioneer', parent: 'R0', maxLevel: 6, cost: 10, growth: 3, effects: [{ type: 'offlineCapAdd', value: 2 }], sprite: 'icon.horse.2' },
  { id: 'Q2', branch: 'pioneer', parent: 'Q1', maxLevel: 5, cost: 50, growth: 3, effects: [{ type: 'eventFreqMult', value: 1.1 }], sprite: 'event.goldenCoach' },
  { id: 'Q3', branch: 'pioneer', parent: 'Q2', maxLevel: 2, cost: 200, growth: 10, effects: [{ type: 'rescueReactionAdd', value: 25 }], sprite: 'deco.notice' },
  { id: 'Q4', branch: 'pioneer', parent: 'Q3', maxLevel: 2, cost: 500, growth: 4, effects: [{ type: 'offlineRateAdd', value: 0.1 }], sprite: 'building.saloon.1' },
  { id: 'Q5', branch: 'pioneer', parent: 'Q4', maxLevel: 1, cost: 1_500, growth: 1, effects: [{ type: 'eventDurationMult', value: 1.5 }], sprite: 'event.elixir' },
  { id: 'Q6', branch: 'pioneer', parent: 'Q5', maxLevel: 1, cost: 25_000, growth: 1, effects: [{ type: 'offlineCapAdd', value: 12 }], sprite: 'building.railroad.1' },
]

export const PRESTIGE_NODES_BY_ID: Record<string, PrestigeNodeDef> = Object.fromEntries(PRESTIGE_NODES.map((n) => [n.id, n]))
