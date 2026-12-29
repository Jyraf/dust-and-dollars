/** La poursuite du train blindé (GDD §9.12) : ce qui défile autour des cavaliers, et le cavalier en selle. */
import { Canvas, hash, INK } from '../sprites/canvas'
import { gallopCanvas, GALLOP } from '../sprites/horse'
import { strip } from '../sprites/puppet'
import { Sheet, tone } from '../sprites/sheet'

/** Largeur du motif qui se répète : tout ce qui défile revient au même point après ce trajet. */
export const PERIOD = 260
/** Une bande de sol : du haut de la bande à sa hauteur, et son temps de passage. Plus c'est près, plus c'est rapide. */
export interface Band { id: string; top: number; height: number; ms: number }
export const BANDS: readonly Band[] = [
  { id: 'far', top: 150, height: 22, ms: 3600 },
  { id: 'poles', top: 96, height: 100, ms: 1700 },
  { id: 'mid', top: 170, height: 36, ms: 1700 },
  { id: 'rails', top: 204, height: 52, ms: 1000 },
  { id: 'near', top: 250, height: 62, ms: 800 },
]
/** Haut des rails : les roues s'y posent. */
export const RAIL_Y = 240

const wrap = (x: number) => ((x % PERIOD) + PERIOD) % PERIOD
/** Bruit lisse qui se raccorde à lui-même au bout du motif. `cells` : nombre de bosses. */
const smooth = (x: number, cells: number, seed: number) => {
  const u = (wrap(x) / PERIOD) * cells, i = Math.floor(u), t = u - i
  return hash(i, seed) + (hash((i + 1) % cells, seed) - hash(i, seed)) * t * t * (3 - 2 * t)
}
const GRASS = ['#b4ac50', '#a4a44a', '#96a04a', '#8a9444', '#cdbb58']
const DUST = ['#d8b264', '#cca45a', '#e2be74', '#c2985a']

/** Herbe et terre mêlées, par longues taches couchées. */
function meadow(s: Canvas, top: number, bottom: number, seed: number, dry: number) {
  for (let y = top; y < bottom; y++) for (let x = 0; x < PERIOD; x++) {
    const patch = smooth(x + y * 3, 9, seed + (y >> 3)) * 0.6 + smooth(x, 26, seed + 40 + (y >> 1)) * 0.4, grain = hash(x >> 1, y, seed)
    s.px(x, y, patch > dry ? GRASS[grain > 0.9 ? 4 : grain < 0.16 ? 3 : patch > dry + 0.16 ? 2 : 1] : DUST[grain > 0.92 ? 2 : grain < 0.12 ? 3 : patch < dry - 0.2 ? 0 : 1])
  }
}
/** Touffe d'herbe haute ; elle peut chevaucher la couture. */
function tuft(s: Canvas, x: number, foot: number, size: number, seed: number) {
  for (let i = -size; i <= size; i++) {
    const h = Math.round((size - Math.abs(i) * 0.6) * (1.1 + hash(i, seed) * 0.9)), lean = Math.round((i / size) * h * 0.35)
    for (let j = 0; j < h; j++) s.px(wrap(x + i + Math.round((lean * j) / h)), foot - j, j > h - 2 ? '#e2d070' : i < 0 ? '#a8a44c' : '#7c863c')
  }
}
function stone(s: Canvas, x: number, foot: number, w: number, h: number) {
  for (let j = 0; j < h; j++) { const half = Math.round((w / 2) * Math.sqrt(1 - (j / h) ** 2)); for (let i = -half; i <= half; i++) s.px(wrap(x + i), foot - j, Math.abs(i) === half || j === h - 1 ? INK : i < 0 && j > h / 3 ? '#c9b8a4' : i > half * 0.4 ? '#7c6a60' : '#a08e7e') }
}

