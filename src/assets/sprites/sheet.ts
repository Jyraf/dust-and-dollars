import { Canvas, INK, type Palette } from './canvas'

/** Matières des personnages et objets : trois teintes nettes, [clair, moyen, sombre]. */
const MATERIALS = {
  skin: ['#eab183', '#d18f61', '#a3623f'], pale: ['#ece2d0', '#cfc2ac', '#9c8f7e'], tawny: ['#cf9060', '#ac6e43', '#7c4a2c'], ebony: ['#9a6442', '#784a30', '#543120'], sooty: ['#b88a68', '#93694c', '#654632'],
  hair: ['#6b4226', '#4a2a1a', '#351c13'], black: ['#55505c', '#38343f', '#27232c'], ginger: ['#d9743c', '#b04f26', '#7d3418'], blond: ['#f4cc6a', '#d8a23a', '#a07024'],
  silver: ['#f4f1ea', '#cfcac6', '#98949a'], grey: ['#a5a5b0', '#7d7d8a', '#575763'],
  straw: ['#f2d483', '#d6ac52', '#a07c34'], worn: ['#a58a6c', '#7f654a', '#5a4633'], felt: ['#c99a63', '#a0733f', '#74502c'], gold: ['#ffe07a', '#e3ad2b', '#a8741c'],
  indigo: ['#5f7f96', '#3f5a72', '#293c50'], red: ['#e0523c', '#b52c25', '#7d1c1e'], orange: ['#f0a04a', '#d0752c', '#96501e'], purple: ['#9a63b8', '#6f3f8f', '#4b2a64'], pink: ['#f5a8c0', '#dc7698', '#a84c70'],
  blue: ['#7fb0d8', '#4f82b0', '#34597e'], green: ['#8aa85a', '#5f7f3a', '#41592a'], cream: ['#f7e8c4', '#dcc697', '#ab9066'], white: ['#ffffff', '#e4ddd0', '#b3a99c'],
  denim: ['#6f8fba', '#48668f', '#304566'], slate: ['#6d6880', '#4b475a', '#34303f'], navy: ['#5a6c94', '#3c4b70', '#29344f'], rags: ['#a39a8e', '#7f766b', '#5b534b'],
  brown: ['#9a7350', '#73523a', '#503726'], tan: ['#d3b483', '#ae8b58', '#7c613c'], leather: ['#b0703c', '#84502a', '#5a341c'], dark: ['#6b4634', '#4a3026', '#33201a'],
  suede: ['#dc9458', '#b46a36', '#7f4824'], duster: ['#bfa27a', '#96794f', '#6b5438'], snake: ['#d9c258', '#ae942f', '#776420'], croc: ['#7f9c56', '#56733a', '#3a5028'],
  wood: ['#d8a468', '#ae7a44', '#7a522c'], steel: ['#dfe4ea', '#9aa2ae', '#5f6672'], rust: ['#c08a62', '#8f5f42', '#61402e'], olive: ['#98904f', '#7a7340', '#57522e'],
  /** Équipement mythique : étoffe de nuit, et lumière d'étoile. */
  night: ['#4d63b4', '#2c3a7c', '#1a2150'], star: ['#e6fffa', '#7ff0e2', '#2fa7b0'],
  bronze: ['#c9925a', '#96643a', '#644024'], stripes: ['#f4ecd8', '#d8ccb4', '#a89c86'],
  rope: ['#ecd08c', '#cba65c', '#94753c'], glass: ['#a8ecc4', '#57a87e', '#2f6a50'], amber: ['#f8b850', '#cf7c22', '#8a4a14'], paper: ['#fbf0d6', '#ecd9b2', '#bfa67c'],
} as const satisfies Record<string, readonly [string, string, string]>

export type Material = keyof typeof MATERIALS
type Point = readonly [x: number, y: number]
/** Ligne repère d'une silhouette : y, bord gauche, bord droit. */
export type Span = readonly [y: number, left: number, right: number]

/** Teinte d'une matière : 0 clair, 1 moyen, 2 sombre. */
export const tone = (material: Material, i: 0 | 1 | 2 = 1): string => MATERIALS[material][i]

interface ShapeOptions {
  /** Matière choisie pixel par pixel (motifs). */
  tint?: (x: number, y: number) => Material
  /** Largeur de l'ombre sur le bord droit. */
  shade?: number
  ink?: boolean
}

