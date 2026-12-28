import { hash, type Rgb } from '../sprites/canvas'
import { hex, mul, type V } from './engine'

/** Demi-largeur de la chaussée, en mètres. */
const HALF = 3.1
const wave = (x: number, s: number) => { const i = Math.floor(x), t = x - i; return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * t * t * (3 - 2 * t) }

/** Bord de la route : une bordure et un caniveau, de plus en plus soignés. */
const EDGES: readonly (readonly [curb: string, gutter: string] | null)[] = [null, null, ['#9a6a42', '#7a5236'], ['#8c8078', '#6a5e5a'], ['#b4a89c', '#6e6460'], ['#d8ccb8', '#8a7e78'], ['#d8ccb8', '#8c4a3c'], ['#f0e6d4', '#8c3034'], ['#fff6e2', '#8c1f2c']]
/** Pierres claires, moyennes, foncées, et le joint, à partir des pavés (palier 3). */
const STONES: readonly (readonly [string, string, string, string] | null)[] = [
  null, null, null, ['#a89a8e', '#94867c', '#7e726c', '#5a4e4c'], ['#b0a498', '#a09488', '#8e8278', '#645a56'],
  ['#dccfb8', '#d0c2aa', '#c2b49c', '#9a8c7c'], ['#dccfb8', '#d0c2aa', '#c2b49c', '#9a8c7c'], ['#e6dac4', '#dccdb4', '#cebfa6', '#a08f7c'], ['#ffd968', '#f4c04a', '#e2a836', '#a8701e'],
]

/**
 * Les Routes (GDD §4.1) : la chaussée au milieu de la rue, du chemin damé (palier 1) à l'avenue pavée d'or (palier 8).
 * Rend `null` à côté de la route : là, le sol garde la couleur du pays. `foot` : largeur d'un pixel, en mètres.
 */
export function road(q: V, foot: number, tier: number, snowy: boolean): Rgb | null {
  const [x, , z] = q, side = Math.abs(x), deep = foot * z * 0.36, edge = EDGES[tier]
  // Aux premiers paliers, le bord s'effrite ; ensuite, il est taillé droit
  const border = HALF + (tier < 3 ? (wave(z * 1.3 + (x > 0 ? 40 : 0), 5) - 0.5) * (tier === 1 ? 0.9 : 0.12) : 0)
  if (side > border + (edge ? 0.34 : 0)) return null
  // Un reste de neige ou d'herbe rentre un peu : la route appartient au décor
  if (snowy && side > HALF - 0.9 * wave(z * 0.7 + (x > 0 ? 9 : 0), 8)) return null
  const grain = hash(Math.floor(x / Math.max(0.05, foot * 1.6)), Math.floor(z / Math.max(0.1, deep * 1.4)), 4)
  if (edge && side > border) {
    const block = Math.floor(z / 1.4), joint = z - block * 1.4 < Math.max(0.07, deep * 0.7) && z < 26
    return mul(hex(edge[0]), joint ? 0.62 : hash(block, x > 0 ? 1 : 2, 6) > 0.5 ? 1.05 : 0.95)
  }
  if (edge && side > border - 0.22) return hex(edge[1])
  if (tier === 1) return mul(hex('#b98050'), grain > 0.93 ? 1.1 : grain < 0.07 ? 0.9 : side > border - 0.35 ? 0.9 : wave(z * 0.5, 3) > 0.6 ? 1.04 : 1)
  if (tier === 2) return hex(grain > 0.86 ? '#d0c2ac' : grain > 0.6 ? '#b8a894' : grain > 0.2 ? '#a89884' : '#8c7c6e')
  const [light, mid, dark, seam] = STONES[tier]!
  // Une ligne dorée au milieu ; au plus haut, elle devient un tapis rouge bordé d'or
  if (tier >= 5 && tier < 8 && side < 0.16) return mul(hex('#f0b83c'), x < 0 ? 1.1 : 0.94)
  if (tier === 8 && side < 0.95) return side > 0.72 ? hex('#fff6e2') : mul(hex('#a82a30'), side > 0.55 ? 0.84 : grain > 0.9 ? 1.1 : 1)
  if (tier === 3) {
    // Galets : le centre le plus proche fait la pierre, l'écart avec le suivant fait le joint
    const [u, v] = [x / 0.5, z / 0.85]
    let [first, second, id] = [9, 9, 0]
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const [i, j] = [Math.floor(u) + a, Math.floor(v) + b], d = Math.hypot(i + 0.2 + hash(i, j, 61) * 0.6 - u, j + 0.2 + hash(i, j, 62) * 0.6 - v)
      if (d < first) [first, second, id] = [d, first, hash(i, j, 7)]; else if (d < second) second = d
    }
    if (second - first < 0.1 + foot * 0.6 && z < 30) return hex(seam)
    return hex(id > 0.6 ? light : id > 0.25 ? mid : dark)
  }
  const long = tier === 4 ? 0.8 : 1, row = Math.floor(z / long), u = (x + (row % 2 ? 0.31 : 0)) / 0.62, col = Math.floor(u)
  // Rosaces et losanges tracés dans les pavés
  let tint = 1, motif: string | null = null
  if (tier === 6 || tier === 7) { const lozenge = Math.abs(side - 1.65) / 0.9 + Math.abs(((z % 5) + 5) % 5 - 2.5) / 1.9; if (lozenge < 1) motif = lozenge < 0.45 && tier === 7 ? '#f0b83c' : '#b8604a' }
  if (tier === 7 && side > 2.45 && side < 2.75) motif = '#f0b83c'
  const across = u - col < Math.max(0.05, foot * 1.1), along = z - row * long < Math.max(0.07, deep * 0.8)
  if ((across && z < 30) || (along && z < 24)) return motif ? mul(hex(motif), 0.72) : hex(seam)
  if (tier === 8 && z < 22 && u - col < 0.28 && z - row * long > long * 0.62) tint = 1.12
  const n = hash(col, row, 9)
  return mul(motif ? mul(hex(motif), 0.94 + n * 0.12) : hex(n > 0.6 ? light : n > 0.25 ? mid : dark), tint)
}
