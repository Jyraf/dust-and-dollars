/** Lointains des gares de la Ligne du Pacifique (GDD §10.8) : falaises, prairie à bisons, montagnes enneigées. */
import { hash, type Rgb } from '../sprites/canvas'
import { hex, lerp, mul } from './engine'

const smooth = (x: number, s: number) => { const i = Math.floor(x), t = x - i; return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * t * t * (3 - 2 * t) }
/** Roche ou prairie au pixel (x, y), ou rien : on voit le ciel. `w` : largeur de la rue, `horizon` : ligne d'horizon. */
export type Skyline = (x: number, y: number, w: number, horizon: number) => Rgb | null

/** Couches de roche du Grand Canyon, de haut en bas : les mêmes sur toutes les falaises. */
const STRATA = ['#f0c8a0', '#dd9468', '#c9623e', '#e2a478', '#b84e34', '#d67c50', '#a63f2e', '#ca6a44', '#8f3428', '#b9563a'].map(hex)
/** Trois rangs de falaises en gradins, du plus loin au plus proche : [hauteur au centre, sur les bords, brume, graine]. */
const CLIFFS = [[102, 118, 0.55, 5], [80, 138, 0.2, 17], [18, 108, 0, 29]] as const
const canyon: Skyline = (x, y, w, horizon) => {
  for (let i = CLIFFS.length - 1; i >= 0; i--) {
    const [low, high, haze, s] = CLIFFS[i]!
    // Hautes sur les bords du cadre, ouvertes au milieu ; le bord avance et recule en gradins.
    const side = Math.min(1, Math.abs(x - w * 0.46) / (w * 0.5)), rough = smooth(x / 26, s) * 0.34 + smooth(x / 9, s + 2) * 0.1 - 0.2
    const height = Math.round(((low + (high - low) * Math.max(0, Math.min(1, side ** 1.1 + rough * (0.5 + side)))) / 11)) * 11
    const top = horizon - height - Math.round(smooth(x / 3, s + 4) * 1.4)
    if (y < top) continue
    const band = STRATA[Math.floor((y + smooth(x / 40, s) * 5 + i * 4) / 6) % STRATA.length]!
    // Ravines étroites, décalées d'une strate à l'autre : sans quoi la roche ressemble à un plaid.
    const shelf = Math.floor((y + i * 5) / 19), gully = smooth(x / 6 + shelf * 3.7, s + 1 + shelf), ledge = (y + i * 5) % 19
    const lit = y - top < 2 ? 1.2 : ledge < 2 ? 1.14 : gully > 0.74 ? 0.74 : ledge > 16 ? 0.84 : gully < 0.2 ? 1.08 : 1
    return lerp(mul(band, lit), hex('#c9b0c4'), haze)
  }
  return null
}

/** Collines douces, de la brume bleue à l'herbe dorée : [hauteur, ondulation, longueur, clair, sombre, graine]. */
const HILLS = [[116, 20, 74, '#9fc0b4', '#86aca6', 3], [100, 16, 56, '#a9bd72', '#86a05a', 11], [88, 8, 44, '#c9b852', '#9a9040', 19], [40, 20, 30, '#e2c45a', '#b08c38', 27]] as const
export const hillTop = (i: number, x: number, horizon: number): number => { const [h, wave, length, , , s] = HILLS[i]!; return Math.round(horizon - h - wave * smooth(x / length, s)) }
const plains: Skyline = (x, y, _w, horizon) => {
  for (let i = HILLS.length - 1; i >= 0; i--) {
    const [, , , light, dark, s] = HILLS[i]!
    // Brins d'herbe : le bord des collines proches est hérissé
    const top = hillTop(i, x, horizon) - (i > 1 ? Math.floor(hash(x, s) * (i + 1)) : 0)
    if (y < top) continue
    // Le vent couche l'herbe par vagues
    const wind = smooth(x / 9 + y / 3.4, s + 2) * 0.6 + smooth((x - y * 2) / 21, s + 5) * 0.4, blade = i > 1 ? hash(x, y >> 1, s) : 0.5
    return mul(lerp(hex(light), hex(dark), wind > 0.6 ? 1 : wind > 0.42 ? 0.5 : 0), y - top < 2 ? 1.12 : blade > 0.86 ? 1.14 : blade < 0.12 ? 0.86 : 1)
  }
  return null
}