/** Pixel art à plat : des formes pleines cernées d'un contour, bord gauche clair, bords droit et bas sombres. */
export class Sheet extends Canvas {
  /** -1 pour un dessin qui sera retourné : le soleil reste à gauche une fois en place. */
  sun: 1 | -1 = 1

  /** `box` : le cadre où chercher la forme (gauche, haut, droite, bas), quand on le connaît. */
  shape(within: (x: number, y: number) => boolean, material: Material, { tint, shade = 2, ink = true }: ShapeOptions = {}, [x0, y0, x1, y1]: readonly number[] = [-1, -1, Infinity, Infinity]): this {
    // La forme est évaluée une fois par case, avec une marge pour lire les voisines hors de la toile
    const wide = this.width + shade + 2, mask = new Uint8Array(wide * (this.height + 2))
    const right = Math.min(this.width + shade, Math.ceil(x1)), bottom = Math.min(this.height, Math.ceil(y1))
    for (let y = Math.max(-1, Math.floor(y0)); y <= bottom; y++) for (let x = Math.max(-1, Math.floor(x0)); x <= right; x++) if (within(x, y)) mask[(y + 1) * wide + x + 1] = 1
    return this.fill(mask, wide, material, { tint, shade, ink })
  }

  /** Remplit une forme déjà évaluée : contour, lumière et ombre. */
  private fill(mask: Uint8Array, wide: number, material: Material, { tint, shade = 2, ink = true }: ShapeOptions): this {
    const inside = (x: number, y: number) => x >= -1 && mask[(y + 1) * wide + x + 1] === 1
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!inside(x, y)) {
          if (ink && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) this.px(x, y, INK)
          continue
        }
        let dark = !inside(x, y + 1)
        for (let i = 1; i <= shade; i++) dark ||= !inside(x + i * this.sun, y)
        const light = !dark && (!inside(x - this.sun, y) || !inside(x, y - 1))
        this.px(x, y, tone(tint?.(x, y) ?? material, dark ? 2 : light ? 0 : 1))
      }
    }
    return this
  }

  /** Silhouette décrite par quelques lignes repères, complétées entre elles. */
  spans(rows: readonly Span[], material: Material, options?: ShapeOptions): this {
    // Ligne par ligne, sans interroger chaque case : c'est ce qui dessine les bandits, plusieurs fois par seconde
    const { shade = 2 } = options ?? {}
    const wide = this.width + shade + 2, mask = new Uint8Array(wide * (this.height + 2))
    rows.forEach(([y1, l1, r1], i) => {
      const [y0, l0, r0] = rows[Math.max(0, i - 1)]
      for (let y = y0; y <= y1; y++) {
        const t = y1 === y0 ? 1 : (y - y0) / (y1 - y0)
        if (y < -1 || y > this.height) continue
        const from = (y + 1) * wide
        mask.fill(0, from, from + wide)
        mask.fill(1, from + Math.max(0, Math.round(l0 + (l1 - l0) * t) + 1), from + Math.max(0, Math.min(wide, Math.round(r0 + (r1 - r0) * t) + 2)))
      }
    })
    return this.fill(mask, wide, material, options ?? {})
  }

  /** La même silhouette et son reflet ; `axis` est la somme des deux colonnes symétriques. */
  both(axis: number, rows: readonly Span[], material: Material, options?: ShapeOptions): this {
    return this.spans(rows, material, options).spans(rows.map(([y, l, r]) => [y, axis - r, axis - l]), material, options)
  }

  /** Membre : un trait épais. */
  limb(points: readonly Point[], radius: number, material: Material, options?: ShapeOptions): this {
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
    return this.shape((x, y) => {
      for (let i = 1; i < points.length; i++) {
        const ax = points[i - 1][0], ay = points[i - 1][1], dx = points[i][0] - ax, dy = points[i][1] - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
        if (Math.hypot(x - ax - dx * t, y - ay - dy * t) <= radius) return true
      }
      return false
    }, material, options, [Math.min(...xs) - radius, Math.min(...ys) - radius, Math.max(...xs) + radius, Math.max(...ys) + radius])
  }

  disc(cx: number, cy: number, rx: number, ry: number, material: Material, options?: ShapeOptions): this {
    return this.shape((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, material, options, [cx - rx, cy - ry, cx + rx, cy + ry])
  }
}

/** Clés d'un dessin en texte : k contour, puis une matière en l (clair), m (moyen), d (sombre). */
export const keys = (material: Material, extra: Palette = {}): Palette => ({ k: INK, l: tone(material, 0), m: tone(material, 1), d: tone(material, 2), ...extra })
