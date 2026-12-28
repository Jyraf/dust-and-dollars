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

/** Lac salé : des montagnes mauves au ras de l'horizon, et leur reflet dans une eau immobile. */
const SHORE = 60
const saltLake: Skyline = (x, y, _w, horizon) => {
  const shore = horizon - SHORE, wet = y >= shore, up = wet ? (y - shore) * 1.7 : shore - y
  if (y === shore) return hex('#fff6ec')
  for (const [low, wave, length, light, dark, s] of [[12, 26, 27, '#a889b0', '#8a6c9c', 7], [24, 50, 46, '#c4aac4', '#ab8fb4', 3]] as const) {
    const u = x + (wet ? Math.round(Math.sin(y * 1.9) * 1.4) : 0), top = low * 0.4 + wave * smooth(u / length, s) + 5 * smooth(u / 7, s + 1)
    if (up <= top) { const c = lerp(hex(light), hex(dark), smooth(u / 6 + up / 9, s + 2) > 0.52 ? 1 : 0); return wet ? lerp(c, hex('#d8e4e8'), y % 3 === 0 ? 0.55 : 0.3) : c }
  }
  if (!wet) return null
  // L'eau : le ciel en plus pâle, quelques rides, puis le bord blanc de sel
  if (y > horizon - 3 - Math.round(smooth(x / 9, 5) * 3)) return hex(hash(x >> 1, y, 4) > 0.8 ? '#ffffff' : '#f2e2dc')
  return hex(hash(x >> 3, y, 6) > 0.86 ? '#ffffff' : y % 4 === 0 ? '#c4e0e2' : '#d6e8e4')
}

/** Sierra : dômes de granit nu, sapins, et des séquoias géants. Leur cime reste dans le dessin : une fenêtre haute montre le ciel au-dessus. */
const DOMES = [[34, 96, 62, 0], [150, 122, 58, 1], [236, 84, 70, 0], [330, 104, 60, 0], [462, 118, 72, 0]] as const
/** Milieu, demi-largeur du tronc, hauteur de la cime. */
const TRUNKS = [[88, 11, 5], [172, 8, 15], [226, 6, 24], [300, 7, 19], [404, 9, 11], [476, 12, 4]] as const
const sierra: Skyline = (x, y, _w, horizon) => {
  for (const [cx, half, top] of TRUNKS) {
    // Le feuillage : des touffes de plus en plus larges, serrées à la cime, clairsemées plus bas
    for (let k = 0; k < 9; k++) {
      const grown = Math.min(1, 0.3 + k * 0.17), r = (half + 11) * grown * (0.8 + hash(k, cx) * 0.35), bx = cx + (k % 2 ? 1 : -1) * (k ? half * 0.4 + k * 1.5 : 0) * (0.7 + hash(k, cx) * 0.6), by = top + 6 + k * 6.4 + Math.max(0, k - 5) * 4
      if (y < top || Math.abs(y - by) > 9 || Math.abs(x - bx) > r * 1.3) continue
      const d = Math.hypot((x - bx) / r, (y - by) / (k ? 5.6 : 6.4)) + (hash(x >> 1, y >> 1, k) - 0.5) * 0.45
      if (d < 1) return hex(y < by - 1.5 && x < bx + r * 0.4 ? '#8aa04c' : hash(x >> 1, y, 3) > 0.5 ? '#567a3c' : '#3e5e34')
    }
    if (y < top + 6) continue
    const down = horizon - y, w = half * Math.min(1, 0.25 + (y - top) / 46) + Math.max(0, 16 - down) * 0.4, off = x - cx - Math.sin(y / 34 + cx) * 1.4
    if (Math.abs(off) <= w) {
      const bark = (Math.round(off) * 3 + Math.floor(smooth(y / 11, cx) * 5)) % 7, base = off < -w * 0.45 ? '#c8693c' : off < w * 0.35 ? '#a04a2c' : '#6e2e22'
      return mul(hex(base), Math.abs(bark) === 0 ? 0.76 : Math.abs(bark) === 3 ? 1.1 : 1)
    }
  }
  for (const [cell, base, tall, seed] of [[10, 0, 30, 4], [8, 16, 20, 9]] as const) for (const n of [0, 1, -1]) {
    const k = Math.floor(x / cell) + n, cx = k * cell + cell / 2 + (hash(k, seed) - 0.5) * 4, down = y - (horizon - base - tall * (0.5 + hash(k, seed + 1) * 0.6))
    if (down < 0) continue
    const tier = down % 5, dx = x - cx
    if (Math.abs(dx) <= Math.min(cell * 0.75, down * 0.22 + tier * 0.55)) return hex(tier < 1.4 && dx < 0 ? '#8fa858' : dx > 1 ? (base ? '#4c6c4c' : '#2f4c34') : base ? '#6a8a5a' : '#46683c')
  }
  let best: Rgb | null = null, rise = 0
  for (const [cx, h, half, cut] of DOMES) {
    const u = (x - cx) / half
    // Un dôme tranché net : la moitié manque depuis toujours
    if (Math.abs(u) > 1 || (cut && u > 0.42 + smooth(y / 9, 2) * 0.05)) continue
    const top = Math.round(horizon - h * Math.sqrt(1 - Math.abs(u) ** 2.4) - smooth(x / 6, cx) * 4)
    if (y < top || h < rise) continue
    rise = h
    const streak = smooth(x / 3.4 + smooth(y / 22, 5) * 2, cx + 3), shade = cut && u > 0.3 ? 0.72 : u > 0.45 ? 0.82 : u < -0.3 ? 1.06 : 0.96
    best = lerp(mul(hex(streak > 0.72 ? '#a89a9c' : streak < 0.24 ? '#ddd0c4' : '#c6b8b2'), y - top < 2 ? 1.12 : shade), hex('#b8cad8'), 0.18)
  }
  return best ?? (y > horizon - 44 - smooth(x / 24, 8) * 14 ? hex(smooth(x / 5 + y / 7, 3) > 0.5 ? '#8ca48c' : '#7a9482') : null)
}