const DRAW: Record<string, (s: Sheet) => void> = {
  far: (s) => meadow(s, 0, s.height, 3, 0.36),
  mid: (s) => {
    meadow(s, 0, s.height, 11, 0.4)
    for (const [x, y, n] of [[22, 12, 4], [94, 26, 6], [160, 9, 4], [214, 30, 6]] as const) tuft(s, x, y, n, x)
  },
  // Poteaux du télégraphe et leurs fils, derrière le train
  poles: (s) => {
    for (const x of [64, 194]) {
      s.limb([[x, 6], [x, 92]], 1.6, 'wood', { shade: 1 })
      for (const y of [12, 21]) { s.limb([[x - 9, y], [x + 9, y]], 1.1, 'brown', { shade: 0 }); for (const d of [-8, 8]) s.rect(x + d - 1, y - 4, 3, 3, tone('glass', 0)).px(x + d + 1, y - 2, tone('glass', 1)) }
    }
    for (const top of [8, 17]) for (let x = 0; x < PERIOD; x++) { const y = Math.round(top + Math.sin(((wrap(x - 64) % 130) / 130) * Math.PI) * 7); s.px(x, y, s.get(x, y) ?? '#4a3830') }
  },
  // Ballast, traverses, deux files de rails vues d'un peu haut
  rails: (s) => {
    meadow(s, 0, s.height, 23, 0.5)
    for (let x = 0; x < PERIOD; x++) for (let y = Math.round(14 + smooth(x, 30, 5) * 4); y < 45 + smooth(x, 34, 6) * 5; y++) { const g = hash(x, y, 9); s.px(x, y, g > 0.82 ? '#c4b09a' : g > 0.5 ? '#a08a76' : g > 0.2 ? '#86705e' : '#5e4a40') }
    for (let i = 0; i < 20; i++) { const x = i * 13; for (let y = 20; y < 43; y++) { const l = Math.round(x + 3 - (y - 20) * 0.12), w = 6 + (y > 34 ? 1 : 0); for (let k = -1; k <= w; k++) s.px(wrap(l + k), y, k < 0 || k === w || y === 42 ? '#3a241c' : k === 0 ? '#a87850' : hash(l + k, y >> 2, i) > 0.7 ? '#6a4630' : '#85593a') } }
    for (const y of [23, 36]) s.rect(0, y, PERIOD, 1, tone('steel', 0)).rect(0, y + 1, PERIOD, 1, tone('steel', 1)).rect(0, y + 2, PERIOD, 1, tone('steel', 2)).rect(0, y + 3, PERIOD, 1, INK)
  },
  near: (s) => {
    meadow(s, 0, s.height, 31, 0.44)
    for (const [x, y, n] of [[12, 14, 5], [70, 30, 7], [128, 12, 5], [150, 52, 9], [206, 24, 6], [246, 48, 8]] as const) tuft(s, x, y, n, x)
    stone(s, 100, 46, 14, 7)
    stone(s, 186, 58, 20, 10)
    stone(s, 40, 58, 10, 5)
  },
}
const drawn = new Map<string, Canvas>()
const cached = (key: string, paint: () => Canvas): Canvas => {
  const known = drawn.get(key) ?? paint()
  drawn.set(key, known)
  return known
}
/** Le motif trois fois de suite : la rue en montre deux, le troisième entre pendant que le premier sort. */
export const bandCanvas = ({ id, height }: Band): Canvas => cached(id, () => {
  const s = new Sheet(PERIOD, height)
  DRAW[id]!(s)
  return strip([s, s, s])
})

