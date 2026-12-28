/** Trajets des passants dans la rue (GDD §14.3), en mètres : x vers la droite, z vers le fond. */
import { F, onGround, project, W } from '../../assets/street/scene'

export type Spot = readonly [x: number, z: number]
/** Devant la porte de chaque bâtiment, au bord du trottoir. */
const DOORS: Record<string, readonly [number, number]> = {
  generalStore: [0.4, -2.3], bank: [0.2, -2.6], undertaker: [0, -2.2], sheriff: [-0.6, -2.4], stagecoach: [0.3, -2.4], ranch: [0.5, -2.2], saloon: [0, -2.4], telegraph: [0.2, -1.6],
}
/** Hors du cadre, à gauche, devant le magasin. */
export const OUTSIDE: Spot = [(-W / 2 - 24) * (12.2 / F), 12.2]
/** Le chariot de l'orpailleur : on ne marche pas au travers. */
const WAGON = { x: -3.75, z: 25, radius: 2.4 } as const

export const doorsOf = (tiers: Record<string, number>): Spot[] => [OUTSIDE, ...Object.keys(DOORS).filter((id) => (tiers[id] ?? 0) > 0).map((id) => onGround(id, ...DOORS[id]!))]

export const along = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
export const distance = (a: Spot, b: Spot): number => Math.hypot(b[0] - a[0], b[1] - a[1])
/** Le trajet passe-t-il à côté du chariot ? */
export function clear(a: Spot, b: Spot): boolean {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((WAGON.x - a[0]) * dx + (WAGON.z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  const [x, z] = along(a, b, t)
  return Math.hypot(x - WAGON.x, z - WAGON.z) > WAGON.radius
}
/** Prochaine destination : assez loin pour marcher un peu, et surtout de côté, puisqu'on les voit de profil. */
export function nextDoor(from: Spot, doors: readonly Spot[], wagon: boolean, roll: number): Spot | null {
  const screen = (s: Spot) => project(s[0], 0, s[1])[0]
  const open = doors.filter((d) => distance(from, d) > 3 && Math.abs(screen(d) - screen(from)) > 45 && (!wagon || clear(from, d)))
  return open[Math.floor(roll * open.length)] ?? null
}

/** Position et taille à l'écran d'un personnage de `tall` mètres dont le dessin fait `body` pixels de haut. */
export function pose([x, z]: Spot, tall: number, body: number): { transform: string; zIndex: number } {
  const [sx, sy] = project(x, 0, z)
  return { transform: `translate(calc(${sx} * var(--px)), calc(${sy} * var(--px))) scale(${((tall * F) / z / body).toFixed(3)})`, zIndex: sy }
}
/** Images clés du trajet : la perspective n'avance pas à vitesse constante, il en faut plusieurs. */
export function walkFrames(a: Spot, b: Spot, tall: number, body: number, fadeIn: boolean, fadeOut: boolean): Keyframe[] {
  const n = 12, edge = Math.min(0.04, 0.35 / (distance(a, b) || 1))
  // Un fondu très court aux portes, le temps d'un pas : plus long, on dirait un fantôme
  const stops = [0, edge, ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), 1 - edge, 1]
  // Sans `zIndex` : animé, il empêcherait la carte graphique de faire marcher le personnage toute seule.
  return stops.map((t) => ({ transform: pose(along(a, b, t), tall, body).transform, offset: t, opacity: (fadeIn && t === 0) || (fadeOut && t === 1) ? 0 : 1 }))
}
