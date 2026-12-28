import type { Rng } from '../rng'

/** La mèche (GDD §6.8) : trois mèches emmêlées, une seule mène à la dynamite. On la suit des yeux, on la coupe à l'autre bout. */
export const FUSE = {
  lanes: 3,
  /** Croisements de chaque charge, et temps pour couper. */
  charges: [5, 8],
  burnMs: 11_000,
  burnPerSlip: 2_500,
} as const

export interface Tangle {
  /** Croisements, de gauche à droite : `at` échange la mèche de cette ligne et celle du dessous ; `over` : laquelle passe devant. */
  swaps: { at: number; over: 0 | 1 }[]
  /** Ligne de la dynamite, au bout à droite. */
  goal: number
}
export const chargeSwaps = (charge: number, slips: number): number => Math.max(3, FUSE.charges[charge]! - slips)
export const burnMs = (slips: number): number => FUSE.burnMs + FUSE.burnPerSlip * Math.min(3, slips)

export function tangle(rng: Rng, count: number): Tangle {
  const swaps: Tangle['swaps'] = []
  for (let i = 0; i < count; i++) {
    // Jamais trois fois de suite au même endroit : ce serait une tresse, pas un piège.
    const stuck = i > 1 && swaps[i - 1]!.at === swaps[i - 2]!.at
    const repeat = !stuck && i > 0 && rng() < 0.25
    const at = i === 0 ? Math.floor(rng() * (FUSE.lanes - 1)) : repeat ? swaps[i - 1]!.at : 1 - swaps[i - 1]!.at
    swaps.push({ at, over: rng() < 0.5 ? 0 : 1 })
  }
  return { swaps, goal: Math.floor(rng() * FUSE.lanes) }
}
/** Ligne de la mèche partie de `start`, à chaque colonne. */
export function laneOf({ swaps }: Tangle, start: number): number[] {
  const lanes = [start]
  for (const { at } of swaps) {
    const lane = lanes[lanes.length - 1]!
    lanes.push(lane === at ? at + 1 : lane === at + 1 ? at : lane)
  }
  return lanes
}
/** La mèche à couper : celle qui finit à la dynamite. */
export const liveFuse = (t: Tangle): number => Array.from({ length: FUSE.lanes }, (_, i) => i).find((i) => laneOf(t, i).at(-1) === t.goal)!
