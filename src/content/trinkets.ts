/**
 * Accessoires et malles (GDD §5.9). Un accessoire trouvé est au niveau 1, chaque doublon lui en donne un.
 * Ajouter un accessoire = une ligne ici, ses textes (`trinkets.<id>`) et son dessin (`trinket.<id>`).
 */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export type TrinketEffectType =
  | 'shotShare'
  | 'crit'
  | 'production'
  | 'companionSpeed'
  | 'buffDuration'
  | 'nightProduction'
  | 'offlineCap'
  | 'goldenChance'
  | 'goldenAgain'
  | 'lostDuel'
  | 'glory'
  | 'dynamite'
  | 'streak'
  | 'eventFreq'
  | 'buildingCost'
  | 'dayProduction'
  | 'chestChance'
  | 'duelSlow'
  | 'silverBullet'
  | 'heistTime'

export interface TrinketDef {
  id: string
  rarity: Rarity
  effect: TrinketEffectType
  /** Effet aux niveaux 1 et 5 ; les niveaux du milieu sont répartis régulièrement. Parts, heures (offlineCap), secondes (glory, dynamite, heistTime) ou millisecondes (duelSlow). */
  range: readonly [number, number]
}

export const TRINKET_MAX_LEVEL = 5
export const TRINKET_SLOTS = 3

export const TRINKETS: readonly TrinketDef[] = [
  { id: 'toothpick', rarity: 'common', effect: 'shotShare', range: [0.001, 0.003] },
  { id: 'horseshoe', rarity: 'common', effect: 'crit', range: [0.01, 0.03] },
  { id: 'canteen', rarity: 'common', effect: 'production', range: [0.01, 0.04] },
  { id: 'harmonica', rarity: 'common', effect: 'companionSpeed', range: [0.04, 0.12] },
  { id: 'spurs', rarity: 'common', effect: 'streak', range: [0.02, 0.06] },
  { id: 'cowbell', rarity: 'common', effect: 'eventFreq', range: [0.03, 0.1] },
  { id: 'pocketWatch', rarity: 'rare', effect: 'buffDuration', range: [0.05, 0.15] },
  { id: 'lantern', rarity: 'rare', effect: 'nightProduction', range: [0.05, 0.12] },
  { id: 'pillow', rarity: 'rare', effect: 'offlineCap', range: [1, 3] },
  { id: 'quill', rarity: 'rare', effect: 'buildingCost', range: [0.02, 0.06] },
  { id: 'sundial', rarity: 'rare', effect: 'dayProduction', range: [0.03, 0.08] },
  { id: 'goldTooth', rarity: 'epic', effect: 'goldenChance', range: [0.2, 0.6] },
  { id: 'dice', rarity: 'epic', effect: 'goldenAgain', range: [0.1, 0.3] },
  { id: 'ace', rarity: 'epic', effect: 'lostDuel', range: [0.3, 0.7] },
  { id: 'compass', rarity: 'epic', effect: 'chestChance', range: [0.01, 0.03] },
  { id: 'mirror', rarity: 'epic', effect: 'duelSlow', range: [20, 60] },
  { id: 'star', rarity: 'legendary', effect: 'glory', range: [15, 30] },
  { id: 'dynamite', rarity: 'legendary', effect: 'dynamite', range: [2, 4] },
  { id: 'silverBullet', rarity: 'legendary', effect: 'silverBullet', range: [0.01, 0.03] },
  { id: 'whistle', rarity: 'legendary', effect: 'heistTime', range: [2, 5] },
]

export const TRINKETS_BY_ID: Record<string, TrinketDef> = Object.fromEntries(TRINKETS.map((def) => [def.id, def]))

/** Chances de chaque rareté, de la plus courante à la plus rare. */
export const RARITIES: readonly { id: Rarity; chance: number }[] = [
  { id: 'common', chance: 0.6 },
  { id: 'rare', chance: 0.28 },
  { id: 'epic', chance: 0.1 },
  { id: 'legendary', chance: 0.02 },
]

export const CHESTS = {
  /** Chance qu'un bandit en or laisse une malle. */
  goldenChance: 0.04,
  /** Un légendaire au plus tard à cette malle. */
  pity: 50,
  /** Collection complète : la malle contient ces secondes de production. */
  fallback: { productionSeconds: 300, bounties: 500 },
  /** Dynamite : une explosion tous les N tirs. */
  dynamiteShots: 100,
  /** Balle en argent : le critique touché vaut autant de fois plus. */
  silverMult: 10,
  /** Attente après une heure de gloire (ms). */
  gloryWaitMs: 300_000,
} as const