/** Sommets : [milieu, hauteur, pente], puis la brume du rang. */
const PEAKS: readonly { haze: number; seed: number; tops: readonly (readonly [number, number, number])[] }[] = [
  { haze: 0.5, seed: 5, tops: [[40, 118, 0.9], [128, 132, 1.2], [206, 104, 0.9], [286, 138, 1.15], [372, 112, 1], [452, 130, 1.1], [520, 108, 0.9]] },
  { haze: 0.12, seed: 9, tops: [[-6, 116, 1.05], [84, 88, 1], [170, 106, 1.3], [246, 84, 1.05], [330, 96, 1.2], [420, 100, 1.1], [506, 118, 1.2]] },
]
const rockies: Skyline = (x, y, _w, horizon) => {
  // Sapins au pied des montagnes, sur deux rangs, un peu de neige sur chaque branche
  for (const [cell, base, tall, seed] of [[9, 0, 26, 3], [7, 15, 22, 8]] as const) for (const n of [0, 1, -1]) {
    const k = Math.floor(x / cell) + n, cx = k * cell + cell / 2 + (hash(k, seed) - 0.5) * 4, top = horizon - base - tall * (0.55 + hash(k, seed + 1) * 0.55), down = y - top
    if (down < 0) continue
    const tier = down % 6, half = Math.min(cell * 0.8, down * 0.2 + tier * 0.5), dx = x - cx
    if (Math.abs(dx) > half) continue
    return hex(tier < 1.6 && dx < half * 0.4 ? '#eef5fa' : dx > half * 0.3 ? (base ? '#2c4a50' : '#1e3a3c') : base ? '#416a68' : '#2f5650')
  }
  for (let i = PEAKS.length - 1; i >= 0; i--) {
    const { haze, seed, tops } = PEAKS[i]!
    let height = 0, cx = 0
    for (const [mid, h, slope] of tops) { const v = h - Math.abs(x - mid) * slope; if (v > height) { height = v; cx = mid } }
    height += smooth(x / 5, seed) * 7 + smooth(x / 1.7, seed + 3) * 2
    const top = Math.round(horizon - height)
    if (y < top) continue
    // L'arête ondule en descendant ; à gauche le soleil, à droite l'ombre bleue. La neige s'arrête en langues.
    const shade = x > cx + (smooth(y / 7, seed + cx) - 0.5) * 20 + Math.sin((y - top) / 9) * 3, tongue = 44 + smooth(x / 4, seed + 7) * 30 + smooth(x / 13, seed + 8) * 16
    const snow = y - top < tongue && !(smooth(x / 3 + y / 5, seed + 2) > 0.8 && y - top > 8)
    const c = hex(snow ? (shade ? '#a9c0d8' : '#f6fafd') : shade ? '#4c5c74' : smooth(x / 4 - y / 6, seed + 6) > 0.6 ? '#76879c' : '#8d9cae')
    return lerp(c, hex('#b8d0e4'), haze)
  }
  return null
}

/** Le repaire des bandits : deux parois presque verticales, un passage étroit, un peu de lointain au fond. */
const RAVINE = ['#c4623c', '#a84a30', '#b8583a', '#8c3a2a', '#b05034', '#96402c', '#7c3026'].map(hex)
const hideout: Skyline = (x, y, w, horizon) => {
  for (const [i, near, haze] of [[1, 1, 0], [0, 0, 0.42]] as const) {
    const s = 41 + i * 12, wide = near ? 88 : 46, gap = Math.abs(x - w * 0.37) - wide - smooth(x / 7, s) * 10
    if (!near && y > horizon - 26 - Math.round(smooth(x / 14, s + 3) * 4) * 3) return lerp(hex('#c4785a'), hex('#a85e50'), smooth(x / 5, s + 4))
    if (gap < 0) continue
    // Un à-pic en marches, puis un plateau dentelé sous le ciel
    const height = Math.round((Math.min(near ? 126 : 104, (near ? 58 : 40) + gap * (near ? 3.4 : 2.2)) + smooth(x / 19, s + 1) * 14) / 5) * 5
    const top = horizon - height
    if (y < top) continue
    const crack = smooth(x / 5 + smooth(y / 14, s + 2) * 1.6, s + 5), band = RAVINE[Math.floor((y + smooth(x / 34, s) * 9) / 11) % RAVINE.length]!
    const k = y - top < 2 ? 1.25 : crack > 0.8 ? 0.62 : crack > 0.66 ? 0.8 : crack < 0.18 ? 1.12 : (y + i * 4) % 22 < 2 ? 1.1 : 1
    // Plus sombre en bas : le soleil n'y descend pas
    return lerp(mul(band, k * (1.04 - (0.3 * (y - top)) / 150)), hex('#e0946a'), haze)
  }
  return null
}

export const SKYLINES = { canyon, plains, rockies, hideout }
export type Land = keyof typeof SKYLINES

/** Bisons qui broutent, vus de loin ; la tête à gauche. */
export const BISON = ['.....hhhh......', '...hhhhhhhh....', '..hhhhhhhbbbbb.', '.hhhhhhhbbbbbbt', 'whhhhhhbbbbbbbt', '.ddhhhdbbbbbbdt', '.dd.dddddddddd.', '.d..dd.....dd..', '....dd.....dd..', '....d.......d..']
export const BISON_CALF = ['...hhh...', '.hhhbbbb.', 'hhhbbbbbt', '.ddbbbbd.', '..d...d..', '..d...d..']
