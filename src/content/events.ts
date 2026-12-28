/**
 * Événements aléatoires et bonus temporaires (GDD §9). Tous positifs.
 * Ajouter un événement = une ligne ici, ses textes (`events.<id>`) et son sprite (`event.<id>`).
 */
export type BuffId = 'goldRush' | 'coffee' | 'elixir' | 'triggerHappy' | 'wanted' | 'glory' | 'tune'

export interface BuffDef {
  id: BuffId
  /** `time` : le compteur est en ms. `kills` : en bandits abattus. */
  unit: 'time' | 'kills'
  effect: { type: 'prodMult' | 'bountyMult'; value: number } | { type: 'alwaysCrit' }
}

export const BUFFS: readonly BuffDef[] = [
  { id: 'goldRush', unit: 'time', effect: { type: 'prodMult', value: 7 } },
  { id: 'coffee', unit: 'time', effect: { type: 'prodMult', value: 4 } },
  { id: 'elixir', unit: 'time', effect: { type: 'prodMult', value: 2 } },
  { id: 'triggerHappy', unit: 'time', effect: { type: 'alwaysCrit' } },
  { id: 'wanted', unit: 'kills', effect: { type: 'bountyMult', value: 25 } },
  // Lancé par le joueur, avec l'Étoile du shérif (GDD §5.9).
  { id: 'glory', unit: 'time', effect: { type: 'prodMult', value: 3 } },
  // Le piano de Lucky Lou, allié mythique (GDD §6.8).
  { id: 'tune', unit: 'time', effect: { type: 'prodMult', value: 2 } },
]

export type EventId = 'goldenCoach' | 'giantNugget' | 'coffee' | 'elixir' | 'whisky' | 'wantedPoster' | 'gangBoss' | 'trainHeist'

/** Gain = max(production pendant N secondes, N primes du bandit courant), hors bonus temporaires. */
export interface GainDef {
  productionSeconds: number
  bounties: number
}

export type EventEffect =
  | ({ type: 'gain' } & GainDef)
  | { type: 'buff'; buff: BuffId; amount: number }
  | { type: 'duel' }
  | { type: 'heist' }

export interface EventDef {
  id: EventId
  weight: number
  effect: EventEffect
}

export const EVENTS: readonly EventDef[] = [
  { id: 'goldenCoach', weight: 20, effect: { type: 'gain', productionSeconds: 240, bounties: 300 } },
  { id: 'giantNugget', weight: 20, effect: { type: 'buff', buff: 'goldRush', amount: 77_000 } },
  { id: 'coffee', weight: 10, effect: { type: 'buff', buff: 'coffee', amount: 120_000 } },
  { id: 'elixir', weight: 10, effect: { type: 'buff', buff: 'elixir', amount: 300_000 } },
  { id: 'whisky', weight: 10, effect: { type: 'buff', buff: 'triggerHappy', amount: 15_000 } },
  { id: 'wantedPoster', weight: 10, effect: { type: 'buff', buff: 'wanted', amount: 50 } },
  { id: 'gangBoss', weight: 10, effect: { type: 'duel' } },
  { id: 'trainHeist', weight: 10, effect: { type: 'heist' } },
]

export const EVENTS_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, EventDef>

export const EVENT_TIMING = {
  /** Délai entre deux événements (ms), avant la fréquence de la Ceinture. */
  delayMs: [180_000, 480_000],
  /** Durée pendant laquelle un événement reste cliquable (ms réelles). */
  visibleMs: 12_000,
  tumbleweedDelayMs: [60_000, 180_000],
  /** Temps de traversée du virevoltant (ms réelles). */
  tumbleweedVisibleMs: 9_000,
} as const

export const TUMBLEWEED_GAIN: GainDef = { productionSeconds: 15, bounties: 30 }

/** Attaque du train (GDD §9.10). Temps en ms réelles. */
export const HEIST = {
  /** Le temps de lire la consigne : les clics ne comptent pas encore. */
  readyMs: 2_000,
  /** Tous les clics comptent, sans plafond (choix du joueur). */
  grabMs: 15_000,
  /** Butin d'un sac, donc d'un clic. */
  bag: { productionSeconds: 6, bounties: 7 } as GainDef,
} as const

/** Récompenses du siège en coop (GDD §9.12) ; ses règles sont dans raid.ts. */
export const RAID_REWARD = {
  /** Pour `perDamage` dégâts, un quart d'heure de tir. L'argent suit les dégâts, étape par étape. */
  gain: { productionSeconds: 1_800, bounties: 1_500 } as GainDef,
  perDamage: 22_500,
  /** À chaque étape passée. */
  medals: [2, 2, 2, 6],
  /** À la première victoire du jour. */
  chests: 1,
} as const

/** Duels (GDD §9.4 et §9.5). Temps en ms. */
export const DUEL = {
  /** Face-à-face des regards avant un duel ordinaire : le second regard entre, les yeux se plissent, Billy répond. */
  intro: { secondMs: 200, squintMs: 800, answerMs: 1_050, fullMs: 1_700 },
  waitMs: [2_000, 6_000],
  bossReactionMs: 600,
  bossReactionPerWin: 20,
  bossReactionMin: 300,
  bossGain: { productionSeconds: 900, bounties: 2_000 } as GainDef,
  rescueReactionMs: 440,
  rescueReactionPerLevel: 20,
  rescueReactionPerDefeat: 25,
  rescueReactionMax: 700,
  /** Touches nécessaires pour vaincre le ravisseur, par niveau visé (1 à 5). */
  rescueRounds: [1, 2, 3, 4, 5],
  /** Le ravisseur s'échauffe : il tire plus vite après chaque touche, sans passer sous le minimum. */
  rescueReactionPerHit: 10,
  rescueReactionMin: 280,
  /** À partir de ce niveau visé, le ravisseur crie parfois un faux signal (une manche sur deux), pendant `feintMs`. */
  feintFromLevel: 3,
  feintChance: 0.5,
  feintMs: 550,
  /** Attente du signal aux manches suivantes, et pause entre deux manches (ms). */
  nextWaitMs: [1_200, 4_000],
  roundPauseMs: 1_100,
  /** Une Veste de ce niveau encaisse une balle ; un Revolver de ce niveau compte pour une touche. */
  vestShieldLevel: 4,
  revolverHitLevel: 5,
  /** Délai avant de retenter un sauvetage raté (temps de jeu). */
  rescueRetryMs: 60_000,
} as const

/** Noms des chefs de gang : prénom + épithète. */
