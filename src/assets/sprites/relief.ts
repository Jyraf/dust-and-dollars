import { Canvas, clamp, hash, INK, mix, rgb, scale, toHex, type Rgb } from './canvas'

/**
 * Peinture en relief, pour les bâtiments (128 × 60). Chaque pixel a une couleur, une hauteur et une lueur :
 * `finish` en déduit les ombres portées (lumière en haut à gauche), les arêtes et les halos.
 */
type Paint = (x: number, y: number) => Rgb | undefined

const W = 128
const H = 60
/** Première ligne du sol. */
export const GROUND = 58
const VOID = -20

export const FONT: Record<string, readonly string[]> = {
  A: ['..###..', '..###..', '.##.##.', '.##.##.', '.##.##.', '#######', '##...##', '##...##', '##...##'],
  B: ['######.', '.##..##', '.##..##', '.##..##', '.#####.', '.##..##', '.##..##', '.##..##', '######.'],
  E: ['#######', '.##...#', '.##....', '.##.#..', '.####..', '.##.#..', '.##....', '.##...#', '#######'],
  F: ['#######', '.##...#', '.##....', '.##.#..', '.####..', '.##.#..', '.##....', '.##....', '####...'],
  G: ['..####.', '.##..##', '##....#', '##.....', '##..###', '##...##', '##...##', '.##..##', '..####.'],
  H: ['##...##', '##...##', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
  I: ['.#####.', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '.#####.'],
  L: ['####...', '.##....', '.##....', '.##....', '.##....', '.##....', '.##...#', '.##..##', '#######'],
  M: ['##...##', '###.###', '#######', '##.#.##', '##.#.##', '##...##', '##...##', '##...##', '##...##'],
  N: ['##...##', '###..##', '###..##', '####.##', '##.#.##', '##.####', '##..###', '##..###', '##...##'],
  O: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  P: ['######.', '.##..##', '.##..##', '.##..##', '.#####.', '.##....', '.##....', '.##....', '####...'],
  Q: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##.#.##', '##.####', '##..##.', '.####.#'],
  R: ['######.', '.##..##', '.##..##', '.##..##', '.#####.', '.####..', '.##.##.', '.##..##', '###..##'],
  S: ['.#####.', '##...##', '##....#', '####...', '.#####.', '...####', '#....##', '##...##', '.#####.'],
  U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
}

export class Relief {
  private color: (Rgb | undefined)[] = new Array(W * H)
  private height = new Float32Array(W * H).fill(VOID)
  private glow = new Float32Array(W * H)
  /** Zone ajourée (balustrade) où le contour ne se dessine pas. */
  open: readonly [x: number, y: number, w: number, h: number] = [0, 0, 0, 0]

  put(x: number, y: number, c: Rgb, z: number, glow = 0): this {
    if (x < 0 || y < 0 || x >= W || y >= H) return this
    const i = y * W + x
    this.color[i] = c
    this.height[i] = z
    this.glow[i] = glow
    return this
  }

  area(x: number, y: number, w: number, h: number, z: number, paint: Paint, glow = 0): this {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        const c = paint(i, j)
        if (c) this.put(i, j, c, z, glow)
      }
    }
    return this
  }

  /** Planches horizontales : une teinte par planche, des veines, des clous et des joints. */
  boards(hex: string, step = 4, seed = 0): Paint {
    const base = rgb(hex)
    return (x, y) => {
      const row = Math.floor(y / step)
      const joint = Math.floor(hash(row, seed) * 40)
      let f = 0.9 + hash(row, Math.floor((x + joint) / 40), seed) * 0.2 + (hash(Math.floor((x + row * 7) / 6), y, seed) - 0.5) * 0.12
      if (y % step === step - 1) f *= 0.66
      else if (y % step === 0) f *= 1.08
      if ((x + joint) % 40 === 0) f *= 0.7
      if (hash(x, row, 9) > 0.985 && y % step === 1) f *= 0.62
      return scale(base, f)
    }
  }

  beam(hex: string, seed = 1): Paint {
    const base = rgb(hex)
    return (x, y) => scale(base, 0.92 + hash(Math.floor(x / 5), y, seed) * 0.16)
  }

  /** Briques ou pierres de taille : largeur × hauteur, joints compris. */
  blocks(hex: string, w: number, h: number, joint = 0.68, seed = 3): Paint {
    const base = rgb(hex)
    return (x, y) => {
      const row = Math.floor(y / h)
      const sx = x + (row % 2) * Math.floor(w / 2)
      if (y % h === h - 1 || sx % w === 0) return scale(base, joint)
      return scale(base, 0.88 + hash(Math.floor(sx / w), row, seed) * 0.22)
    }
  }

  post(x: number, y: number, w: number, h: number, z: number, hex: string): this {
    const base = rgb(hex)
    return this.area(x, y, w, h, z, (i, j) =>
      scale(base, [1.25, 1, 0.7][Math.min(2, Math.floor(((i - x) * 3) / w))] * (0.95 + hash(i, Math.floor(j / 3)) * 0.1)),
    )
  }

  /** Toit en pente vu de face : bardeaux, plus en avant vers le bas. */
  shingles(cx: number, y: number, top: number, bottom: number, h: number, z: number, hex: string): this {
    const base = rgb(hex)
    for (let j = 0; j < h; j++) {
      const half = (top + ((bottom - top) * j) / Math.max(1, h - 1)) / 2
      const row = Math.floor(j / 3)
      this.area(Math.round(cx - half), y + j, Math.round(half * 2), 1, z + j * 0.35, (x) => {
        const sx = x + (row % 2) * 3
        return scale(base, (0.86 + hash(Math.floor(sx / 6), row, 4) * 0.3) * (j % 3 === 2 ? 0.66 : sx % 6 === 0 ? 0.78 : 1))
      })
    }
    return this.area(Math.round(cx - bottom / 2), y + h - 1, Math.round(bottom), 1, z + h * 0.35, () => scale(base, 0.6))
  }

  /** Fenêtre éclairée de l'intérieur, avec cadre, rideaux et petits carreaux. */
  pane(x: number, y: number, w: number, h: number, z: number, curtain?: string, frame = '#dcc89c', warm: readonly [string, string] = ['#ffe08a', '#b8611f']): this {
    this.area(x - 2, y - 2, w + 4, h + 4, z + 1.5, this.beam(frame))
    this.area(x - 3, y - 3, w + 6, 1, z + 2.5, this.beam(toHex(scale(rgb(frame), 1.08))))
    this.area(x - 3, y + h + 2, w + 6, 1, z + 2.5, this.beam(toHex(scale(rgb(frame), 1.08))))
    this.area(x, y, w, h, z - 2, (i, j) => {
      const cx = (i - x - w / 2 + 0.5) / w
      const cy = (j - y - h * 0.6) / h
      if (curtain && Math.abs(cx) * w > w * 0.16 + (j - y) * 0.16) return scale(rgb(curtain), 0.75 + (i % 2) * 0.3)
      return mix(rgb(warm[0]), rgb(warm[1]), clamp(Math.hypot(cx * 1.3, cy) * 1.5))
    }, 0.85)
    const cross = this.beam(toHex(scale(rgb(frame), 0.62)))
    if (w > 7) this.area(x + Math.floor(w / 2), y, 1, h, z, cross)
    return this.area(x, y + Math.floor(h * 0.45), w, 1, z, cross)
  }

  /** Bouteilles et boîtes derrière une vitrine : `bottom` est la ligne de l'étagère. */
  goods(x: number, bottom: number, w: number, z: number): this {
    const colors = ['#2f5a36', '#7a2a1c', '#3a2618', '#5a3a18', '#2f4a6a', '#8a6a1c']
    for (let i = 1; i < w - 1; i += 2) {
      const h = 3 + Math.floor(hash(i, x) * 4)
      const c = rgb(colors[Math.floor(hash(x, i, 2) * colors.length)])
      this.area(x + i, bottom - h + 1, 1, h, z, () => c, 0.6).put(x + i, bottom - h, scale(c, 1.5), z, 0.6)
    }
    return this
  }

  door(x: number, y: number, w: number, h: number, z: number, hex: string, glass = true): this {
    this.area(x - 2, y - 2, w + 4, h + 2, z + 1.5, this.beam(toHex(scale(rgb(hex), 1.35))))
    this.area(x, y, w, h, z - 1, (i, j) => scale(rgb(hex), (i - x === 2 || i - x === w - 3) && j - y > 1 ? 0.72 : 0.95 + hash(i, Math.floor(j / 4)) * 0.1))
    if (glass) this.area(x + 3, y + 3, w - 6, Math.floor(h * 0.35), z - 2, (i, j) => mix(rgb('#ffe08a'), rgb('#c9782a'), clamp((i + j - x - y) / w)), 0.85)
    return this.put(x + w - 3, y + Math.floor(h * 0.6), rgb('#ffd24a'), z, 1)
  }

  /** Texte en lettres dorées ou peintes, centré sur `cx`. */
  text(cx: number, y: number, text: string, z: number, from = '#ffe9a8', to = '#d99a2c', step = 8.5): this {
    const x0 = cx - (text.length * step - (step - 7)) / 2
    ;[...text].forEach((letter, n) =>
      FONT[letter]?.forEach((row, j) => [...row].forEach((v, i) => v === '#' && this.put(Math.round(x0 + n * step) + i, y + j, mix(rgb(from), rgb(to), j / 9), z))),
    )
    return this
  }

  /** Enseigne : panneau encadré et texte. */
  sign(cx: number, y: number, text: string, z: number, board: string, frame: string, from?: string, to?: string): this {
    const w = Math.round(text.length * 8.5 + 7)
    const x = Math.round(cx - w / 2)
    this.area(x, y, w, 13, z, (i, j) =>
      i === x || i === x + w - 1 || j === y || j === y + 12 ? rgb(frame) : scale(rgb(board), 0.9 + hash(Math.floor(i / 7), j, 4) * 0.2),
    )
    return this.text(cx, y + 2, text, z + 2, from, to)
  }

  /** Cylindre couché (chaudière) ou debout (silo), éclairé en haut ou à gauche. */
  tube(x: number, y: number, w: number, h: number, z: number, hex: string, lying: boolean): this {
    const base = rgb(hex)
    return this.area(x, y, w, h, z, (i, j) => {
      const t = lying ? (j - y + 0.5) / h : (i - x + 0.5) / w
      return scale(base, [0.9, 1.35, 1.15, 1, 0.8, 0.6][Math.min(5, Math.floor(t * 6))])
    })
  }

  wheel(cx: number, cy: number, r: number, z: number, rim: string, hub: string): this {
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j)
        if (d > r + 0.4) continue
        if (d > r - 1.5) this.put(cx + i, cy + j, scale(rgb(rim), i + j < 0 ? 1.25 : 0.85), z + 1)
        else if (d < 1.6) this.put(cx + i, cy + j, rgb(hub), z + 2)
        else if (i === 0 || j === 0 || Math.abs(i) === Math.abs(j)) this.put(cx + i, cy + j, scale(rgb(hub), 0.8), z)
      }
    }
    return this
  }

  barrel(x: number, y: number): this {
    for (let j = 0; j < 11; j++) {
      const b = j < 2 || j > 8 ? 0 : 1
      for (let i = -b; i < 8 + b; i++) {
        const t = (i + b + 0.5) / (8 + 2 * b)
        const f = 0.55 + 0.75 * Math.sin(Math.PI * clamp(t * 0.85 + 0.12)) ** 1.5
        this.put(x + i, y + j, scale(rgb(j === 2 || j === 8 ? '#6d6a70' : '#8d5530'), f * ((i + 20) % 3 === 0 ? 0.85 : 1)), 17)
      }
    }
    return this.area(x + 1, y, 6, 1, 17, () => rgb('#5a3420'))
  }

  crate(x: number, y: number, s = 11): this {
    this.area(x, y, s, s, 15, this.beam('#a87040'))
    this.area(x + 2, y + 2, s - 4, s - 4, 13, this.boards('#c08a52', 3, x))
    for (let i = 2; i < s - 2; i++) this.put(x + i, y + i, rgb('#a87040'), 15)
    return this
  }

  lantern(x: number, y: number, z: number): this {
    this.area(x, y - 1, 1, 1, z, () => rgb('#2a1c18'))
    return this.area(x - 1, y, 3, 4, z + 1, (i, j) => (j === y || j === y + 3 ? rgb('#2a1c18') : rgb(i === x ? '#fff2b0' : '#ffc34a')), 1)
  }

  stamp(x: number, y: number, z: number, rows: readonly string[], palette: Record<string, string>, glow = 0): this {
    rows.forEach((row, j) => [...row].forEach((c, i) => palette[c] && this.put(x + i, y + j, rgb(palette[c]), z, glow)))
    return this
  }

  /** Calcule la lumière et rend la toile finie, posée sur le sol. */
  finish(): Canvas {
    for (let y = GROUND; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (y > GROUND || !this.color[y * W + x]) this.put(x, y, scale(rgb('#a1552f'), 0.85 + hash(Math.floor(x / 2), y, 8) * 0.28), y === GROUND ? 14 : 20)
      }
    }
    const heightAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H || !this.color[y * W + x] ? VOID : this.height[y * W + x])
    const canvas = new Canvas(W, H)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const at = y * W + x
        const base = this.color[at]
        if (!base) continue
        const z = this.height[at]
        const glow = this.glow[at]
        let light = 1
        for (let s = 1; s < 14; s++) {
          if (heightAt(Math.round(x - s * 0.6), y - s) > z + s * 1.15) {
            light = s < 9 ? 0.55 : 0.7
            break
          }
        }
        if (y < GROUND) {
          if (heightAt(x, y - 1) < z - 1 || heightAt(x - 1, y) < z - 1.5) light *= 1.16
          if (heightAt(x, y + 1) < z - 1 || heightAt(x + 1, y) < z - 1.5) light *= 0.8
        }
        light += (1 - light) * glow
        const cold = light < 0.85
        let c: Rgb = [base[0] * light, base[1] * light * (cold ? 0.97 : 1), base[2] * light * (cold ? 1.12 : 1)]
        if (!glow && y < GROUND) {
          let near = 0
          for (let j = -4; j <= 4; j++) {
            for (let i = -4; i <= 4; i++) {
              if (x + i >= 0 && x + i < W && this.glow[(y + j) * W + x + i] > 0.5) near = Math.max(near, 1 - Math.hypot(i, j) / 5)
            }
          }
          c = [c[0] + near * 38, c[1] + near * 20, c[2] + near * 4]
        }
        // Palette resserrée, pour garder l'aspect pixel art.
        canvas.px(x, y, toHex([Math.round(c[0] / 9) * 9, Math.round(c[1] / 9) * 9, Math.round(c[2] / 9) * 9]))
      }
    }
    const [ox, oy, ow, oh] = this.open
    const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < GROUND && this.color[y * W + x] !== undefined
    for (let y = 0; y < GROUND; y++) {
      for (let x = 0; x < W; x++) {
        if (filled(x, y) || (x >= ox && x < ox + ow && y >= oy && y < oy + oh)) continue
        if (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1)) canvas.px(x, y, INK)
      }
    }
    return canvas
  }
}
