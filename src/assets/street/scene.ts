/** La rue : ciel, montagnes et sol, puis les bâtiments possédés, puis contours, arêtes et halos (GDD §14.2). */
import { Canvas, hash, toHex, type Rgb } from '../sprites/canvas'
import { FONT } from '../sprites/relief'
import { road } from './road'
import { building, fence, PLACES, SIZES } from './buildings'
import { HIDEOUT_LIGHTS, hideoutCanvas } from './hideout'
import { MINE_SIZE, mineCanvas, TUNNEL, tunnelCanvas } from './mountain'
import { BISON, BISON_CALF, hillTop as grassTop, SKYLINES, type Land } from './skyline'
import { GLOW, hex, lerp, lettering, mul, paint, SUN, trace, type Group, type Prim, type V } from './engine'

export const W = 520, H = 312, HORIZON = 152, F = 350, EYE = 3
export const project = (x: number, y: number, z: number): [number, number] => [Math.round(W / 2 + (x * F) / z), Math.round(HORIZON - ((y - EYE) * F) / z)]
/** Projette un point donné dans le repère d'un bâtiment. */
export function near(id: string, x: number, z: number, y = 0): [number, number] {
  const [ox, oz, yaw] = PLACES[id]!, [c, s] = [Math.cos(yaw), Math.sin(yaw)]
  return project(ox + x * c - z * s, y, oz + x * s + z * c)
}
/** Un point du repère d'un bâtiment, au sol de la rue : décalage et distance. */
export function onGround(id: string, x: number, z: number): readonly [x: number, z: number] {
  const [ox, oz, yaw] = PLACES[id]!, [c, s] = [Math.cos(yaw), Math.sin(yaw)]
  return [ox + x * c - z * s, oz + x * s + z * c]
}
const smooth = (x: number, s: number) => { const i = Math.floor(x), t = x - i; return hash(i, s) + (hash(i + 1, s) - hash(i, s)) * t * t * (3 - 2 * t) }
const blob = (x: number, y: number, s: number) => { const j = Math.floor(y), t = y - j, k = t * t * (3 - 2 * t); return smooth(x, s + j * 7) * (1 - k) + smooth(x, s + j * 7 + 7) * k }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** Ambiance d'une ville : chaque nouvelle ville change de lumière, de sable et de montagnes. */
export interface Mood { sky: readonly string[]; cloud: readonly [string, string, string, string]; sand: string; far: readonly [string, string]; hill: readonly [string, string]; light: Rgb; seed: number; /** Paysage d'une gare de la Ligne. */ land?: Land }
export const MOODS: readonly Mood[] = [
  { sky: ['#3f8cb4', '#519cbc', '#68adc4', '#84bfca', '#a6d0cc', '#cddcc4', '#ecdfb8'], cloud: ['#fffaf0', '#fdeed2', '#f2d6b4', '#d9b8a4'], sand: '#dfa65c', far: ['#dca884', '#bd8272'], hill: ['#d9824a', '#9c5236'], light: [1, 1, 1], seed: 4 },
  { sky: ['#b8452e', '#cf5a30', '#e37334', '#f08d3e', '#f8a950', '#fdc56c', '#ffdf94'], cloud: ['#ffe9b8', '#ffd08a', '#f8a868', '#c96a50'], sand: '#d98f4e', far: ['#c8704a', '#974a3e'], hill: ['#c8603a', '#863a30'], light: [1.06, 0.93, 0.82], seed: 13 },
  { sky: ['#6a5c9c', '#8a6cab', '#ac7fb2', '#cb94b2', '#e4abae', '#f4c4ae', '#fddcb8'], cloud: ['#fff0ec', '#ffd9d6', '#f2b8c0', '#b98ab0'], sand: '#d9a878', far: ['#b98aa0', '#8f6a90'], hill: ['#c27a6a', '#84505e'], light: [1.02, 0.95, 0.98], seed: 21 },
  { sky: ['#2f9aa8', '#46aab0', '#62bab8', '#84cac0', '#a8d8c8', '#cce4d0', '#eeeeda'], cloud: ['#ffffff', '#f4f6ea', '#dfe6d8', '#a9c2bc'], sand: '#e8d3a4', far: ['#e0a890', '#c07e74'], hill: ['#d86a4c', '#9a3f38'], light: [1.02, 1.02, 1.04], seed: 34 },
]
/** Décors gagnés avec les gares (GDD §10.8). La rue et la mine restent, le lointain change. */
export const SCENERIES: Record<string, Mood> = {
  canyon: { sky: ['#2f7fb8', '#4794c4', '#66abcd', '#8dc3d2', '#b8d8cf', '#e2dfbd', '#f8d9a0'], cloud: ['#fffaf0', '#fdeed2', '#f6d2ae', '#dba890'], sand: '#d08a58', far: ['#d9a49a', '#b07f8c'], hill: ['#cf6238', '#8c3226'], light: [1.03, 0.98, 0.95], seed: 4, land: 'canyon' },
  plains: { sky: ['#2f86c8', '#4a9cd4', '#6cb2dc', '#92c6e0', '#b8dae2', '#dce8d6', '#f6ecc0'], cloud: ['#ffffff', '#f8f6ec', '#e6e8e0', '#b4c6cc'], sand: '#d8b264', far: ['#a9bd72', '#86a05a'], hill: ['#b99a58', '#7a6638'], light: [1.02, 1.02, 0.95], seed: 47, land: 'plains' },
  rockies: { sky: ['#5f86ae', '#7698bc', '#90adca', '#abc2d8', '#c4d6e4', '#dbe6ee', '#eef3f6'], cloud: ['#ffffff', '#f2f6fa', '#dde6ee', '#a8bacb'], sand: '#e4ebf2', far: ['#b8c8d8', '#8fa4ba'], hill: ['#8e9cae', '#54627a'], light: [0.95, 0.99, 1.06], seed: 61, land: 'rockies' },
  saltLake: { sky: ['#5c9cc4', '#7cb0cc', '#9cc2d2', '#bcd2d4', '#dadcd2', '#f0dccc', '#fbd8c4'], cloud: ['#ffffff', '#fff4ec', '#f8dcd0', '#c8b0c0'], sand: '#f0e2da', far: ['#c4aac4', '#ab8fb4'], hill: ['#b48a94', '#7c5c74'], light: [1.02, 0.99, 1.01], seed: 83, land: 'saltLake' },
  sierra: { sky: ['#4a8cc0', '#649ecb', '#82b2d4', '#a2c6da', '#c2d8da', '#e0e4cc', '#f8e6b4'], cloud: ['#fffdf4', '#fbf0da', '#ecdcc0', '#b8b8b4'], sand: '#b98a5a', far: ['#c6b8b2', '#a89a9c'], hill: ['#b8aca4', '#776c74'], light: [1.03, 1, 0.93], seed: 95, land: 'sierra' },
  pacific: { sky: ['#4c78b4', '#6c8cc0', '#949cc8', '#bca8c4', '#e0b4b4', '#f8c4a0', '#ffd890'], cloud: ['#fff6e4', '#ffe0c4', '#f8bca4', '#b888a8'], sand: '#e4c48c', far: ['#c89a70', '#a87a5c'], hill: ['#c08c64', '#84584a'], light: [1.05, 0.98, 0.92], seed: 108, land: 'pacific' },
  hideout: { sky: ['#5c3a5e', '#844660', '#b0565a', '#d56e4e', '#ec8c4c', '#f8ac58', '#ffcc7c'], cloud: ['#ffe0b0', '#fbbc88', '#e88a68', '#a85a5e'], sand: '#b87548', far: ['#c4785a', '#a85e50'], hill: ['#a84a30', '#7c3026'], light: [1.05, 0.94, 0.86], seed: 77, land: 'hideout' },
}
/** Le repaire des bandits, où se passe le siège en coop (GDD §9.12). */
export const HIDEOUT: StreetSpec = { tiers: {}, mood: 0, scenery: 'hideout' }
/** La grande plaine, où l'on poursuit le train blindé. */
export const PRAIRIE: StreetSpec = { tiers: {}, mood: 0, scenery: 'plains', bare: true }
export const moodOf = ({ mood: n, scenery }: Pick<StreetSpec, 'mood' | 'scenery'>): Mood => SCENERIES[scenery ?? ''] ?? MOODS[n % MOODS.length]!
let mood = MOODS[0]!
let land: Land | undefined
let bare = false
let SKY = mood.sky.map(hex)

