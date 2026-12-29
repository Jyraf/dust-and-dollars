/**
 * Siège en coop (GDD §9.12). Règles partagées par le jeu et par le serveur
 * (server/src/raid.ts) : ce fichier ne dépend de rien. Temps en ms réelles, à l'heure du serveur.
 */
export const RAID = {
  /** Dégâts à infliger à chaque étape, par combattant attendu : une demi-heure de tir en tout. */
  stageHp: [9_000, 10_500, 12_000, 13_500],
  /** Chaque ennemi est un peu plus coriace que le précédent, jusqu'à moitié plus. */
  tougher: 0.05,
  tougherMax: 1.5,
  /** On compte au siège suivant ceux qui ont fait au moins cette part des dégâts. */
  minPart: 0.05,
  /** Au tout premier siège, on compte ceux qui ont joué récemment. */
  recentMs: 3 * 86_400_000,
  weakDamage: 5,
  /** Avec au moins un ami présent, la cible jaune vaut un tir de plus. */
  friendBonus: 1,
  /** Sans signe de vie depuis ce délai, un ami n'est plus là. */
  hereMs: 12_000,
  /** Aucune limite de clics pour le joueur ; le serveur écarte seulement l'impossible. */
  maxDamagePerSecond: 100,
  /** Après une longue coupure, on ne rattrape pas plus que ce temps d'un coup. */
  catchUpMs: 120_000,
  /** Le point faible change de place. */
  weakMs: 3_000,
  /** Salve : on prévient, puis tirer pendant la salve laisse sonné. Une par période, à un moment variable. */
  volleyEveryMs: 17_000,
  warnMs: 1_100,
  volleyMs: 1_500,
  stunMs: 3_000,
  /** Les canons laissent ce répit à celui qui arrive, et après chaque étape. */
  arrivalMs: 4_000,
  /** Train : la cible court ce temps-là vers sa place suivante, puis y reste jusqu'au changement. */
  runMs: 1_900,
} as const

export const STAGES = RAID.stageHp.length
/** Ce qu'il faut abattre, dans l'ordre. */
export const RAID_STAGES = {
  fort: ['palisade', 'towers', 'gate', 'chief'],
  gang: ['wheels', 'armour', 'gun', 'chief'],
  train: ['caboose', 'cannon', 'safe', 'chief'],
} as const
export type RaidEnemy = keyof typeof RAID_STAGES

/** Vie d'une étape : fixée au lancement, elle ne bouge plus. `number` compte les sièges du groupe à partir de 1. */
export const stageHp = (stage: number, crowd: number, number: number): number =>
  Math.round(RAID.stageHp[stage] * crowd * Math.min(RAID.tougherMax, 1 + RAID.tougher * (number - 1)))

/** Combien de combattants attendre au prochain siège, d'après les dégâts de chacun au précédent. */
export function crowdOf(damages: readonly number[]): number {
  const total = damages.reduce((sum, d) => sum + d, 0)
  return Math.max(1, damages.filter((d) => d > 0 && d >= total * RAID.minPart).length)
}

/** Valeur de la cible jaune avec `friends` amis présents. */
export const weakDamage = (friends: number): number => RAID.weakDamage + (friends > 0 ? RAID.friendBonus : 0)

/** Hasard reproductible : tout le groupe voit les mêmes salves et les mêmes points faibles. */
const chance = (seed: number, n: number): number => {
  const s = Math.sin((seed % 100_003) * 12.9898 + (n % 1_000_003) * 78.233) * 43_758.5453
  return s - Math.floor(s)
}

/** Début de l'avertissement de la salve numéro `n`. */
export const volleyAt = (siege: number, n: number): number => n * RAID.volleyEveryMs + Math.round(3_000 + chance(siege, n) * 6_000)
/** Début de l'avertissement de la salve de cette période, passée ou à venir. */
export const lastVolley = (siege: number, now: number): number => volleyAt(siege, Math.floor(now / RAID.volleyEveryMs))

/** Ce que font les canons à cet instant ; pour le train, le sifflet puis le tunnel. */
export function cannons(siege: number, now: number): 'calm' | 'warning' | 'firing' {
  const since = now - lastVolley(siege, now)
  return since < 0 || since >= RAID.warnMs + RAID.volleyMs ? 'calm' : since < RAID.warnMs ? 'warning' : 'firing'
}

const ENEMIES: readonly RaidEnemy[] = ['fort', 'gang', 'train']
/** Le fort, le gang et le train se relaient. */
export const raidEnemy = (number: number): RaidEnemy => ENEMIES[(number - 1) % ENEMIES.length]!
/** Lequel des `count` chefs commande cette fois. */
export const raidChief = (siege: number, count: number): number => Math.floor(chance(siege, 900) * count)

export const weakTurn = (now: number): number => Math.floor(now / RAID.weakMs)
/** Place du point faible parmi `count` : un tour sur deux dans chaque moitié, donc jamais deux fois de suite la même. */
export function weakSpot(siege: number, turn: number, count: number): number {
  const side = turn % 2, places = Math.ceil((count - side) / 2)
  return side + 2 * Math.floor(chance(siege, turn) * places)
}

/** Où court la cible du train, parmi ses arrêts `stops` : la même pour tout le groupe. `way` : 1 vers l'avant, -1 vers l'arrière, 0 à l'arrêt. */
export function runner(siege: number, now: number, stops: readonly number[]): { x: number; way: -1 | 0 | 1 } {
  const turn = weakTurn(now), from = stops[weakSpot(siege, turn - 1, stops.length)]!, to = stops[weakSpot(siege, turn, stops.length)]!
  const t = Math.min(1, (now - turn * RAID.weakMs) / RAID.runMs)
  return { x: from + (to - from) * t, way: t === 1 ? 0 : to > from ? 1 : -1 }
}
