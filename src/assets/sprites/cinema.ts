import { Canvas, hash, INK } from './canvas'
import { BISON } from '../street/skyline'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Plans de cinéma des duels de légende (GDD §9.11). Les fonds font 128 × 112 et sont recadrés à l'écran :
 * l'essentiel reste au centre.
 */
export const [SHOT_W, SHOT_H] = [128, 112]
export const paint = (s: Canvas, color: (x: number, y: number) => string | null) => {
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const c = color(x, y); if (c) s.px(x, y, c) }
  return s
}
const SUNSET = ['#3a1030', '#5c1a38', '#86263a', '#b03a34', '#d4562e', '#ee7c30', '#f8a640', '#fcc860']
/** Dégradé tramé, comme le ciel de la rue. */
export const dusk = (x: number, y: number, h: number) => {
  const k = (y / h) * (SUNSET.length - 1), i = Math.floor(k)
  return SUNSET[Math.min(SUNSET.length - 1, i + (k - i > [0.2, 0.7, 0.95, 0.45][(x % 2) + (y % 2) * 2]! ? 1 : 0))]!
}

/** Soleil géant au ras du canyon. */
function sun(): Canvas {
  const ground = 86
  return paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
    const d = Math.hypot(x - 63.5, y - 58)
    const wall = (Math.abs(x - 63.5) - 34) / 30, step = Math.floor(wall * 5 + hash(x >> 3, 1, 3) * 1.6)
    if (y >= ground) {
      // La rue file vers le soleil, un reflet au milieu
      const spread = 5 + (y - ground) * 0.9, off = Math.abs(x - 63.5)
      return off < spread && hash(x >> 2, y, 8) > 0.35 ? (off < spread / 2 ? '#d4562e' : '#86263a') : hash(x, y, 4) > 0.93 ? '#5c1a38' : '#2a0c24'
    }
    if (wall > 0 && y > ground - 8 - step * 8) return y % 9 === 4 ? '#5c1a38' : hash(x >> 1, y >> 2, 6) > 0.8 ? '#4a1434' : '#3a1030'
    if (d < 38) return y > 62 && (y - 62) % 6 < (y - 58) / 9 ? dusk(x, y, ground) : d < 34 ? (d < 24 ? '#fff6c8' : '#ffe894') : '#fcc860'
    if (d < 44 && (x + y) % 2) return '#fcc860'
    return dusk(x, y, ground)
  })
}

/** La rue au ras du sol, pour la botte. */
const dirt = (): Canvas => paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
  if (y < 80) return dusk(x, y, 88)
  if (y === 80) return '#5c1a38'
  return hash(x >> 1, y, 5) > 0.88 ? '#e8a060' : hash(x >> 2, y, 7) > 0.8 ? '#8a4630' : y < 84 ? '#a85a38' : '#b86a40'
})

const bisonAt = (x: number, y: number, x0: number, y0: number) => { const c = BISON[y - y0]?.[x - x0]; return c !== undefined && c !== '.' }
/** Le même soleil sur la prairie : des bisons passent devant, les herbes ondulent au premier plan. */
function prairie(): Canvas {
  const ground = 82
  return paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
    const d = Math.hypot(x - 63.5, y - 60), hill = ground - Math.round(5 + 4 * Math.sin(x / 17) + 2 * Math.sin(x / 6)), blade = SHOT_H - 9 - Math.floor(hash(x, 2) * 14 + 7 * Math.abs(x - 63.5) / 64)
    if (y >= blade) return hash(x, y >> 2, 3) > 0.8 ? '#5c1a38' : '#1e0818'
    if (y >= ground) return hash(x >> 1, y, 8) > 0.7 ? '#d4562e' : hash(x, y >> 1, 4) > 0.75 ? '#5c1a38' : '#86263a'
    if (y >= hill || [[4, 70], [22, 66], [97, 68], [112, 72]].some(([a, b]) => bisonAt(x, y, a!, b!))) return '#3a1030'
    if (d < 38) return y > 66 && y % 5 === 0 ? '#f8a640' : d < 34 ? (d < 24 ? '#fff6c8' : '#ffe894') : '#fcc860'
    if (d < 44 && (x + y) % 2) return '#fcc860'
    return dusk(x, y, ground)
  })
}
const meadow = (): Canvas => paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
  const tall = 74 - Math.floor(hash(x, 6) * 20)
  if (y < tall) return dusk(x, y, 88)
  if (y < 82) return hash(x, 9) > 0.5 ? '#8a6a24' : '#b88a30'
  return hash(x >> 1, y, 5) > 0.8 ? '#e8c050' : hash(x, y >> 2, 7) > 0.7 ? '#6e5420' : '#a8822c'
})