/** Mesa : strates horizontales, face gauche au soleil, ravines. */
function mesa(x: number, y: number, top: number, light: string, dark: string, seed: number): Rgb {
  const strata = smooth(y / 5 + smooth(x / 30, seed) * 2, seed + 3), gully = smooth(x / 7 + smooth(y / 9, seed) * 0.5, seed + 1) * 0.7 + smooth(x / 2.5, seed + 8) * 0.3
  const c = lerp(hex(light), hex(dark), gully > 0.62 ? 1 : gully > 0.42 ? 0.45 : 0)
  return mul(c, y - top < 2 ? 1.18 : strata > 0.66 ? 0.88 : strata < 0.3 ? 1.07 : 1)
}
/** La montagne de la mine et du tunnel : flancs raides, puis un sommet bien au-dessus du viaduc. */
const hillTop = (cx: number) => { if (land === 'hideout' || bare) return 999; const k = 1 - Math.abs(cx - 104) / 98; return k <= 0 ? 999 : HORIZON - Math.round((Math.min(1, k * 3) * 112 + Math.max(0, k - 0.42) * 40 + smooth(cx / 8 + 40, 9) * 12) / 3) * 3 }
/** Couleur du lointain, et ce que c'est : la nuit, les étoiles ne brillent que dans le ciel. */
type Far = 'sky' | 'cloud' | 'rock'
function background(x: number, y: number): [Rgb, Far] {
  let kind: Far = 'sky'
  const cx = x - W / 2
  let c = SKY[Math.min(6, Math.floor((y / HORIZON) * 6.6 + (BAYER[(x & 3) + 4 * (y & 3)]! / 16 - 0.5) * 0.5 + 0.2))] ?? SKY[0]!
  const cloud = blob(x / 46 + mood.seed - 1, y / 15, 11) * 0.62 + blob(x / 16 + mood.seed, y / 8, 23) * 0.38 - Math.abs(y - 62) / 210
  const under = blob(x / 46 + mood.seed - 1, (y + 4) / 15, 11) * 0.62 + blob(x / 16 + mood.seed, (y + 4) / 8, 23) * 0.38 - Math.abs(y - 58) / 210
  if (cloud > 0.49) kind = 'cloud'
  if (cloud > 0.49) c = hex(mood.cloud[under < 0.49 ? 3 : cloud > 0.6 ? 0 : cloud > 0.54 ? 1 : 2])
  const far = HORIZON - 14 - Math.round(smooth(x / 30, mood.seed) * 5) * 6
  const wall = land ? SKYLINES[land](x, y, W, HORIZON) : null
  if (wall || y >= far || y >= hillTop(cx)) kind = 'rock'
  if (wall) c = wall
  else if (y >= far) c = mesa(x, y, far, mood.far[0], mood.far[1], mood.seed)
  const hill = hillTop(cx)
  if (y >= hill) c = land === 'rockies' && y - hill < 8 + smooth(x / 3, 12) * 22 ? hex(smooth(x / 7 + y / 9, 15) > 0.6 ? '#b4c8dc' : '#f4f8fc') : mesa(x, y, hill, mood.hill[0], mood.hill[1], 7)
  return [c, kind]
}

