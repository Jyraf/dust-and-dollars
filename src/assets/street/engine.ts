/**
 * Petit moteur de rendu de la rue (GDD §14.2) : des volumes simples, vus en perspective et peints en teintes
 * franches, pixel par pixel. Sans DOM : il tourne dans un Web Worker.
 */
import { hash, type Rgb } from '../sprites/canvas'

export type V = [number, number, number]
type Plane = [number, number, number, number]
export type Mat = 'plain' | 'wood' | 'boardsH' | 'boardsV' | 'shingles' | 'brick' | 'stone' | 'shop' | 'curtain' | 'glass' | 'cell' | 'stripes' | 'rail' | 'wheel' | 'barrel' | 'sign' | 'door' | 'crate' | 'straw' | 'column' | 'lamp' | 'poster' | 'hoops'
export interface Prim { planes: Plane[]; lo: V; hi: V; mat: Mat; c: Rgb; c2: Rgb; text: string; id: number }
export interface Group { ox: number; oz: number; c: number; s: number; lo: V; hi: V; prims: Prim[] }
export const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
export const mul = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]
export const lerp = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const norm = (v: V): V => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
export const SUN = norm([-0.4, 0.62, -0.68])
export const GLOW = new Set<Mat>(['shop', 'curtain', 'lamp'])
let nextId = 1
export const startIds = (first: number) => { nextId = first }

