/**
 * Combat en coop (GDD §9.12). Règles partagées par le jeu et par le serveur
 * (server/src/raid.ts) : ce fichier ne dépend de rien. Temps en ms réelles, à l'heure du serveur.
 */
export const RAID = {
  /** Entre l'alerte et le début du combat. */
  gatherMs: 120_000,
  fightMs: 90_000,
  /** Après la fin, le serveur accepte encore les derniers tirs en route. */
  graceMs: 4_000,
  /** D'une alerte à la suivante, pour tout le groupe. */
  everyMs: 3_600_000,
  /** Vie apportée par chaque combattant ; un retardataire en apporte moins. */
  hpPerFighter: 800,
  /** Au moins cette part, même pour celui qui arrive à la dernière seconde. */
  minShare: 0.1,
  /** Un inscrit qui n'a pas paru au bout de ce délai ne compte plus. */
  noShowMs: 10_000,
  weakDamage: 5,
  /** Aucune limite de clics pour le joueur ; le serveur écarte seulement l'impossible. */
  maxDamagePerSecond: 100,
  /** Le point faible change de place. */
  weakMs: 3_000,
  /** Salve : on prévient, puis tirer pendant la salve laisse sonné. */
  warnMs: 1_100,
  volleyMs: 1_500,
  stunMs: 3_000,
} as const

export interface RaidFighterRow {
  damage: number
  share: number
  /** Dernier signe de vie. */
  seenAt: number
}

export const fightStart = (startedAt: number): number => startedAt + RAID.gatherMs
export const fightEnd = (startedAt: number): number => fightStart(startedAt) + RAID.fightMs

/** Part de vie apportée par quelqu'un qui arrive maintenant. */
export const shareAt = (startedAt: number, now: number): number => Math.max(RAID.minShare, Math.min(1, (fightEnd(startedAt) - now) / RAID.fightMs))

/** Vie de l’ennemi ; les inscrits qui ne sont pas venus cessent vite de compter. */
export function raidHp(fighters: readonly RaidFighterRow[], startedAt: number, now: number): number {
  const start = fightStart(startedAt), late = now > start + RAID.noShowMs
  const shares = fighters.filter((f) => !late || f.seenAt >= start).reduce((sum, f) => sum + f.share, 0)
  return Math.max(1, Math.round(RAID.hpPerFighter * shares))
}

/** Hasard reproductible : tout le groupe voit les mêmes salves et les mêmes points faibles. */
const chance = (seed: number, n: number): number => {
  const s = Math.sin((seed % 100_003) * 12.9898 + n * 78.233) * 43_758.5453
  return s - Math.floor(s)
}

/** Début des avertissements, en ms depuis le début du combat : une salve toutes les 14 à 20 s. */
export function volleys(startedAt: number): number[] {
  const times: number[] = []
  for (let at = 9_000 + chance(startedAt, 0) * 4_000; at < RAID.fightMs - 6_000; at += 14_000 + chance(startedAt, times.length) * 6_000) times.push(Math.round(at))
  return times
}

/** Ce que font les canons à cet instant du combat. */
export function cannons(startedAt: number, elapsed: number): 'calm' | 'warning' | 'firing' {
  for (const at of volleys(startedAt)) {
    if (elapsed >= at && elapsed < at + RAID.warnMs) return 'warning'
    if (elapsed >= at + RAID.warnMs && elapsed < at + RAID.warnMs + RAID.volleyMs) return 'firing'
  }
  return 'calm'
}

/** Le fort et le gang se relaient : d'une heure à la suivante, et d'un jour à l'autre à la même heure. */
export const raidEnemy = (startedAt: number): 'fort' | 'gang' => ((Math.floor(startedAt / 3_600_000) + Math.floor(startedAt / 86_400_000)) % 2 ? 'gang' : 'fort')
/** Lequel des `count` chefs mène le gang cette fois. */
export const raidChief = (startedAt: number, count: number): number => Math.floor(chance(startedAt, 900) * count)

/** Place du point faible parmi `count`, jamais deux fois la même de suite. */
export function weakSpot(startedAt: number, elapsed: number, count: number): number {
  const turn = Math.max(0, Math.floor(elapsed / RAID.weakMs))
  let spot = Math.floor(chance(startedAt, 500) * count)
  for (let i = 1; i <= turn; i++) spot = (spot + 1 + Math.floor(chance(startedAt, 500 + i) * (count - 1))) % count
  return spot
}