// --- Nuit : les mêmes pixels, passés au bleu ; ce qui est éclairé reste chaud
const NIGHT = ['#0d1130', '#12183c', '#19214a', '#232c59', '#303a68', '#414876', '#565882'].map(hex)
const MOON = { x: 196, y: 26, r: 11 } as const
const moonlit = (c: Rgb): Rgb => { const grey = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2; return [c[0] * 0.24 + grey * 0.08 + 4, c[1] * 0.28 + grey * 0.1 + 8, c[2] * 0.36 + grey * 0.2 + 24] }
function nightFar(x: number, y: number, day: Rgb, kind: Far): Rgb {
  if (kind === 'rock') return moonlit(day)
  const c = NIGHT[Math.max(0, Math.min(6, Math.floor((y / HORIZON) * 6.6 + (BAYER[(x & 3) + 4 * (y & 3)]! / 16 - 0.5) * 0.5 + 0.2)))]!
  const d = Math.hypot(x - MOON.x, y - MOON.y)
  if (d <= MOON.r) return hex([[-3, -3, 2.6], [4, 1, 2], [-2, 5, 1.6]].some(([a, b, r]) => Math.hypot(x - MOON.x - a!, y - MOON.y - b!) < r!) ? '#d8d2b4' : x - MOON.x + y - MOON.y > 9 ? '#e2dcc0' : '#fbf6dc')
  if (kind === 'cloud') return lerp(c, hex('#5a6494'), d < 40 ? 0.6 : 0.34)
  if (d < 20) return lerp(c, hex('#8a90b8'), d < 15 ? 0.32 : 0.16)
  const star = (a: number, b: number) => hash(a, b, mood.seed + 70), s = star(x, y)
  if (s > 0.9955) return hex(s > 0.9985 ? '#fffbe6' : '#a9b2dc')
  return [star(x - 1, y), star(x + 1, y), star(x, y - 1), star(x, y + 1)].some((v) => v > 0.9994) ? hex('#8f9ad0') : c
}

