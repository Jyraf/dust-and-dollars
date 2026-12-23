import type { GainDef } from './events'

/**
 * Constantes d'équilibrage globales (GDD §4, §3, §10, §12).
 * C'est ici qu'on règle le rythme du jeu sans toucher à la logique.
 */
export const BALANCE = {
  /** Durée d'un tick de jeu (ms). */
  tickMs: 100,

  /** Croissance du coût des bâtiments à chaque achat. */
  buildingCostGrowth: 1.15,
  /** Paliers de quantité qui doublent la production d'un bâtiment (puis tous les 100 au-delà du dernier). */
  buildingMilestones: [25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500],
  buildingMilestoneStepAfter: 100,
  /** Un bâtiment apparaît en silhouette à cette fraction de son coût de base (gains de la ville). */
  buildingSilhouetteRatio: 0.33,
  /** Paliers visuels d'un bâtiment dans la ville. */
  buildingVisualTiers: [1, 25, 50, 100, 200, 300, 400, 500],

  /** Un tir = un bandit abattu : prime = base × renommée × bonus de prime (GDD §3). */
  banditBounty: 1.5,
  /** Niveau du bandit : 1 + floor(offset + log2(renommée)). Il change l'allure, pas la prime. */
  banditLevelOffset: 2.34,
  /** Chaque tir rapporte aussi cette part de la production par seconde, plus un peu par niveau de bandit (donc avec la renommée)… */
  shotProductionShare: 0.01,
  shotSharePerLevel: 0.0002,
  shotShareMax: 0.03,
  /** … dans la limite de ce nombre de tirs par seconde (autoclickers). */
  shotProductionPerSecond: 10,

  /** Série (GDD §3.6) : un tir = un cran ; pleine, elle ajoute `streakBonus` à la production. */
  streakShots: 100,
  streakBonus: 0.2,
  /** Sans tir pendant ce temps, la série redescend, d'un cran toutes les `streakDecayMs`. */
  streakGraceMs: 2_000,
  streakDecayMs: 100,

  /** Bandit en or (GDD §3.7) : chance qu'il remplace le suivant, et ce qu'il rapporte en plus de la prime. */
  goldenChance: 0.004,
  goldenGain: { productionSeconds: 10, bounties: 20 } as GainDef,

  /** Coup critique : multiplie le gain du tir. */
  critMultiplier: 10,
  baseCritChance: 0.02,
  critCap: 0.75,

  /** Seuil des lingots d'or (GDD D14, option B ; relevé à l'étape 9 pour compenser les événements, puis en v1.20 pour la série et les bandits en or). Le changer demande une migration : lingots = floor(10 × (L / seuil)^0,4). */
  ingotFactor: 10,
  ingotThreshold: 2.5e13,
  ingotExponent: 0.4,

  /** Bonus de production par succès obtenu (additif). */
  achievementProdBonus: 0.01,

  /** Une absence plus courte ne rapporte rien (GDD §11). */
  offlineMinMs: 60_000,
  /** Jeu ouvert mais figé (veille) : durée rattrapée à 100 % ; au-delà, règles hors-ligne. */
  openCatchUpMs: 3_600_000,

  /** Autosauvegarde (ms). */
  autosaveMs: 30_000,
} as const
