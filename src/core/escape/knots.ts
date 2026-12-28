import type { Rng } from '../rng'

/** Les nœuds (GDD §6.8) : un paquet de cordes à démêler. Chaque nœud se déplace ; quand plus aucune corde n'en croise une autre, tout tombe. */
export interface Point { x: number; y: number }
export interface Knots {
  points: Point[]
  /** Une corde relie deux nœuds. */
  ropes: (readonly [number, number])[]
}
export const KNOT_BOARD = { w: 176, h: 136, margin: 14 } as const
/** Nœuds et cordes, selon le nombre d'essais abandonnés. */
export const knotSize = (slips: number) => ([{ points: 7, ropes: 9 }, { points: 6, ropes: 7 }, { points: 5, ropes: 5 }] as const)[Math.min(2, slips)]!
/** Une corde qui frôle un nœud à moins de cette distance passe encore dessous. */
const TOUCH = 6

const cross = (a: Point, b: Point, c: Point): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const meet = (a: Point, b: Point, c: Point, d: Point): boolean => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0
export function distanceToRope(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

/** Les cordes encore emmêlées (leur rang). */
export function tangled({ points, ropes }: Knots): Set<number> {
  const out = new Set<number>()
  ropes.forEach(([a, b], i) => {
    ropes.forEach(([c, d], j) => {
      if (j > i && a !== c && a !== d && b !== c && b !== d && meet(points[a]!, points[b]!, points[c]!, points[d]!)) out.add(i).add(j)
    })
    points.forEach((p, n) => { if (n !== a && n !== b && distanceToRope(p, points[a]!, points[b]!) < TOUCH) out.add(i) })
  })
  return out
}

function crossings({ points, ropes }: Knots): number {
  let count = 0
  ropes.forEach(([a, b], i) => ropes.slice(i + 1).forEach(([c, d]) => { if (a !== c && a !== d && b !== c && b !== d && meet(points[a]!, points[b]!, points[c]!, points[d]!)) count++ }))
  return count
}

/** Un paquet qu'on peut toujours démêler : dessiné à plat d'abord, puis ses nœuds mélangés sur un cercle. */
export function tieKnots(rng: Rng, slips = 0): Knots {
  const { points: count, ropes: wanted } = knotSize(slips), { w, h, margin } = KNOT_BOARD
  let ropes: (readonly [number, number])[] = []
  for (let attempt = 0; attempt < 200; attempt++) {
    const flat: Point[] = []
    for (let i = 0; i < 400 && flat.length < count; i++) {
      const p = { x: margin + rng() * (w - 2 * margin), y: margin + rng() * (h - 2 * margin) }
      if (flat.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 32)) flat.push(p)
    }
    if (flat.length < count) continue
    const pairs = flat.flatMap((_, a) => flat.slice(a + 1).map((_, k) => [a, a + 1 + k] as const)).sort(([a, b], [c, d]) => Math.hypot(flat[a]!.x - flat[b]!.x, flat[a]!.y - flat[b]!.y) - Math.hypot(flat[c]!.x - flat[d]!.x, flat[c]!.y - flat[d]!.y))
    ropes = []
    for (const pair of pairs) if (ropes.length < wanted && tangled({ points: flat, ropes: [...ropes, pair] }).size === 0) ropes.push(pair)
    if (ropes.length === wanted && flat.every((_, i) => ropes.some((r) => r.includes(i)))) break
  }
  let best: Knots = { points: [], ropes }, most = -1
  for (let i = 0; i < 40; i++) {
    const seats = Array.from({ length: count }, (_, k) => ({ k, r: rng() })).sort((a, b) => a.r - b.r).map(({ k }) => k)
    const points = seats.map((k) => ({ x: w / 2 + Math.cos((k / count) * 2 * Math.PI - Math.PI / 2) * (w / 2 - margin - 8), y: h / 2 + Math.sin((k / count) * 2 * Math.PI - Math.PI / 2) * (h / 2 - margin) }))
    const c = crossings({ points, ropes })
    if (c > most) [best, most] = [{ points, ropes }, c]
  }
  return best
}

export function moveKnot(knots: Knots, i: number, { x, y }: Point): Knots {
  const { w, h, margin } = KNOT_BOARD, edge = margin - 6
  const points = knots.points.slice()
  points[i] = { x: Math.max(edge, Math.min(w - edge, x)), y: Math.max(edge, Math.min(h - edge, y)) }
  return { ...knots, points }
}