/** Palier visuel des Routes ; 0 : la piste de terre. */
let paved = 0
function ground(q: V, foot: number): Rgb {
  const way = paved ? road(q, foot, paved, land === 'rockies') : null
  if (way) return way
  const k = blob(q[0] / 1.6, q[2] / 2.4, 31)
  let base = hex(mood.sand)
  // La prairie déborde sur la rue : touffes d'herbe hors des ornières
  if (land === 'plains') {
    const lawn = Math.abs(q[0]) / 6 + blob(q[0] / 1.1, q[2] / 1.8, 53) * 0.75
    if (lawn > 0.82) base = hex(hash(Math.floor(q[0] * 9), Math.floor(q[2] * 3), 5) > 0.7 ? '#cdbb58' : lawn > 1 ? '#96a04a' : '#b0ac54')
  }
  if (land === 'rockies' && k > 0.58) base = hex('#cddbe8')
  if (land === 'saltLake' && q[2] < 34) {
    // Croûte de sel : des plaques fendues, l'écart entre les deux centres les plus proches
    const [px, pz] = [q[0] / 1.5, q[2] / 1.9]
    let [first, second] = [9, 9]
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const [i, j] = [Math.floor(px) + a, Math.floor(pz) + b], d = Math.hypot(i + hash(i, j, 61) - px, j + hash(i, j, 62) - pz)
      if (d < first) [first, second] = [d, first]; else if (d < second) second = d
    }
    if (second - first < 0.035 + foot * 0.4) base = hex('#c8a8ac')
    else if (second - first < 0.13) base = hex('#ffffff')
  }
  if (land === 'sierra' && Math.abs(q[0]) / 7 + blob(q[0] / 1.2, q[2] / 1.6, 57) * 0.8 > 0.86) base = hex(hash(Math.floor(q[0] * 8), Math.floor(q[2] * 3), 6) > 0.68 ? '#c08a48' : '#8f9450')
  if (land === 'pacific' && k > 0.6) base = hex('#efd6a4')
  if (!paved && [-1.5, 1.5].some((r) => Math.abs(q[0] - r - Math.sin(q[2] / 5) * 0.25) < 0.2 + smooth(q[2] * 2, 6) * 0.08)) return mul(base, 0.84)
  const size = 2 ** Math.ceil(Math.log2(foot * 1.8)), deep = 2 ** Math.ceil(Math.log2(foot * q[2] * 0.5))
  const g = q[2] > 40 ? 0.5 : hash(Math.floor(q[0] / size), Math.floor(q[2] / deep), 3)
  return mul(base, g > 0.96 ? 1.14 : g < 0.05 ? 0.82 : k > 0.64 ? 1.06 : k < 0.33 ? 0.93 : 1)
}

/** Le sol trop loin pour la rue (les 12 lignes sous l'horizon) : il relie le pied du paysage à la rue, piste comprise. */
const FAR_GROUND: Partial<Record<Land, readonly string[]>> = {
  plains: ['#d2b450', '#c4b450', '#b4b04e', '#a4a84a', '#9aa448'],
  rockies: ['#c4d4e0', '#d2e0ea', '#dfeaf1', '#d8e6ee', '#dcebf2'],
  saltLake: ['#f2e2dc', '#fff4ee', '#f8eae2', '#f0e0d8', '#f4e6de'],
  sierra: ['#6e8450', '#7c8c50', '#8c9450', '#9c9450', '#a88c54'],
  pacific: ['#cfae84', '#d8b888', '#e2c490', '#e8cc98', '#e4c48c'],
}
function farGround(x: number, y: number): Rgb {
  const down = (y - HORIZON) / 12, sand = mul(hex(mood.sand), 0.95), tints = land && FAR_GROUND[land]
  const grain = hash(x >> 1, y, 5), speck = grain > 0.88 ? 1.09 : grain < 0.12 ? 0.9 : 1
  // Sable : du ton du lointain à celui de la rue, au soleil, en tramage
  if (!tints) return mul(hex(mood.sand), (down + 0.15 > (BAYER[(x & 3) + 4 * (y & 3)]! + 0.5) / 16 ? 1.07 : 0.97) * speck)
  if (Math.abs(x - W / 2) < 3 + down * 7 + smooth(y / 2, 4) * 3) return mul(sand, speck)
  const band = Math.floor(down * 4 + smooth(x / 11, 8) * 1.4 + (BAYER[(x & 3) + 4 * (y & 3)]! / 16 - 0.5))
  return mul(hex(tints[Math.max(0, Math.min(4, band))]!), speck)
}

