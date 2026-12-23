import { hash, INK, mix, rgb, toHex } from './canvas'
import { tone, type Material, type Sheet } from './sheet'

/**
 * Animaux réalistes, toujours en pixels nets : on décrit des volumes (corps, encolure, muscles), la lumière vient du haut
 * à gauche, et chaque pixel prend l'une des six teintes de la robe.
 */
export type Point = readonly [number, number]
/** Six teintes, du reflet à l'ombre. */
export type Ramp = readonly [string, string, string, string, string, string]
/** Volume : contour fermé, rayon de l'arrondi, hauteur par rapport aux autres. */
export type Volume = readonly [points: readonly Point[], round: number, z?: number]
/** Bosse (ou creux, si négatif) : centre, rayons, hauteur. */
export type Bump = readonly [x: number, y: number, rx: number, ry: number, height: number]

export interface SculptOptions {
  bumps?: readonly Bump[]
  /** Teintes plus sombres d'autant de crans : pattes du fond. */
  darker?: number
  /** Poils : force, puis direction en radians. */
  fur?: readonly [amount: number, angle: number]
  ink?: boolean
}

/** Six teintes tirées d'une matière des personnages. */
export function rampOf(material: Material): Ramp {
  const [l, m, d] = [rgb(tone(material, 0)), rgb(tone(material, 1)), rgb(tone(material, 2))]
  return [toHex(mix(l, [255, 246, 224], 0.35)), toHex(l), toHex(mix(l, m, 0.6)), toHex(mix(m, d, 0.25)), toHex(d), toHex(mix(d, rgb(INK), 0.45))]
}

/** Courbe fermée qui passe par les points (Catmull-Rom). */
export function curve(points: readonly Point[]): Point[] {
  const n = points.length, out: Point[] = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [points[(i + n - 1) % n]!, points[i]!, points[(i + 1) % n]!, points[(i + 2) % n]!]
    for (let k = 0; k < 6; k++) {
      const t = k / 6
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)
      out.push([at(0), at(1)])
    }
  }
  return out
}
const bounds = (line: readonly Point[], margin: number) => {
  const xs = line.map(([x]) => x), ys = line.map(([, y]) => y)
  return [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin] as const
}
/** Distance au contour (x, y à la suite dans `line`) : positive à l'intérieur, négative dehors. */
function depth(line: Float64Array, x: number, y: number): number {
  let inside = false, best = Infinity, xj = line[line.length - 2]!, yj = line[line.length - 1]!
  for (let i = 0; i < line.length; i += 2) {
    const xi = line[i]!, yi = line[i + 1]!, dx = xj - xi, dy = yj - yi, px = x - xi, py = y - yi
    if (yi > y !== yj > y && px < (dx * py) / dy) inside = !inside
    let t = (px * dx + py * dy) / (dx * dx + dy * dy || 1)
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ex = px - dx * t, ey = py - dy * t, d = ex * ex + ey * ey
    if (d < best) best = d
    xj = xi
    yj = yi
  }
  return inside ? Math.sqrt(best) : -Math.sqrt(best)
}

const LIGHT = [-0.42, -0.72, 0.55] as const
const STEPS = [0.9, 0.74, 0.5, 0.2, -0.22] as const

/** Dessine des volumes fondus ensemble, cernés d'un seul contour. */
export function sculpt(s: Sheet, volumes: readonly Volume[], coat: Ramp | ((x: number, y: number) => Ramp), { bumps = [], darker = 0, fur, ink = true }: SculptOptions = {}): Sheet {
  const w = s.width + 2, h = s.height + 2, height = new Float32Array(w * h).fill(-9), solid = new Uint8Array(w * h)
  const lines = volumes.map(([points]) => curve(points)), boxes = lines.map((line) => bounds(line, 7)), flat = lines.map((line) => Float64Array.from(line.flat()))
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i - 1, y = j - 1
    let top = -9
    volumes.forEach(([, round, z = 0], n) => {
      const [x0, y0, x1, y1] = boxes[n]!
      if (x < x0 || x > x1 || y < y0 || y > y1) return
      const d = depth(flat[n]!, x, y)
      if (d >= 0) solid[j * w + i] = 1
      const k = Math.min(1, d / round), v = d < 0 ? d * 1.6 : round * Math.sqrt(1 - (1 - k) ** 2) + z
      // Les volumes se fondent : pas d'arête entre l'épaule et le corps
      const gap = Math.max(0, 1.6 - Math.abs(top - v)) / 1.6
      top = Math.max(top, v) + gap * gap * 0.4
    })
    if (top > -9) for (const [bx, by, rx, ry, up] of bumps) top += up * Math.exp(-1.4 * (((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2))
    height[j * w + i] = top
  }
  const level = new Int8Array(w * h).fill(-1)
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const n = j * w + i
    if (!solid[n]) continue
    const gx = (height[n + 1]! - height[n - 1]!) / 2, gy = (height[n + w]! - height[n - w]!) / 2, len = Math.hypot(gx, gy, 1)
    let v = (-gx * LIGHT[0] * s.sun - gy * LIGHT[1] + LIGHT[2]) / len
    if (fur) {
      const [amount, angle] = fur, c = Math.cos(angle), q = Math.sin(angle)
      v += (hash(Math.floor((i * c + j * q) / 3.2), Math.round(j * c - i * q), 5) - 0.5) * amount
    }
    const step = STEPS.findIndex((min) => v > min)
    level[n] = Math.min(5, (step < 0 ? 5 : step) + darker)
  }
  // Pas de pixel perdu au milieu d'un aplat
  if (!fur) for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const n = j * w + i, [a, b, c, d] = [level[n - 1], level[n + 1], level[n - w], level[n + w]]
    if (level[n]! >= 0 && a! >= 0 && a === b && b === c && c === d) level[n] = a!
  }
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const n = j * w + i, x = i - 1, y = j - 1
    if (level[n]! >= 0) s.px(x, y, (typeof coat === 'function' ? coat(x, y) : coat)[level[n]!])
    else if (ink && (solid[n - 1] || solid[n + 1] || solid[n - w] || solid[n + w])) s.px(x, y, INK)
  }
  return s
}

/** Contour fermé et arrondi, pour les dessins à plat. */
export function outline(points: readonly Point[]): (x: number, y: number) => boolean {
  const line = curve(points), [x0, y0, x1, y1] = bounds(line, 0)
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false
    let inside = false
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [xi, yi] = line[i]!, [xj, yj] = line[j]!
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
}
