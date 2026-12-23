import type { Rarity } from '../../content/trinkets'

/**
 * Lumière et particules de l'ouverture d'une malle (GDD §5.9), sur deux petites toiles agrandies :
 * les rayons derrière la malle, les pièces et les étincelles devant. Tout reste en gros pixels.
 */
type Rgb = readonly [number, number, number]
/** Du plus sombre au plus clair. */
export const LIGHT: Record<Rarity, readonly [Rgb, Rgb, Rgb]> = {
  common: [[96, 72, 48], [168, 132, 88], [241, 220, 174]],
  rare: [[28, 62, 104], [52, 116, 180], [138, 208, 255]],
  epic: [[72, 30, 108], [140, 66, 190], [222, 160, 255]],
  legendary: [[122, 66, 14], [216, 142, 28], [255, 226, 110]],
}
const COIN = { light: '#fff6c4', mid: '#ffd34a', dark: '#a8641c' }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16)
/** Finesse du tour complet : les rayons sont calculés une fois par direction, pas par pixel. */
const TURN = 2048
const css = ([r, g, b]: Rgb) => `rgb(${r},${g},${b})`

interface Bit { x: number; y: number; vx: number; vy: number; age: number; life: number; coin: boolean; color: string; size: number; bounced: boolean }

export class ChestStage {
  /** Couleur de la lumière, qui monte en rareté pendant la charge. */
  light: Rarity = 'common'
  private bits: Bit[] = []
  private w = 0
  private h = 0
  private cx = 0
  private cy = 0
  private floor = 0
  private dist = new Float32Array(0)
  /** Direction de chaque pixel, de 0 à TURN - 1. */
  private angle = new Uint16Array(0)
  private reach = new Float32Array(TURN)
  private shine = new Float32Array(TURN)
  private image: ImageData | null = null
  private cells = new Uint32Array(0)
  private radius = 0
  private goal = 0
  private ring = -1
  private flash = 0
  private rain = 0
  private spin = 0

  constructor(private back: HTMLCanvasElement, private front: HTMLCanvasElement) {}

  /** `cx`, `cy` : cœur de la malle ; `floor` : le sol. En pixels d'écran. */
  resize(width: number, height: number, cx: number, cy: number, floor: number): void {
    // Sur un très grand écran, des pixels plus gros : même style, même coût
    const px = Math.max(width < 640 ? 3 : 4, Math.round(Math.sqrt((width * height) / 130_000)))
    this.w = Math.ceil(width / px)
    this.h = Math.ceil(height / px)
    this.cx = Math.round(cx / px)
    this.cy = Math.round(cy / px)
    this.floor = Math.round(floor / px)
    for (const c of [this.back, this.front]) {
      c.width = this.w
      c.height = this.h
      c.style.width = `${this.w * px}px`
      c.style.height = `${this.h * px}px`
    }
    this.image = this.back.getContext('2d')!.createImageData(this.w, this.h)
    this.cells = new Uint32Array(this.image.data.buffer)
    this.dist = new Float32Array(this.w * this.h)
    this.angle = new Uint16Array(this.w * this.h)
    for (let y = 0, n = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, n++) {
      this.dist[n] = Math.hypot(x - this.cx, y - this.cy)
      this.angle[n] = Math.floor((Math.atan2(y - this.cy, x - this.cx) / (Math.PI * 2) + 1) * TURN) % TURN
    }
  }