/** Cadre d'une vignette de paysage dans la rue, à gauche de la montagne de la mine. */
export const VIEW = { x: 24, y: 44, w: 220, h: 120 } as const
/** Le paysage d'une gare, seul : le lointain et le sol à son pied. */
export function landscape(scenery: string): Uint8ClampedArray<ArrayBuffer> {
  const before = { mood, land, SKY, bare }
  bare = false
  mood = moodOf({ mood: 0, scenery })
  land = mood.land
  SKY = mood.sky.map(hex)
  const out = new Uint8ClampedArray(VIEW.w * VIEW.h * 4)
  for (let v = 0; v < VIEW.h; v++) for (let u = 0; u < VIEW.w; u++) {
    const [x, y] = [VIEW.x + u, VIEW.y + v]
    out.set([...(y < HORIZON ? background(x, y)[0] : farGround(x, y)), 255], (v * VIEW.w + u) * 4)
  }
  ;({ mood, land, SKY, bare } = before)
  return out
}

/** Ce qu'il faut pour dessiner la rue : le palier visuel de chaque bâtiment (0 = absent) et l'ambiance. */
export interface StreetSpec { tiers: Record<string, number>; mood: number; scenery?: string; /** Le paysage nu, sans la clôture de la rue. */ bare?: boolean }
/** Le ciel et les lointains d'un côté, le reste de l'autre : le train passe entre les deux. */
export interface StreetPixels { back: Uint8ClampedArray<ArrayBuffer>; front: Uint8ClampedArray<ArrayBuffer>; nightBack: Uint8ClampedArray<ArrayBuffer>; nightFront: Uint8ClampedArray<ArrayBuffer> }
/** Ligne du tablier du viaduc et fin de la voie (entrée du tunnel). */
export const RAILS = { y: 60, end: W / 2 + 68 } as const
/** Coin haut gauche de la mine. */
const MINE = { x: W / 2 + 62, y: 38 } as const

/** Cadre à l'écran d'un bâtiment : [x, y, largeur, hauteur]. */
export function siteBox(id: string): readonly [number, number, number, number] {
  if (id === 'goldMine') return [MINE.x, MINE.y, MINE_SIZE.width - 6, MINE_SIZE.height]
  if (id === 'railroad') return [W / 2 - 34, RAILS.y - 26, 88, 30]
  // Le chantier des Routes : une barrière en travers de la rue
  if (id === 'roads') return [W / 2 - 46, 172, 92, 30]
  const [half, height] = SIZES[id]!
  const corners = [near(id, -half, -0.8), near(id, half, -0.8), near(id, -half, -0.8, height), near(id, half, -0.8, height)]
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])]
  const x0 = Math.max(-10, Math.min(...xs)), x1 = Math.min(W + 10, Math.max(...xs)), y0 = Math.max(6, Math.min(...ys))
  return [x0, y0, x1 - x0, Math.max(...ys) - y0]
}

interface Sign { g: Group; p: Prim; text: string }
/**
 * Lettres d'une enseigne, en pixels entiers : jamais déformées par la perspective. Sur une façade vue de biais,
 * chaque lettre est entière, et c'est le mot qui monte ou descend d'une lettre à l'autre.
 */
function letter({ g, p, text }: Sign, put: (i: number, c: Rgb) => void) {
  const [x0, y0, z0] = p.lo, [x1, y1, z1] = p.hi, hanging = z1 - z0 > x1 - x0
  const at = (x: number, y: number, z: number) => project(g.ox + x * g.c - z * g.s, y, g.oz + x * g.s + z * g.c)
  const ends = hanging ? [[x0, z0], [x0, z1]] as const : [[x0, z0], [x1, z0]] as const
  const [a, b] = ends.map(([x, z]) => { const top = at(x, y1, z), foot = at(x, y0, z); return { x: top[0], y: (top[1] + foot[1]) / 2, h: foot[1] - top[1] } }).sort((l, r) => l.x - r.x) as [End, End]
  const rows = lettering(text), cols = rows[0]!.length
  const wide = cols * 2 <= b.x - a.x - 5 ? 2 : 1, tall = Math.max(1, Math.min(wide * 2, Math.floor((Math.min(a.h, b.h) - 4) / 5)))
  const left = Math.round((a.x + b.x - cols * wide) / 2)
  let from = 0
  for (const ch of text) {
    const width = lettering(ch)[0]!.length, x = left + from * wide, k = (x + (width * wide) / 2 - a.x) / (b.x - a.x)
    const top = Math.round(a.y + (b.y - a.y) * k - (5 * tall) / 2)
    lettering(ch).forEach((row, j) => [...row].forEach((dot, n) => {
      if (dot === '#') for (let v = 0; v < tall; v++) for (let h = 0; h < wide; h++) { const [px, py] = [x + n * wide + h, top + j * tall + v]; if (px >= 0 && px < W && py >= 0 && py < H) put(py * W + px, p.c2) }
    }))
    from += width + 1
  }
}
interface End { x: number; y: number; h: number }

