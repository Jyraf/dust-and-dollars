import type { Rng } from '../rng'

/**
 * Le rodéo (GDD §6.7) : huit secondes en selle, comme dans un vrai. `lean` va de -1 (à terre à gauche) à 1 (à terre à droite).
 * Billy bascule tout seul, chaque ruade l'envoie d'un côté, et le joueur se penche de l'autre.
 */
export interface Buck {
  atMs: number
  /** Vitesse donnée d'un coup ; le signe dit de quel côté. */
  push: number
}
export interface Ride {
  lean: number
  speed: number
  ms: number
  bucks: readonly Buck[]
}
export const RODEO = {
  ms: 8_000,
  /** Il penche de plus en plus vite, tout seul. */
  tip: 1.3,
  /** Force du joueur, et frottement de la selle. */
  pull: 3,
  grip: 1,
  /** Première ruade, puis de moins en moins d'attente et de plus en plus de force. */
  firstMs: 600,
  everyMs: [1_050, 640],
  push: [0.5, 0.9],
  /** Chaque chute adoucit la bête, jusqu'à la moitié. */
  perFall: 0.12,
  gentlest: 0.5,
  /** La bête s'accroupit avant de ruer : de quoi la voir venir. */
  warnMs: 220,
} as const

const STEP_MS = 8

export function saddleUp(rng: Rng, falls = 0): Ride {
  const calm = Math.max(RODEO.gentlest, 1 - RODEO.perFall * falls), bucks: Buck[] = []
  let atMs: number = RODEO.firstMs, side = rng() < 0.5 ? -1 : 1
  while (atMs < RODEO.ms) {
    const k = atMs / RODEO.ms, [slow, fast] = RODEO.everyMs, [soft, hard] = RODEO.push
    bucks.push({ atMs, push: side * calm * (soft + (hard - soft) * k) * (0.85 + rng() * 0.3) })
    if (rng() < 0.65) side = -side
    atMs += (slow + (fast - slow) * k) * (0.85 + rng() * 0.3)
  }
  return { lean: 0, speed: 0, ms: 0, bucks }
}

/** Avance la monte ; `pull` : -1 vers la gauche, 1 vers la droite, 0 rien. Petits pas fixes : pareil sur tous les écrans. */
export function rideOn(ride: Ride, dtMs: number, pull: -1 | 0 | 1): Ride {
  let { lean, speed, ms } = ride
  const end = Math.min(RODEO.ms, ms + dtMs)
  while (ms < end && Math.abs(lean) < 1) {
    const step = Math.min(STEP_MS, end - ms), s = step / 1000
    for (const buck of ride.bucks) if (buck.atMs >= ms && buck.atMs < ms + step) speed += buck.push
    speed += (lean * RODEO.tip + pull * RODEO.pull - speed * RODEO.grip) * s
    lean += speed * s
    ms += step
  }
  return { ...ride, lean: Math.max(-1, Math.min(1, lean)), speed, ms }
}
export const thrown = (ride: Ride): boolean => Math.abs(ride.lean) >= 1
export const heldOn = (ride: Ride): boolean => ride.ms >= RODEO.ms && !thrown(ride)
