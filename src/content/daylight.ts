/** Cycle du jour et de la nuit (GDD §14.7), en minutes de jeu. */
const MINUTE = 60_000
const CYCLE = { length: 12, dusk: 5.5, night: 6.5, dawn: 10.5, day: 11.5 } as const
export const DAY_MS = CYCLE.length * MINUTE

/** Part de nuit, de 0 (plein jour) à 1 (nuit noire), par petits pas pour ne pas redessiner sans arrêt. */
export function nightAt(ms: number): number {
  const t = (ms / MINUTE) % CYCLE.length
  const k = t < CYCLE.dusk || t >= CYCLE.day ? 0 : t < CYCLE.night ? t - CYCLE.dusk : t < CYCLE.dawn ? 1 : CYCLE.day - t
  return Math.round(k * k * (3 - 2 * k) * 40) / 40
}
