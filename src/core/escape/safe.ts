import type { Rng } from '../rng'

/** Le coffre-fort (GDD §6.8) : tourner la molette, s'arrêter sur le « clic ». Angles en degrés. */
export const SAFE = {
  numbers: 3,
  /** Le cran tient à ce nombre de degrés près, et un peu plus à chaque essai abandonné. */
  notch: 7,
  notchPerSlip: 3,
  /** L'aiguille commence à trembler à cette distance. */
  feel: 60,
  /** Il faut rester dessus ce temps. */
  steadyMs: 550,
  /** Un cran de la molette, pour le bruit. */
  tick: 9,
} as const

/** Écart entre deux angles, de -180 à 180. */
export const turn = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180
/** Combinaison : chaque numéro est loin du précédent, un coup à droite, un coup à gauche. */
export function pickCombination(rng: Rng): number[] {
  const numbers: number[] = []
  let at = 0
  for (let i = 0; i < SAFE.numbers; i++) numbers.push((at = (at + (i % 2 ? -1 : 1) * (100 + rng() * 75) + 720) % 360))
  return numbers
}
export const notchSize = (slips: number): number => Math.min(20, SAFE.notch + SAFE.notchPerSlip * slips)
export const onNotch = (angle: number, target: number, slips = 0): boolean => Math.abs(turn(angle, target)) <= notchSize(slips)
/** Force du tremblement, de 0 (loin) à 1 (dessus). */
export const tremble = (angle: number, target: number): number => Math.max(0, 1 - Math.abs(turn(angle, target)) / SAFE.feel) ** 1.6