/** Un bâtiment dans son repère : x le long de la façade, y vers le haut, z vers le fond (façade en z = 0). */
export class Builder {
  prims: Prim[] = []
  /** Hampes : le tissu est animé à part (TownLife), sauf sur les vignettes. */
  flags: V[] = []
  constructor(readonly still = false) {}
  add(planes: Plane[], lo: V, hi: V, mat: Mat, c: string, c2 = '#ffffff', text = ''): this {
    this.prims.push({ planes, lo, hi, mat, c: hex(c), c2: hex(c2), text, id: nextId++ })
    return this
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: Mat, c: string, c2?: string, text?: string) {
    return this.add([[0, 0, -1, -z0], [0, 0, 1, z1], [1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, y1], [0, -1, 0, -y0]], [x0, y0, z0], [x1, y1, z1], mat, c, c2, text)
  }
  gable(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, axis: 'x' | 'z', mat: Mat, c: string, c2?: string) {
    const half = axis === 'z' ? (x1 - x0) / 2 : (z1 - z0) / 2, mid = axis === 'z' ? (x0 + x1) / 2 : (z0 + z1) / 2
    const l = Math.hypot(half, y1 - y0), n = (y1 - y0) / l, m = half / l
    const slopes = [1, -1].map((s): Plane => axis === 'z' ? [s * n, m, 0, s * n * mid + m * y1] : [0, m, s * n, s * n * mid + m * y1])
    const ends: Plane[] = axis === 'z' ? [[0, 0, 1, z1], [0, 0, -1, -z0]] : [[1, 0, 0, x1], [-1, 0, 0, -x0]]
    return this.add([...slopes, [0, -1, 0, -y0], ...ends], [x0, y0, z0], [x1, y1, z1], mat, c, c2)
  }
  /** Toit débordant à deux pans, avec son épaisseur et sa rive claire. */
  roof(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, rim: string) {
    const mid = (x0 + x1) / 2, half = (x1 - x0) / 2, l = Math.hypot(half, y1 - y0), n = (y1 - y0) / l, m = half / l, th = 0.24
    for (const s of [1, -1]) {
      const d = s * n * mid + m * y1
      for (const [a, b, mat, col, e] of [[z0 + 0.12, z1, 'shingles', c, 0], [z0, z0 + 0.12, 'wood', rim, -0.02]] as const)
        this.add([[s * n, m, 0, d + e], [-s * n, -m, 0, -d + th - e], [s, 0, 0, s > 0 ? x1 : -x0], [-s, 0, 0, -s * mid], [0, 0, 1, b], [0, 0, -1, -a]], [s > 0 ? mid : x0, y0 - 0.5, a], [s > 0 ? x1 : mid, y1 + 0.05, b], mat, col)
    }
    return this
  }
  /** Auvent : pan incliné de (y1, z = 0) à (y0, z = −d). */
  slope(x0: number, x1: number, y0: number, y1: number, d: number, th: number, mat: Mat, c: string, c2?: string) {
    const l = Math.hypot(d, y1 - y0), m = d / l, n = (y1 - y0) / l
    return this.add([[0, m, -n, m * y1], [0, -m, n, -m * y1 + th], [1, 0, 0, x1], [-1, 0, 0, -x0], [0, 0, -1, d], [0, 0, 1, 0]], [x0, y0 - th * 1.5, -d], [x1, y1, 0], mat, c, c2)
  }
  /** Tronc de cône vertical. */
  cone(x: number, z: number, y0: number, y1: number, r0: number, r1: number, mat: Mat, c: string, sides = 10, c2?: string) {
    const planes: Plane[] = [[0, 1, 0, y1], [0, -1, 0, -y0]], k = (r0 - r1) / (y1 - y0)
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * Math.PI * 2, n = norm([Math.cos(a), k, Math.sin(a)])
      planes.push([n[0], n[1], n[2], n[0] * (x + Math.cos(a) * r0) + n[1] * y0 + n[2] * (z + Math.sin(a) * r0)])
    }
    const r = Math.max(r0, r1) * 1.06
    return this.add(planes, [x - r, y0, z - r], [x + r, y1, z + r], mat, c, c2)
  }
  /** Bâche en demi-cercle le long de x : centre (y, z), demi-largeur et hauteur. */
  tunnel(x0: number, x1: number, y: number, z: number, rz: number, ry: number, c: string, mat: Mat = 'hoops') {
    const planes: Plane[] = [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, -1, 0, -y]]
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI, n = norm([0, Math.sin(a) / ry, Math.cos(a) / rz])
      planes.push([0, n[1], n[2], n[1] * (y + Math.sin(a) * ry) + n[2] * (z + Math.cos(a) * rz)])
    }
    return this.add(planes, [x0, y, z - rz * 1.03], [x1, y + ry * 1.03, z + rz * 1.03], mat, c)
  }
  /** Disque vertical, face à la rue (`z`) ou de profil (`x`). */
  disc(x: number, y: number, z: number, r: number, th: number, axis: 'x' | 'z', mat: Mat, c: string, c2?: string) {
    const planes: Plane[] = axis === 'z' ? [[0, 0, -1, -z], [0, 0, 1, z + th]] : [[1, 0, 0, x + th], [-1, 0, 0, -x]]
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, [u, v] = [Math.cos(a), Math.sin(a)]
      planes.push(axis === 'z' ? [u, v, 0, u * x + v * y + r] : [0, v, u, u * z + v * y + r])
    }
    const q = r * 1.03
    return axis === 'z' ? this.add(planes, [x - q, y - q, z], [x + q, y + q, z + th], mat, c, c2) : this.add(planes, [x, y - q, z - q], [x + th, y + q, z + q], mat, c, c2)
  }

  // --- Menuiserie ---
  window(x: number, y: number, w: number, h: number, kind: Mat, { frame = '#e6cf9c', cloth = '#a5352c', shutters = '', z = 0 } = {}) {
    if (shutters) for (const s of [-1, 1]) this.box(x + s * (w * 0.76) - w * 0.22, x + s * (w * 0.76) + w * 0.22, y - 0.05, y + h + 0.05, z - 0.09, z, 'boardsH', shutters)
    this.box(x - w / 2 - 0.13, x + w / 2 + 0.13, y - 0.13, y + h + 0.13, z - 0.1, z, 'wood', frame)
    this.box(x - w / 2 - 0.22, x + w / 2 + 0.22, y + h + 0.1, y + h + 0.24, z - 0.22, z, 'wood', frame).box(x - w / 2 - 0.2, x + w / 2 + 0.2, y - 0.22, y - 0.1, z - 0.24, z, 'wood', frame)
    this.box(x - w / 2, x + w / 2, y, y + h, z - 0.13, z, kind, '#ffe08a', cloth)
    if (kind !== 'cell') this.box(x - w / 2, x + w / 2, y + h * 0.56, y + h * 0.56 + 0.07, z - 0.16, z, 'plain', frame)
    if (kind !== 'cell' && w > 0.6) this.box(x - 0.035, x + 0.035, y, y + h, z - 0.16, z, 'plain', frame)
    return this
  }
  door(x: number, w: number, h: number, c: string, frame = '#e6cf9c', y = 0.2) {
    return this.box(x - w / 2 - 0.14, x + w / 2 + 0.14, y, y + h + 0.14, -0.1, 0, 'wood', frame).box(x - w / 2, x + w / 2, y, y + h, -0.13, 0, 'door', c, '#ffd87a')
  }
  lantern(x: number, y: number, z: number) {
    return this.box(x - 0.03, x + 0.03, y + 0.32, y + 0.55, z - 0.03, z + 0.03, 'plain', '#2a1c18').box(x - 0.15, x + 0.15, y + 0.26, y + 0.35, z - 0.15, z + 0.15, 'plain', '#3a2a26')
      .box(x - 0.11, x + 0.11, y, y + 0.27, z - 0.11, z + 0.11, 'lamp', '#ffd860').box(x - 0.14, x + 0.14, y - 0.06, y, z - 0.14, z + 0.14, 'plain', '#3a2a26')
  }
  /** Guirlande de lampions colorés, qui pend entre deux points. */
  garland(x0: number, x1: number, y: number, z: number, sag = 0.35, size = 0.17) {
    const n = Math.max(4, Math.round((x1 - x0) / 0.62)), colors = ['#ffd860', '#ff8a5a', '#a8e07a', '#ffd860', '#7ac8f0']
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = x0 + (x1 - x0) * k, h = y - Math.sin(k * Math.PI) * sag
      this.box(x - size / 2, x + size / 2, h - size, h, z - size / 2, z + size / 2, 'lamp', colors[i % colors.length]!)
      if (i < n) { const k2 = (i + 0.5) / n, x2 = x0 + (x1 - x0) * k2, h2 = y - Math.sin(k2 * Math.PI) * sag; this.box(x2 - 0.2, x2 + 0.2, h2 - 0.03, h2 + 0.03, z - 0.02, z + 0.02, 'plain', '#2a1c18') }
    }
    return this
  }
  /** Tourelle carrée sous un toit pointu, avec sa fenêtre éclairée et sa boule dorée. */
  turret(x: number, z: number, y: number, w: number, h: number, wall: string, roof: string, mat: Mat = 'boardsH') {
    return this.box(x - w / 2, x + w / 2, y, y + h, z - w / 2, z + w / 2, mat, wall).window(x, y + h * 0.3, w * 0.42, h * 0.42, 'curtain', { z: z - w / 2 })
      .box(x - w * 0.62, x + w * 0.62, y + h, y + h + 0.18, z - w * 0.62, z + w * 0.62, 'wood', '#ffd968').cone(x, z, y + h + 0.18, y + h + 0.3 + w * 1.05, w * 0.74, 0.05, 'shingles', roof, 8).orb(x, z, y + h + 0.25 + w * 1.05, 0.16)
  }
  /** Boule dorée. */
  orb(x: number, z: number, y: number, r: number) { return this.cone(x, z, y, y + r, r * 0.55, r, 'plain', '#ffd24a').cone(x, z, y + r, y + r * 2, r, r * 0.45, 'plain', '#fff0a8') }
  /** Statue dorée de Billy sur son socle : le chapeau, le colt levé. */
  statue(x: number, z: number, k = 1, y = 0) {
    const D = '#b87a1c', G = '#e0a22c', L = '#ffd75e'
    const c = (dx: number, y0: number, y1: number, r0: number, r1: number, col: string, dz = 0) => this.cone(x + dx * k, z + dz * k, y + y0 * k, y + y1 * k, r0 * k, r1 * k, 'plain', col, 8)
    this.box(x - 0.46 * k, x + 0.46 * k, y, y + 0.14 * k, z - 0.46 * k, z + 0.46 * k, 'plain', '#c8bca0').box(x - 0.36 * k, x + 0.36 * k, y + 0.14 * k, y + 0.6 * k, z - 0.36 * k, z + 0.36 * k, 'stone', '#e8e0cc')
    // Jambes écartées, manteau évasé, épaules, tête, chapeau à large bord
    c(-0.15, 0.6, 1.15, 0.13, 0.11, D); c(0.15, 0.6, 1.15, 0.13, 0.11, D); c(0, 1, 1.4, 0.34, 0.22, G); c(0, 1.4, 1.75, 0.22, 0.3, L); c(0, 1.75, 1.84, 0.3, 0.1, L)
    c(0, 1.82, 2.08, 0.13, 0.14, G); c(0, 2.05, 2.12, 0.38, 0.4, D); c(0, 2.12, 2.36, 0.2, 0.15, L)
    // Un bras le long du corps, l'autre qui lève le colt
    c(-0.33, 1.15, 1.7, 0.07, 0.09, G); c(0.35, 1.6, 2.2, 0.09, 0.07, G); this.box(x + 0.31 * k, x + 0.39 * k, y + 2.2 * k, y + 2.55 * k, z - 0.04 * k, z + 0.04 * k, 'plain', '#fff0a8')
    return this
  }
  /** Corniche moulurée sur corbeaux. */
  cornice(x0: number, x1: number, y: number, c: string, dark: string, z = 0) {
    this.box(x0 - 0.16, x1 + 0.16, y, y + 0.16, z - 0.42, z + 0.3, 'wood', c).box(x0 - 0.08, x1 + 0.08, y - 0.14, y, z - 0.28, z + 0.2, 'wood', dark)
    for (let x = x0 + 0.1; x <= x1; x += (x1 - x0 - 0.2) / Math.round((x1 - x0) / 0.55)) this.box(x - 0.07, x + 0.07, y - 0.4, y - 0.14, z - 0.24, z, 'wood', c)
    return this
  }
  /** Trottoir de planches, poteaux et jambes de force. */
  walk(x0: number, x1: number, d: number, posts: readonly number[], top: number, c: string) {
    this.box(x0, x1, 0, 0.2, -d - 0.15, 0, 'boardsV', '#b98a58')
    for (const x of posts) {
      this.box(x - 0.09, x + 0.09, 0.2, top, -d, -d + 0.18, 'wood', c).box(x - 0.14, x + 0.14, 0.2, 0.42, -d - 0.04, -d + 0.22, 'wood', c).box(x - 0.16, x + 0.16, top - 0.2, top, -d - 0.04, -d + 0.22, 'wood', c)
    }
    return this
  }
  barrel(x: number, z: number, y = 0.2) { return this.cone(x, z, y, y + 0.45, 0.32, 0.4, 'barrel', '#a5683a').cone(x, z, y + 0.45, y + 0.92, 0.4, 0.32, 'barrel', '#a5683a') }
  crate(x: number, z: number, s: number, y = 0.2) { return this.box(x - s / 2, x + s / 2, y, y + s, z - s / 2, z + s / 2, 'crate', '#c08a52') }
  flag(x: number, y: number, z = 0.4) {
    this.flags.push([x, y, z])
    this.box(x - 0.04, x + 0.04, y, y + 1.5, z - 0.04, z + 0.04, 'wood', '#c98f58')
    return !this.still ? this : this.box(x + 0.04, x + 1, y + 0.85, y + 1.45, z - 0.02, z + 0.02, 'plain', '#c8342a').box(x + 0.04, x + 1, y + 1.08, y + 1.22, z - 0.04, z + 0.03, 'plain', '#f6ecd6')
  }
  place(ox: number, oz: number, yaw: number): Group {
    const lo: V = [1e9, 1e9, 1e9], hi: V = [-1e9, -1e9, -1e9]
    for (const p of this.prims) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, p.lo[i]!); hi[i] = Math.max(hi[i]!, p.hi[i]!) }
    return { ox, oz, c: Math.cos(yaw), s: Math.sin(yaw), lo, hi, prims: this.prims }
  }
}

