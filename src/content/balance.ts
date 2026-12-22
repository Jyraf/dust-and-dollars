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
  buildingVisualTiers: [1, 25, 50, 100, 200],

  /** Bandits : PV(L) = hpBase × hpGrowth^(L−1), prime(L) = bountyBase × bountyGrowth^(L−1). */
  banditHpBase: 4,
  banditHpGrowth: 1.6,
  banditBountyBase: 4,
  banditBountyGrowth: 2,
  /** Niveau choisi : le plus haut tel que PV ≤ shotsPerKill × dégâts. */
  banditShotsPerKill: 12,

  /** Coup critique. */
  baseCritChance: 0.02,
  critCap: 0.75,

  /** Seuil des lingots d'or (GDD D14, option B ; relevé à l'étape 9 pour compenser les événements). Le changer demande une migration : lingots = floor(10 × (L / seuil)^0,4). */
  ingotFactor: 10,
  ingotThreshold: 2e13,
  ingotExponent: 0.4,

  /** Bonus de production par succès obtenu (additif). */
  achievementProdBonus: 0.01,

  /** Aucun enlèvement avant ce temps de jeu (GDD §6.1, cible C10). */
  firstKidnappingMs: 20 * 60_000,

  /** Une absence plus courte ne rapporte rien (GDD §11). */
  offlineMinMs: 60_000,
  /** Jeu ouvert mais figé (veille) : durée rattrapée à 100 % ; au-delà, règles hors-ligne. */
  openCatchUpMs: 3_600_000,

  /** Autosauvegarde (ms). */
  autosaveMs: 30_000,
} as const