export function drawStreet(spec: StreetSpec): StreetPixels {
  mood = moodOf(spec)
  paved = spec.tiers.roads ?? 0
  land = mood.land
  bare = spec.bare ?? false
  SKY = mood.sky.map(hex)
  const owned = Object.keys(spec.tiers).filter((id) => spec.tiers[id]! > 0), has = new Set(owned)
  const groups = [...(land === 'hideout' || spec.bare ? [] : [fence()]), ...owned.map((id) => building(id, spec.tiers[id]!)).filter((g) => g !== null)]
  // Les enseignes sont tracées vides, puis leurs lettres sont posées par-dessus
  const signs = groups.flatMap((g) => g.prims.filter((p) => p.mat === 'sign').map((p): Sign => { const { text } = p; p.text = ''; return { g, p, text } }))
  const N = W * H, out = new Canvas(W, H), depth = new Float32Array(N), ids = new Int32Array(N), glow = new Uint8Array(N), sky = new Uint8Array(N), color: Rgb[] = new Array(N), kinds: (Far | undefined)[] = new Array(N)
  const o: V = [0, EYE, 0]
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d: V = [(x + 0.5 - W / 2) / F, (HORIZON - y - 0.5) / F, 1]
    const hit = trace(groups, o, d, false), tg = d[1] < 0 ? EYE / -d[1] : 1e9
    if ((!hit || hit.t > tg) && tg > 90) { if (y < HORIZON) [color[i], kinds[i]] = background(x, y); else color[i] = farGround(x, y); depth[i] = 1e6; sky[i] = 1; continue }
    const solid = hit && hit.t < tg ? hit : null, t = solid ? solid.t : tg, q: V = [d[0] * t, EYE + d[1] * t, t]
    let n: V = [0, 1, 0], c: Rgb
    if (solid) { const { g, n: m } = solid; n = [m[0] * g.c - m[2] * g.s, m[1], m[0] * g.s + m[2] * g.c]; c = paint(solid.p, solid.q, m, t / F) } else c = ground(q, t / F)
    // Neige sur tout ce qui regarde le ciel : toits, auvents, tonneaux ; les trottoirs sont à moitié balayés
    if (land === 'rockies' && solid && n[1] > 0.35 && !GLOW.has(solid.p.mat)) {
      const swept = q[1] < 0.3 && blob(q[0] / 0.9, q[2] / 0.9, 77) > 0.42
      if (!swept) c = hex(blob(q[0] / 0.7, q[2] / 0.7, 71) > 0.62 ? '#d3e0ec' : '#f4f8fc')
    }
    depth[i] = t; ids[i] = solid ? solid.p.id : 0
    if (!solid || !GLOW.has(solid.p.mat)) c = [c[0] * mood.light[0], c[1] * mood.light[1], c[2] * mood.light[2]]
    if (solid && GLOW.has(solid.p.mat)) { glow[i] = 1; color[i] = c; continue }
    const facing = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2], from: V = [q[0] + n[0] * 0.03, q[1] + n[1] * 0.03, q[2] + n[2] * 0.03]
    const shadow = solid?.p.mat !== 'sign' && (facing <= 0.02 || trace(groups, from, SUN, true) !== null)
    if (shadow) {
      // Sous les auvents et dans les coins, l'ombre est plus dense
      const closed = trace(groups, from, [n[0] * 0.5, 0.75, n[2] * 0.5], true, 1.6) !== null, k = closed ? 0.52 : 0.66
      c = [c[0] * k, c[1] * k * 0.93, c[2] * k * 1.06]
    } else { const k = n[1] > 0.8 ? 1.04 : facing > 0.5 ? 1.1 : facing > 0.25 ? 1 : 0.9; c = [c[0] * k, c[1] * k * 0.98, c[2] * k * 0.92] }
    color[i] = c
  }
  for (const sign of signs) letter(sign, (i, c) => { if (ids[i] === sign.p.id) color[i] = c })
  // De nuit, chaque vitrine éclaire loin autour d'elle
  const lamp = new Float32Array(N), far2 = 17
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (glow[y * W + x]) {
    const reach = Math.max(5, Math.round(far2 * Math.min(1, 12 / depth[y * W + x]!)))
    for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H) { const j = (y + b) * W + x + a; lamp[j] = Math.max(lamp[j]!, 1 - Math.hypot(a, b) / (reach + 0.5)) }
  }
  const lit = new Float32Array(N), rim = new Uint8Array(N), R = 6
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (glow[y * W + x]) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
    const j = (y + b) * W + x + a
    if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H) lit[j] = Math.max(lit[j]!, 1 - Math.hypot(a, b) / (R + 0.5))
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, at = (a: number, b: number) => (a < 0 || b < 0 || a >= W || b >= H ? i : b * W + a)
    let c = color[i]!
    if (lit[i] && !glow[i] && !sky[i]) { const k = Math.ceil(lit[i]! * 4) / 4; { const f = Math.min(1, 14 / depth[i]!); c = [c[0] + k * 46 * f, c[1] + k * 22 * f, c[2] + k * 2] } }
    // Trait sombre derrière chaque volume, arête claire en haut et à gauche, sombre en bas et à droite
    const z = depth[i]!, over = (j: number, k: number) => ids[j] !== ids[i] && ids[j] !== 0 && z - depth[j]! > k
    const outline = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)]
    if (outline.some((j) => over(j, 0.7 + z * 0.03))) { if (sky[i]) rim[i] = 1; c = sky[i] ? hex('#3a1c18') : mul(c, 0.4) }
    else if (ids[i] && !glow[i] && z < 40) {
      const front = (j: number) => ids[j] !== ids[i] && depth[j]! - z > 0.04
      if (front(at(x, y - 1)) || front(at(x - 1, y))) c = mul(c, z > 24 ? 1.08 : 1.2)
      else if (front(at(x, y + 1)) || front(at(x + 1, y))) c = mul(c, 0.72)
      else if (over(at(x, y - 1), 0.04)) c = mul(c, 0.78)
    }
    out.px(x, y, toHex([0, 1, 2].map((k) => Math.max(0, Math.min(255, Math.round(c[k as 0]! / 8) * 8))) as unknown as Rgb))
  }
  // Au loin, dans la montagne : le train sur son viaduc, le tunnel, puis la mine devant
  const far = (x: number, y: number, rows: string[], pal: Record<string, string>) => rows.forEach((r, j) => [...r].forEach((ch, i) => dab(x + i, y + j, pal[ch])))
  const dab = (a: number, b: number, c: string | undefined) => { if (c && a >= 0 && a < W && b >= 0 && sky[b * W + a] && !rim[b * W + a] && depth[b * W + a]! >= 1e6) { out.px(a, b, c); kinds[b * W + a] = 'rock'; if (c === '#ffc23a' || c === '#fffbe0') glow[b * W + a] = 1 } }
  const inlay = (x: number, y: number, art: Canvas) => art.cells.forEach((c, n) => dab(x + (n % art.width), y + Math.floor(n / art.width), c))
  if (land === 'plains') {
    const pal = { h: '#4a2e22', b: '#7a5236', d: '#33201a', t: '#4a2e22', w: '#f0e2c0' }
    for (const [i, x, small] of [[1, 118, 1], [1, 160, 1], [1, 171, 1], [1, 236, 1], [2, 128, 0], [2, 146, 1], [2, 178, 0], [2, 198, 0], [2, 215, 1], [2, 248, 0], [2, 266, 1], [2, 436, 0], [2, 418, 1]] as const) {
      const rows = small ? BISON_CALF : BISON
      far(x, grassTop(i, x + 6, HORIZON) - rows.length + 3, rows, pal)
    }
  }
  if (land === 'hideout') hideoutCanvas(W, H, HORIZON).cells.forEach((c, i) => {
    if (!c) return
    out.cells[i] = c
    if (sky[i]) kinds[i] = 'rock'
    if (HIDEOUT_LIGHTS.has(c)) {
      glow[i] = 1
      const x0 = i % W, y0 = Math.floor(i / W)
      for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) if (x0 + a >= 0 && x0 + a < W && y0 + b >= 0 && y0 + b < H) lamp[i + b * W + a] = Math.max(lamp[i + b * W + a]!, 1 - Math.hypot(a, b) / 14.5)
    }
  })
  if (has.has('railroad')) {
    const y0 = RAILS.y
    for (let x = 0; x < RAILS.end; x++) {
      far(x, y0, ['k', 'l', 'm', 'd', 'k'], { k: '#2a1614', l: '#e0b072', m: '#b87a48', d: '#8a5634' })
      const u = x % 16
      if (u < 3) for (let y = y0 + 5; y < HORIZON; y++) far(x, y, ['m'], { m: ['#c98f58', '#9a6440', '#5a3424'][u]! })
      else for (let k = 0; k < 6; k++) far(x, y0 + 5 + k * 17 + u, ['m'], { m: '#8a5634' }), far(x, y0 + 5 + k * 17 + 16, ['m'], { m: '#a46a40' })
    }
    // Lampions du viaduc, un par pile
    if (spec.tiers.railroad! >= 6) for (let x = 1; x < RAILS.end - 8; x += 16) far(x, y0 + 5, ['yyy', 'ywy', '.y.'], { y: '#ffc23a', w: '#fffbe0' })
    inlay(RAILS.end - TUNNEL.mouth, y0 - TUNNEL.rails, tunnelCanvas(mood.hill))
    // La voie passe devant l'éperon rocheux, puis s'enfonce dans le noir du tunnel
    const dark = RAILS.end - 10
    for (let x = dark - 34; x < RAILS.end; x++) ['#2a1614', '#e0b072', '#b87a48', '#8a5634', '#2a1614'].forEach((c, j) => {
      const deep = Math.floor((x - dark) / 2)
      dab(x, y0 + j, deep < 0 ? c : deep < 4 ? toHex(mul(hex(c), [0.7, 0.5, 0.34, 0.2][deep]!) as Rgb) : undefined)
    })
  }
  if (has.has('goldMine')) inlay(MINE.x, MINE.y, mineCanvas(spec.tiers.goldMine!, mood.hill))
  if (has.has('saloon')) {
    const w = 62, x0 = W / 2 - 31, y0 = near('saloon', 0, 0, spec.tiers.saloon! >= 3 ? 8.9 : 6.45)[1]
    out.rect(x0 - 1, y0 - 1, w + 2, 16, '#2a1614').rect(x0, y0, w, 14, '#e8b848').rect(x0 + 1, y0 + 1, w - 2, 12, '#8c1f1c').rect(x0 + 1, y0 + 1, w - 2, 1, '#b8382c')
    for (let y = y0; y < y0 + 14; y++) for (let x = x0; x < x0 + w; x++) lamp[y * W + x] = 0.9
    ;[...'SALOON'].forEach((ch, i) => FONT[ch]!.forEach((r, j) => [...r].forEach((v, k) => v === '#' && out.px(x0 + 3 + Math.round(i * 9.7) + k, y0 + 3 + j, j < 4 ? '#fff0b8' : '#f0b83c'))))
  }
  const layers = () => new Uint8ClampedArray(N * 4)
  const back = layers(), front = layers(), nightBack = layers(), nightFront = layers()
  const put = (to: Uint8ClampedArray, i: number, c: Rgb) => { to[i * 4] = c[0]; to[i * 4 + 1] = c[1]; to[i * 4 + 2] = c[2]; to[i * 4 + 3] = 255 }
  for (let i = 0; i < N; i++) {
    const c = hex(out.cells[i]!), k = Math.ceil(lamp[i]! ** 1.4 * 6) / 6
    let n: Rgb
    if (glow[i]) n = [c[0] * 1.03, c[1] * 0.97, c[2] * 0.82]
    else if (sky[i] && !rim[i] && !(k && land === 'hideout' && kinds[i] === 'rock')) n = nightFar(i % W, Math.floor(i / W), c, kinds[i] ?? 'rock')
    else { const m = moonlit(c); n = [m[0] + c[0] * k * 0.72, m[1] + c[1] * k * 0.5, m[2] + c[2] * k * 0.2] }
    const behind = sky[i]! > 0
    if (behind) { put(back, i, c); put(nightBack, i, n) }
    if (!behind || rim[i]) { put(front, i, c); put(nightFront, i, n) }
  }
  return { back, front, nightBack, nightFront }
}