const PALE = ['#6d8caa', '#86a3be', '#a2bad0', '#bfd0df', '#dae5ec', '#eef4f7']
const mist = (x: number, y: number, h: number) => PALE[Math.min(5, Math.floor((y / h) * 5.4 + (((x + y) % 2) - 0.5) * 0.4 + 0.2))]!
/** Tempête de neige : un soleil pâle, des sapins couchés par le vent, et la piste qui s'efface. */
function whiteout(): Canvas {
  const ground = 86
  return paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
    if (hash(x - y * 2, y, 3) > 0.985) return '#ffffff'
    if (y >= ground + Math.sin(x / 9) * 2) return hash(x >> 2, y, 4) > 0.86 ? '#b9ccdc' : (y + (x >> 4)) % 9 === 0 ? '#cfdde8' : '#eef4f8'
    const side = Math.abs(x - 63.5)
    for (const k of [-1, 0, 1]) {
      const cell = Math.floor(x / 15) + k, cx = cell * 15 + 7 + hash(cell, 1) * 5, off = Math.abs(cx - 63.5), top = ground + 2 - (off > 30 ? 34 + hash(cell, 2) * 30 : 0), down = y - top
      if (down > 0 && Math.abs(x - cx - (ground - y) * 0.06) < Math.min(9, down * 0.16 + (down % 9) * 0.55)) return down % 9 < 2 ? '#e4edf4' : x > cx ? '#3e566c' : '#54708a'
    }
    const d = Math.hypot(x - 63.5, y - 42)
    if (d < 24) return d < 18 ? '#ffffff' : '#f4f8fa'
    if (d < 30 && (x + y) % 2) return '#f4f8fa'
    return y > 80 - side * 0.7 - hash(x >> 2, 5) * 3 ? '#93adc4' : mist(x, y, ground)
  })
}
const snow = (): Canvas => paint(new Canvas(SHOT_W, SHOT_H), (x, y) => {
  if (y < 78 + Math.sin(x / 11) * 2) return hash(x - y, y, 2) > 0.985 ? '#ffffff' : mist(x, y, 92)
  return hash(x >> 1, y, 5) > 0.9 ? '#ffffff' : hash(x >> 2, y, 7) > 0.84 ? '#b9ccdc' : '#e4edf4'
})

/** Botte de profil, talon à gauche ; l'éperon est à part pour tourner. */
function boot(): Canvas {
  const s = new Sheet(72, 78)
  s.spans([[0, 12, 46], [20, 15, 44], [26, 13, 47]], 'worn', { shade: 5 })
  s.spans([[22, 13, 43], [46, 15, 40], [58, 13, 46], [64, 12, 60], [70, 12, 67]], 'dark', { shade: 5 })
  s.spans([[70, 12, 68], [73, 12, 68]], 'black', { shade: 2 }).spans([[73, 12, 24], [77, 13, 23]], 'black', { shade: 2 })
  s.stamp(20, 28, ['..l...l..', '.l.l.l.l.', 'l...l...l', '.l.....l.', '..l...l..', '...l.l...', '....l....'], { l: tone('leather', 0) })
  s.stamp(38, 62, ['ll...', '..lll', '.....'], keys('leather'))
  // Bride et tige de l'éperon
  s.limb([[8, 60], [44, 58]], 1.4, 'steel', { shade: 1 }).disc(28, 59, 3, 3, 'gold', { shade: 1 })
  for (let y = 0; y < 22; y += 5) s.px(24 + (y % 3), y + 2, tone('worn', 2)).px(33, y + 4, tone('worn', 0))
  return s
}
const spur = (): Canvas => new Sheet(15, 15).shape((x, y) => {
  const [dx, dy] = [x - 7, y - 7], r = Math.hypot(dx, dy), a = Math.atan2(dy, dx)
  return r < 3.4 + 3.4 * Math.max(0, Math.cos(a * 6))
}, 'gold', { shade: 1 }).px(7, 7, INK)