function enter(lo: V, hi: V, o: V, inv: V, max: number): boolean {
  let a = 0, b = max
  for (let i = 0; i < 3; i++) {
    let t0 = (lo[i]! - o[i]!) * inv[i]!, t1 = (hi[i]! - o[i]!) * inv[i]!
    if (t0 > t1) { const t = t0; t0 = t1; t1 = t }
    if (t0 > a) a = t0
    if (t1 < b) b = t1
    if (a > b) return false
  }
  return true
}
/** Motifs ajourés : balustres, rayons de roue. */
function hollow(p: Prim, x: number, y: number, z: number): boolean {
  if (p.mat === 'rail') {
    const k = (y - p.lo[1]) / (p.hi[1] - p.lo[1]), u = p.hi[0] - p.lo[0] > p.hi[2] - p.lo[2] ? x : z
    return k > 0.12 && k < 0.84 && (((u % 0.32) + 0.32) % 0.32) > 0.13
  }
  const [cx, cy, cz, r] = [(p.lo[0] + p.hi[0]) / 2, (p.lo[1] + p.hi[1]) / 2, (p.lo[2] + p.hi[2]) / 2, (p.hi[1] - p.lo[1]) / 2]
  const u = p.hi[0] - p.lo[0] > p.hi[2] - p.lo[2] ? x - cx : z - cz, d = Math.hypot(u, y - cy) / r
  if (d > 0.78 || d < 0.22) return false
  const a = ((Math.atan2(y - cy, u) / Math.PI) * 4 + 8) % 1
  return Math.min(a, 1 - a) * d > 0.14
}
export interface Hit { t: number; p: Prim; g: Group; n: V; q: V }
export function trace(groups: Group[], o: V, d: V, any: boolean, max = 1e9): Hit | null {
  let best: Hit | null = null
  for (const g of groups) {
    const [rx, rz] = [o[0] - g.ox, o[2] - g.oz]
    const lo: V = [rx * g.c + rz * g.s, o[1], -rx * g.s + rz * g.c], ld: V = [d[0] * g.c + d[2] * g.s, d[1], -d[0] * g.s + d[2] * g.c]
    const inv: V = [1 / (ld[0] || 1e-9), 1 / (ld[1] || 1e-9), 1 / (ld[2] || 1e-9)]
    if (!enter(g.lo, g.hi, lo, inv, max)) continue
    for (const p of g.prims) {
      if (!enter(p.lo, p.hi, lo, inv, max)) continue
      let a = -1e9, b = 1e9, hit: Plane | null = null
      for (const q of p.planes) {
        const nd = q[0] * ld[0] + q[1] * ld[1] + q[2] * ld[2], dist = q[3] - (q[0] * lo[0] + q[1] * lo[1] + q[2] * lo[2])
        if (Math.abs(nd) < 1e-9) { if (dist < 0) { b = -1e9; break } continue }
        const t = dist / nd
        if (nd < 0) { if (t > a) { a = t; hit = q } } else if (t < b) b = t
        if (a > b) break
      }
      if (a > b || a < 1e-3 || a >= max || !hit) continue
      const q: V = [lo[0] + ld[0] * a, lo[1] + ld[1] * a, lo[2] + ld[2] * a]
      if ((p.mat === 'rail' || p.mat === 'wheel') && hollow(p, ...q)) continue
      max = a; best = { t: a, p, g, n: [hit[0], hit[1], hit[2]], q }
      if (any) return best
    }
  }
  return best
}

