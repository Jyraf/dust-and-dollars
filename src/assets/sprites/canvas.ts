/**
 * Toile de pixels : on y dessine les sprites une fois, puis PixelSprite les transforme en image.
 * Couleurs en `#rrggbb` ; une case vide est transparente.
 */
export type Palette = Record<string, string>
export type Rgb = readonly [number, number, number]

/** Contour commun à tous les sprites. */
export const INK = '#2a1614'

export const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
export const toHex = (c: Rgb): string => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
export const clamp = (v: number, min = 0, max = 1): number => Math.max(min, Math.min(max, v))
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const scale = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]

/** Hasard reproductible entre 0 et 1 : un sprite est toujours dessiné à l'identique. */
export function hash(x: number, y = 0, z = 0): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}

export class Canvas {
  readonly cells: (string | undefined)[]

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cells = new Array(width * height)
  }

  get(x: number, y: number): string | undefined {
    return x < 0 || y < 0 || x >= this.width || y >= this.height ? undefined : this.cells[y * this.width + x]
  }

  px(x: number, y: number, color: string | undefined): this {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.cells[y * this.width + x] = color
    return this
  }

  rect(x: number, y: number, w: number, h: number, color: string): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, color)
    return this
  }

  /** Dessin en texte : chaque caractère est une clé de palette ; une clé absente (« . ») laisse voir le dessous. */
  stamp(x: number, y: number, rows: readonly string[], palette: Palette): this {
    rows.forEach((row, j) => [...row].forEach((char, i) => palette[char] && this.px(x + i, y + j, palette[char])))
    return this
  }

  /** La même, retournée de gauche à droite. */
  flipped(): Canvas {
    const out = new Canvas(this.width, this.height)
    this.cells.forEach((c, n) => out.px(this.width - 1 - (n % this.width), Math.floor(n / this.width), c))
    return out
  }

  /** Copie une autre toile par-dessus celle-ci. */
  paste(x: number, y: number, other: Canvas): this {
    other.cells.forEach((c, n) => c && this.px(x + (n % other.width), y + Math.floor(n / other.width), c))
    return this
  }
}