/** Sa main au-dessus de l'étui ; `tense` : les doigts s'écartent. */
function hand(tense: boolean): Canvas {
  const s = new Sheet(SHOT_W, SHOT_H)
  paint(s, (x, y) => dusk(x, y + 10, 128))
  // Manteau, puis le poncho rayé et ses franges
  s.spans([[0, 34, 127], [111, 26, 127]], 'dark', { shade: 0 })
  const stripes: Material[] = ['rust', 'rust', 'slate', 'slate', 'rust']
  s.spans([[0, 24, 127], [26, 20, 127]], 'rust', { shade: 0, tint: (_x, y) => stripes[Math.floor(y / 6)] ?? 'rust' })
  for (let x = 21; x < 128; x += 5) s.stamp(x, 27, ['kmk', 'kmk', 'kmk', '.k.'], keys('cream'))
  for (const x of [48, 74, 102]) for (let y = 0; y < 26; y++) s.px(x + (y >> 4), y, tone('rust', 2))
  // Ceinturon, étui et crosse
  s.spans([[40, 32, 127], [50, 31, 127]], 'leather', { shade: 0 })
  for (let x = 88; x < 126; x += 7) s.spans([[39, x, x + 3], [49, x, x + 3]], 'gold', { shade: 1 })
  s.spans([[62, 52, 84], [90, 56, 82], [111, 60, 78]], 'leather', { shade: 5 })
  for (let y = 66; y < 110; y += 4) s.px(56 + ((y - 62) >> 4), y, tone('leather', 0))
  s.limb([[70, 66], [62, 54], [52, 52]], 5.4, 'wood', { shade: 3 }).disc(58, 54, 1.6, 1.6, 'gold', { shade: 0 })
  s.spans([[62, 62, 84], [68, 64, 82]], 'steel', { shade: 4 })
  // Le bras vient de la gauche, la main plane au-dessus de la crosse
  s.limb([[-6, 2], [18, 34]], 13, 'white', { shade: 5 })
  s.limb([[17, 30], [25, 40]], 11, 'cream', { shade: 4 })
  s.disc(34, 47, 12.5, 11, 'tawny', { shade: 4 })
  const fingers = tense
    ? [[[42, 40], [58, 34], [68, 38]], [[44, 46], [62, 42], [72, 48]], [[42, 52], [58, 52], [67, 59]], [[37, 56], [49, 62], [56, 69]]]
    : [[[42, 40], [56, 38], [63, 45]], [[44, 46], [59, 46], [65, 54]], [[42, 52], [55, 55], [60, 63]], [[37, 56], [46, 64], [50, 72]]]
  for (const f of fingers) { s.limb(f as [number, number][], 3.8, 'tawny', { shade: 2 }); const [x, y] = f[2]!; s.px(x! - 1, y! - 1, tone('pale', 0)).px(x!, y! - 1, tone('pale', 0)).px(x!, y!, tone('pale', 1)) }
  s.limb([[30, 55], [30, 66], [tense ? 36 : 40, 74]], 4, 'tawny', { shade: 2 })
  for (const [x, y] of [[40, 42], [42, 48], [39, 53]] as const) s.stamp(x, y, ['d.', '.d'], keys('tawny'))
  return s
}

/** Balle vue de profil, pour le ralenti final. */
const bullet = (): Canvas => {
  const s = new Sheet(46, 18).spans([[1, 1, 26], [9, 1, 44], [16, 1, 26]], 'gold', { shade: 3 })
  s.shape((x, y) => x >= 1 && x <= 12 && y >= 1 && y <= 16, 'bronze', { shade: 1 })
  for (let x = 15; x < 34; x++) s.px(x, 5 + (x > 28 ? 1 : 0), '#fffbe0')
  return s
}

/** Impact dans la vitre : un trou, et des fêlures en étoile. */
const hole = (): Canvas => paint(new Canvas(41, 41), (x, y) => {
  const [dx, dy] = [x - 20, y - 20], r = Math.hypot(dx, dy)
  if (r < 4) return '#120a10'
  if (r < 5.5) return '#ffffff'
  const a = (Math.atan2(dy, dx) / Math.PI) * 4.5 + 4.5, ray = Math.floor(a), length = 9 + hash(ray, 3, 1) * 12
  const wobble = Math.abs(a - ray - 0.5 + Math.sin(r / 2 + ray) * 0.06) * r
  if (r < length && wobble < 1.1) return '#ffffff'
  return Math.abs(r - 9 - hash(ray, 7, 2) * 2) < 0.6 && ray % 2 ? '#dfe8f0' : null
})

export const CINEMA_ART: Record<string, () => Canvas> = {
  'cinema.sun.canyon': sun, 'cinema.dirt.canyon': dirt, 'cinema.sun.plains': prairie, 'cinema.dirt.plains': meadow, 'cinema.sun.rockies': whiteout, 'cinema.dirt.rockies': snow,
  'cinema.bullet': bullet, 'cinema.hole': hole,
  'legend.canyon.boot': boot, 'legend.canyon.spur': spur,
  'legend.canyon.hand': () => hand(false), 'legend.canyon.handTense': () => hand(true),
}