/** Pacifique : l'océan jusqu'au bord du monde, un phare sur son cap, des voiles au loin. */
const PIER = 62
const pacific: Skyline = (x, y, _w, horizon) => {
  const sea = horizon - PIER
  // Le cap, à gauche, puis le phare rayé
  const cape = sea - 26 * Math.max(0, 1 - Math.max(0, x - 96) / 52) - 8 * smooth(x / 8, 3) + (x > 146 ? 60 : 0)
  if (Math.abs(x - 118) <= 5 && y > sea - 74 && y < cape + 4) {
    const v = y - (sea - 74), w = v < 9 ? 3 : 3.2 + v * 0.028
    if (Math.abs(x - 118) <= w) return hex(v < 4 ? '#8c2f2a' : v < 9 ? (Math.abs(x - 118) < 2 ? '#fff0a8' : '#5a4a54') : Math.floor((v - 9) / 9) % 2 ? (x > 119 ? '#a83a30' : '#d8503c') : x > 119 ? '#d4c6bc' : '#fff8ec')
  }
  if (y >= cape && x < 152 && y < sea + 14 + smooth(x / 5, 9) * 4) return mul(hex(y - cape < 3 ? '#a8b060' : smooth(x / 4 + y / 9, 6) > 0.55 ? '#a87a5c' : '#c89a70'), x % 11 === 0 ? 0.86 : 1)
  for (const [cx, k] of [[212, 1], [282, 0.7], [320, 0.5]] as const) {
    const v = sea + 7 * k - y, dx = x - cx
    if (v >= 0 && v < 2 && Math.abs(dx) < 7 * k) return hex('#5a3428')
    if (v >= 2 && v < 20 * k && ((dx < 0 && dx > -(20 * k - v) * 0.34) || (dx > 1 && dx < (18 * k - v) * 0.46))) return hex(dx < 0 ? '#fffaf0' : '#ecd8c4')
  }
  if (y < sea) return null
  // Vagues : de plus en plus grandes en approchant, un reflet de soleil, l'écume au bord
  const near = (y - sea) / PIER, foam = horizon - 7 - Math.round(smooth(x / 13, 4) * 5)
  if (y >= foam) return hex(y < foam + 3 ? '#ffffff' : hash(x >> 1, y, 5) > 0.75 ? '#fff4e0' : '#cfae84')
  const swell = smooth(x / (5 + near * 22), Math.floor(y / (2 + near * 4)) + 11), glint = Math.abs(x - 262) < 10 + near * 34 && hash(x >> 2, y, 7) > 0.52
  return hex(y === sea ? '#fbe6c0' : glint ? '#ffe8ac' : swell > 0.72 ? '#8fd0cc' : swell > 0.5 ? '#4a9cb0' : near < 0.3 ? '#2f7a9c' : '#3a8ca6')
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

export const SKYLINES = { canyon, plains, rockies, saltLake, sierra, pacific, hideout }
export type Land = keyof typeof SKYLINES

/** Bisons qui broutent, vus de loin ; la tête à gauche. */
export const BISON = ['.....hhhh......', '...hhhhhhhh....', '..hhhhhhhbbbbb.', '.hhhhhhhbbbbbbt', 'whhhhhhbbbbbbbt', '.ddhhhdbbbbbbdt', '.dd.dddddddddd.', '.d..dd.....dd..', '....dd.....dd..', '....d.......d..']
export const BISON_CALF = ['...hhh...', '.hhhbbbb.', 'hhhbbbbbt', '.ddbbbbd.', '..d...d..', '..d...d..']