/** La colline percée par la voie : elle passe entre les cavaliers et le train. Une bouche à chaque bout. */
export const TUNNEL = { width: 820, height: 176, foot: 168 } as const
const ROCK = ['#c4623c', '#b05034', '#a84a30', '#96402c', '#8c3a2a']
export const tunnelHill = (): Canvas => cached('tunnel', () => {
  const s = new Sheet(TUNNEL.width, TUNNEL.height), { width, foot } = TUNNEL
  const wave = (x: number, len: number, seed: number) => { const u = x / len, i = Math.floor(u), t = u - i; return hash(i, seed) + (hash(i + 1, seed) - hash(i, seed)) * t * t * (3 - 2 * t) }
  for (let x = 0; x < width; x++) {
    const edge = Math.min(x, width - 1 - x)
    // Deux flancs en marches, un sommet dentelé
    const h = Math.min(150, 96 + edge * 0.9) + wave(x, 40, 5) * 14 - 8, top = Math.round((foot - h) / 4) * 4 + Math.round(wave(x, 5, 9) * 2), base = foot - Math.round(wave(x, 9, 3) * 5)
    for (let y = Math.max(0, top); y < base; y++) {
      // Des bancs de roche décalés : les fentes s'arrêtent d'un banc à l'autre
      const v = y + Math.round(wave(x, 46, 6) * 16), shelf = Math.floor(v / 17), ledge = v % 17, crack = wave(x + shelf * 37 + wave(y, 6, shelf) * 3, 7, 21 + shelf), band = ROCK[(shelf * 2 + (ledge > 9 ? 1 : 0)) % ROCK.length]!
      s.px(x, y, y === top ? INK : y - top < 3 ? '#e08a5c' : base - y < 3 ? '#5e261e' : ledge < 2 ? '#dc7e52' : ledge > 15 ? '#6a2a20' : crack > 0.88 ? '#6a2a20' : crack < 0.1 ? '#cc6a42' : hash(x >> 1, y, 4) > 0.94 ? '#7c3026' : band)
    }
  }
  // Une bouche à chaque bout : étais de bois et linteau, le train disparaît derrière
  for (const [x, d] of [[0, 1], [width - 1, -1]] as const) {
    const post = x + d * 5
    s.limb([[post, foot - 84], [post, foot - 1]], 5, 'wood', { shade: 2 }).limb([[x, foot - 88], [x + d * 26, foot - 88]], 5, 'brown', { shade: 1 }).limb([[post, foot - 66], [post + d * 15, foot - 84]], 2, 'brown', { shade: 0 })
    for (const y of [70, 40, 12]) s.px(post, foot - y, INK).px(post + 1, foot - y, tone('steel', 0))
  }
  return s
})

export const gallopStrip = (level: number): Canvas => cached(`horse.${level}`, () => strip(Array.from({ length: GALLOP.frames }, (_, i) => gallopCanvas(level, i))))

/** Ligne où l'on coupe un personnage debout pour l'asseoir : sous la ceinture. */
export const WAIST = 49
/** Les teintes les plus présentes d'une bande du dessin, de la plus claire à la plus sombre. */
function shades(c: Canvas, from: number, to: number): [string, string, string] {
  const count = new Map<string, number>(), light = (h: string) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11
  for (let y = from; y < to; y++) for (let x = 0; x < Math.min(c.width, 42); x++) { const v = c.get(x, y); if (v && v !== INK) count.set(v, (count.get(v) ?? 0) + 1) }
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v).sort((a, b) => light(b) - light(a))
  return [top[0] ?? tone('brown', 0), top[1] ?? top[0] ?? tone('brown', 1), top[2] ?? top[1] ?? tone('brown', 2)]
}
export const LEG = { width: 26, height: 40 } as const
const legs = new WeakMap<Canvas, Canvas>()
/** La jambe pliée d'un cavalier, dans l'étrier, aux couleurs de sa tenue : marche avec tous les skins. */
export function saddleLeg(rider: Canvas): Canvas {
  const known = legs.get(rider)
  if (known) return known
  // Un haut-de-forme agrandit la toile vers le haut : on compte depuis les pieds.
  const base = rider.height - 80, out = new Canvas(LEG.width, LEG.height)
  const part = (points: readonly (readonly [number, number])[], r: number, [l, m, d]: readonly [string, string, string]) => {
    const s = new Sheet(LEG.width, LEG.height).limb(points, r, 'slate', { shade: 2 }), swap: Record<string, string> = { [tone('slate', 0)]: l, [tone('slate', 1)]: m, [tone('slate', 2)]: d, [INK]: INK }
    s.cells.forEach((c, i) => { if (c) out.cells[i] = swap[c] })
  }
  const cloth = shades(rider, base + 52, base + 62), boot = shades(rider, base + 70, base + 79)
  part([[7, 6], [17, 14]], 5, cloth)
  part([[17, 14], [14, 25]], 4, cloth)
  part([[14, 24], [13, 32]], 3.6, boot)
  part([[13, 34], [19, 35.5]], 2.6, boot)
  legs.set(rider, out)
  return out
}