/** Petites lettres des enseignes, 5 lignes chacune. M et N sont plus larges, sinon on les confond. */
const LETTERS: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries({
    A: '### #.# ### #.# #.#',
    B: '##. #.# ##. #.# ##.',
    C: '### #.. #.. #.. ###',
    E: '### #.. ##. #.. ###',
    F: '### #.. ##. #.. #..',
    G: '### #.. #.# #.# ###',
    H: '#.# #.# ### #.# #.#',
    I: '# # # # #',
    L: '#.. #.. #.. #.. ###',
    M: '#...# ##.## #.#.# #...# #...#',
    N: '#..# ##.# #.## #..# #..#',
    O: '### #.# #.# #.# ###',
    P: '### #.# ### #.. #..',
    Q: '### #.# #.# ### ..#',
    R: '##. #.# ##. #.# #.#',
    S: '### #.. ### ..# ###',
    U: '#.# #.# #.# #.# ###',
  }).map(([letter, rows]) => [letter, rows.split(' ')]),
)
/** Chaque ligne du mot, lettres séparées d'une colonne vide. */
const words = new Map<string, string[]>()
export function lettering(text: string): string[] {
  const known = words.get(text) ?? [0, 1, 2, 3, 4].map((row) => [...text].map((letter) => LETTERS[letter]![row]).join('.'))
  words.set(text, known)
  return known
}
/** Vrai si le point (0..1, 0..1) de l'enseigne tombe sur une lettre. */
function ink(text: string, u: number, v: number): boolean {
  const rows = lettering(text)
  return rows[Math.floor(v * 8 - 1.5)]?.[Math.floor(u * (rows[0]!.length + 2.5) - 1)] === '#'
}

