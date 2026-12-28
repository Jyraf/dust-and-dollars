import type { Rng } from '../rng'

/** La serrure (GDD §6.8) : on maintient pour lever une goupille, on lâche dans la zone dorée. Hauteurs de 0 à 1. */
export interface Pin {
  /** Temps pour monter tout en haut (ms). */
  riseMs: number
  zone: readonly [number, number]
  /** Ampleur de son tremblement, et nombre de secousses pendant la montée. */
  shake: number
  shakes: number
}
/** De plus en plus nerveuses. */
const NERVES = [
  { riseMs: 1_700, size: 0.22, shake: 0 },
  { riseMs: 1_450, size: 0.21, shake: 0.012 },
  { riseMs: 1_250, size: 0.2, shake: 0.02 },
  { riseMs: 1_100, size: 0.2, shake: 0.028 },
] as const
export const LOCK_PINS = NERVES.length

/** Une goupille neuve ; chaque raté agrandit un peu la zone. */
export function cutPin(rng: Rng, rank: number, slips = 0): Pin {
  const { riseMs, size, shake } = NERVES[Math.min(rank, NERVES.length - 1)]!
  const wide = Math.min(0.34, size * (1 + 0.15 * slips)), low = 0.42 + rng() * (0.9 - wide - 0.42)
  return { riseMs, zone: [low, low + wide], shake, shakes: 3 }
}
export const pinHeight = ({ riseMs, shake, shakes }: Pin, heldMs: number): number => {
  const t = Math.min(1, Math.max(0, heldMs / riseMs))
  return Math.max(0, Math.min(1, t + shake * Math.sin(t * shakes * 2 * Math.PI)))
}
/** Tenue trop longtemps, elle saute et retombe toute seule. */
export const pinSprung = (pin: Pin, heldMs: number): boolean => heldMs >= pin.riseMs
export const pinSet = (pin: Pin, height: number): boolean => height >= pin.zone[0] && height <= pin.zone[1]