  /** La malle touche le sol : poussière des deux côtés. */
  land(): void {
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1
      this.add(this.cx + side * (6 + Math.random() * 10), this.floor - 1, side * (14 + Math.random() * 40), -4 - Math.random() * 16, 0.35 + Math.random() * 0.35, i % 3 ? '#c9a676' : '#8f7350', 1 + (i % 3))
    }
  }

  /** Une secousse : la lumière monte d'un cran. */
  charge(light: Rarity, step: number): void {
    this.light = light
    this.goal = 14 + step * 15
    this.sparks(10 + step * 7, 40 + step * 16)
  }

  burst(light: Rarity, coins: number): void {
    this.light = light
    this.goal = Math.min(150, Math.hypot(this.w, this.h) * 0.42)
    this.radius = this.goal * 1.5
    this.ring = 0
    this.flash = 1
    this.rain = light === 'legendary' ? 2.6 : 0
    this.sparks(light === 'common' ? 30 : 70, 130)
    for (let i = 0; i < coins; i++) this.coin(this.cx + (Math.random() - 0.5) * 12, this.cy, (Math.random() - 0.5) * 110, -60 - Math.random() * 90)
  }

  /** Mouvement réduit : la lumière, sans rien qui bouge. */
  still(light: Rarity): void {
    this.light = light
    this.goal = this.radius = 60
    this.draw()
  }

  frame(dt: number): void {
    this.spin += dt
    this.radius += (this.goal - this.radius) * Math.min(1, dt * 6)
    this.flash = Math.max(0, this.flash - dt * 4)
    if (this.ring >= 0) this.ring += dt * 210
    if (this.rain > 0) {
      this.rain -= dt
      if (Math.random() < dt * 45) this.coin(Math.random() * this.w, -3, (Math.random() - 0.5) * 10, 20)
    }
    for (const b of this.bits) {
      b.age += dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy += (b.coin ? 210 : 60) * dt
      if (b.coin && b.vy > 0 && b.y >= this.floor && !b.bounced) {
        b.bounced = true
        b.vy *= -0.38
        b.vx *= 0.6
      }
    }
    this.bits = this.bits.filter((b) => b.age < b.life && b.y < this.h + 4)
    this.draw()
  }

  private add(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number, coin = false) {
    this.bits.push({ x, y, vx, vy, age: 0, life, color, size, coin, bounced: false })
  }
  private coin(x: number, y: number, vx: number, vy: number) {
    this.add(x, y, vx, vy, 1.5 + Math.random(), COIN.mid, 4, true)
  }
  private sparks(count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8)
      this.add(this.cx, this.cy, Math.cos(a) * v, Math.sin(a) * v - 15, 0.3 + Math.random() * 0.5, css(LIGHT[this.light][i % 3 ? 2 : 1]), i % 4 ? 1 : 2)
    }
  }

  private draw() {
    if (!this.image) return
    const { w, h, radius, spin, ring, dist, angle, cells } = this
    // Couleurs prêtes à écrire d'un bloc (octets A, B, V, R)
    const colors = LIGHT[this.light].map(([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0)
    const reach = radius * (1 + Math.sin(spin * 5) * 0.03)
    const ringWidth = ring < 0 ? 0 : Math.max(0, 5 - ring / 40)
    for (let i = 0; i < TURN; i++) {
      // Deux couronnes de rayons qui tournent en sens inverse
      const a = (i / TURN) * Math.PI * 2
      const long = Math.sin(a * 7 + spin * 0.7) > 0.25, short = Math.sin(a * 11 - spin * 0.9) > 0.5
      this.reach[i] = long ? reach * 1.5 : reach
      this.shine[i] = (long ? 1 : short ? 0.85 : 0.6) * 3.4
    }
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) {
      const d = dist[n]!, a = angle[n]!, far = this.reach[a]!
      let level = 0
      if (d < far) level = Math.min(3, Math.floor((1 - d / far) * this.shine[a]! + BAYER[(y & 3) * 4 + (x & 3)]! * 0.9))
      if (ringWidth > 0 && Math.abs(d - ring) < ringWidth) level = 3
      cells[n] = level === 0 ? 0 : colors[level - 1]!
    }
    this.back.getContext('2d')!.putImageData(this.image, 0, 0)

    const g = this.front.getContext('2d')!
    g.clearRect(0, 0, w, h)
    for (const b of this.bits) {
      const x = Math.round(b.x), y = Math.round(b.y)
      // Les derniers instants clignotent, au lieu de devenir transparents
      if (b.life - b.age < 0.25 && Math.floor(b.age * 24) % 2) continue
      if (!b.coin) {
        g.fillStyle = b.color
        g.fillRect(x, y, b.size, b.size)
        continue
      }
      // La pièce tourne sur elle-même : large, étroite, tranche
      const wide = [4, 2, 1, 2][Math.floor(b.age * 14) % 4]!
      const left = x - (wide >> 1)
      g.fillStyle = COIN.dark
      g.fillRect(left, y - 2, wide, 5)
      g.fillStyle = COIN.mid
      g.fillRect(left, y - 2, Math.max(1, wide - 1), 4)
      g.fillStyle = COIN.light
      g.fillRect(left, y - 2, 1, 2)
    }
    if (this.flash > 0) {
      g.globalAlpha = this.flash * 0.85
      g.fillStyle = '#fff8e0'
      g.fillRect(0, 0, w, h)
      g.globalAlpha = 1
    }
  }
}