/** Couleur d'une matière au point `q` ; `foot` est la taille d'un pixel à cette distance. */
export function paint(p: Prim, q: V, n: V, foot: number): Rgb {
  const flat = Math.abs(n[1]) > 0.9, side = Math.abs(n[0]) > 0.6
  const x = side ? q[2] : q[0], y = flat ? q[2] : q[1]
  const [x0, x1] = side ? [p.lo[2], p.hi[2]] : [p.lo[0], p.hi[0]], [y0, y1] = flat ? [p.lo[2], p.hi[2]] : [p.lo[1], p.hi[1]]
  const u = (x - x0) / (x1 - x0), v = (y1 - y) / (y1 - y0)
  const mod = (a: number, m: number) => ((a % m) + m) % m
  const line = (a: number, m: number, w = 0.03) => m > foot * 2.4 && mod(a, m) < Math.max(w, foot * 0.95)
  const at = (a: number, m: number) => Math.floor(a / m)
  const cell = Math.max(0.05, foot)
  const boards = (a: number, b: number, step: number) => {
    const row = at(a, step), joint = hash(row, p.id) * 3
    if (line(a, step)) return 0.6
    let f = 0.86 + hash(row, at(b + joint, 2.6), p.id) * 0.26
    f *= hash(at(b + row * 0.37, 0.34), at(a, cell), p.id) > 0.8 ? 0.88 : hash(at(b + row * 0.71, 0.5), at(a, cell), 5) > 0.86 ? 1.09 : 1
    if (line(b + joint, 2.6)) f *= 0.68
    if (foot < 0.06 && mod(b + joint, 2.6) > 0.08 && mod(b + joint, 2.6) < 0.08 + foot * 1.2 && Math.abs(mod(a, step) - step * 0.55) < foot) f *= 0.55
    if (m1(a, step)) f *= 1.1
    return f
  }
  const m1 = (a: number, step: number) => step > foot * 4 && mod(a, step) > step - foot * 1.1
  const blocks = (w: number, h: number, joint: number, amp: number) => {
    const row = at(y, h), sx = x + (row & 1) * (w / 2)
    if (line(y, h) || line(sx, w)) return joint
    return 1 - amp / 2 + hash(at(sx, w), row, p.id) * amp + (m1(y, h) ? 0.08 : 0)
  }
  switch (p.mat) {
    case 'boardsH': return mul(p.c, flat ? boards(x, y, 0.3) : boards(y, x, 0.3))
    case 'boardsV': return mul(p.c, boards(x, y, 0.3))
    case 'wood': return mul(p.c, 0.93 + hash(at(x, 0.35), at(y, 0.12), p.id) * 0.14)
    case 'brick': return flat ? p.c : mul(p.c, blocks(0.56, 0.24, 0.7, 0.3))
    case 'stone': return flat ? p.c : mul(p.c, blocks(1, 0.5, 0.8, 0.12))
    case 'shingles': {
      if (side && Math.abs(n[1]) < 0.1) return mul(p.c, 0.8)
      const h = 0.3, row = at(q[1], h), along = Math.abs(n[0]) > 0.3 ? q[2] : q[0], sx = along + (row & 1) * 0.2
      return mul(p.c, line(q[1], h) ? 0.6 : line(sx, 0.4) ? 0.76 : 0.84 + hash(at(sx, 0.4), row, p.id) * 0.36)
    }
    case 'column': return mul(p.c, 0.94 + (at(x, 0.09) & 1) * 0.1)
    case 'barrel': { const k = (q[1] - p.lo[1]) / (p.hi[1] - p.lo[1]); return flat ? hex('#6b4226') : k > 0.36 && k < 0.6 ? hex('#6d6a70') : mul(p.c, 0.85 + hash(at(Math.atan2(q[2] - (p.lo[2] + p.hi[2]) / 2, q[0] - (p.lo[0] + p.hi[0]) / 2), 0.35), 1) * 0.25) }
    case 'crate': { const e = Math.min(u, 1 - u, v, 1 - v); return mul(p.c, e < 0.16 ? 1.02 : Math.abs(u - v) < 0.09 ? 1.02 : line(y, 0.2) ? 0.55 : 0.78) }
    case 'straw': return mul(p.c, 0.75 + hash(at(x, cell * 1.5), at(y, cell), 3) * 0.45)
    case 'door': {
      const e = Math.min(u, 1 - u)
      if (v > 0.1 && v < 0.44 && e > 0.2) return Math.abs(u - 0.5) < 0.06 ? mul(p.c, 0.8) : lerp(p.c2, hex('#c9782a'), Math.min(1, u * 0.6 + v))
      if (Math.abs(v - 0.58) < 0.03 && u > 0.78 && u < 0.92) return hex('#ffd24a')
      return mul(p.c, v > 0.54 && v < 0.93 && e > 0.2 ? (Math.abs(e - 0.24) < 0.05 || v < 0.58 ? 0.66 : 0.88) : 1.04)
    }
    case 'curtain': {
      const e = Math.abs(u - 0.5)
      if (e > 0.17 + v * 0.17) return mul(p.c2, at(x, Math.max(0.09, foot)) & 1 ? 0.8 : 1.12)
      return lerp(p.c, hex('#c8701f'), Math.min(1, Math.floor(Math.hypot(e * 1.6, v - 0.5) * 7) / 5))
    }
    case 'shop': {
      const shelf = v > 0.5 ? (1 - v) * 2 : (0.5 - v) * 2, b = Math.max(0.1, foot * 1.05), k = at(x, b), top = 0.35 + hash(k, v > 0.5 ? 1 : 2, p.id) * 0.4
      if (shelf < 0.09) return hex('#7a4a2a')
      if (k % 2 && shelf < top) return mul(hex(['#2f6a46', '#a8342a', '#4a3020', '#9a6420', '#34628a', '#c89a2c'][Math.floor(hash(k, at(v, 0.5), 4) * 6)]!), shelf > top - 0.12 ? 1.5 : 1)
      return lerp(p.c, hex('#c8701f'), Math.min(1, Math.floor((Math.abs(u - 0.5) * 1.3 + v * 0.5) * 6) / 5))
    }
    case 'glass': return mod(u * 1.2 + v, 1) < 0.2 ? hex('#d6f0f4') : lerp(hex('#8ec6d8'), hex('#3f7596'), Math.floor(v * 4) / 4)
    case 'cell': return mod(x - x0, 0.24) < 0.09 ? hex(mod(x - x0, 0.24) < 0.045 ? '#d4d8e0' : '#8f95a2') : lerp(hex('#6b4326'), hex('#1c1216'), Math.min(1, Math.floor(v * 4 + 1) / 4))
    case 'lamp': return Math.abs(u - 0.4) < 0.25 ? hex('#fff6cc') : p.c
    case 'stripes': return at(x + 50, 0.42) & 1 ? p.c : p.c2
    case 'wheel': return mul(p.c, 1)
    case 'sign': {
      if (flat || side !== p.hi[2] - p.lo[2] > p.hi[0] - p.lo[0]) return mul(p.c, 0.8)
      const e = Math.min(x - x0, x1 - x, y - y0, y1 - y)
      if (e < Math.max(0.07, foot)) return p.c2
      return !side && ink(p.text, u, v) ? p.c2 : mul(p.c, 0.94 + hash(at(x, 0.5), at(y, 0.12), 4) * 0.14)
    }
    case 'hoops': return mul(p.c, 0.95 + hash(at(q[0], 0.33), at(q[1], 0.5), 8) * 0.1)
    case 'poster': return Math.abs(v - 0.14) < 0.07 || Math.abs(v - 0.86) < 0.05 ? hex('#a8342a') : Math.hypot((u - 0.5) * 1.2, v - 0.48) < 0.2 ? hex('#4a3020') : p.c
    default: return p.c
  }
}
