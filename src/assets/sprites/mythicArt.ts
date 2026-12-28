import { rampOf, sculpt, type Point, type Ramp } from './anatomy'
import { hash, INK } from './canvas'
import { type Sheet, tone } from './sheet'

/**
 * Équipement mythique porté par Billy (GDD §5.10) : la tenue d'un vieux pistolero. Cuir usé, argent, et un grand poncho
 * tissé, brun, crème et rouille, avec un peu de bleu nuit et de turquoise. Même repère que billy.ts (42 × 80, dos à x = 17).
 */
const NIGHT = rampOf('night'), CREAM = rampOf('cream')
/** Laine brune du poncho. */
const UMBER: Ramp = ['#8f7059', '#6f5341', '#553d30', '#412d24', '#30201a', '#211512']
/** Turquoise des bijoux et du tissage. */
const TEAL: Ramp = ['#c9f7ee', '#8be3d8', '#4fc0ba', '#2f9699', '#1f6c76', '#154a56']
const RUST: Ramp = ['#f0a77e', '#d97a52', '#b9573a', '#96412d', '#702f24', '#4d201b']
/** Cuir patiné. */
const HIDE: Ramp = ['#c99a6b', '#a5744a', '#7f5434', '#613e28', '#46291c', '#2f1b14']
const SILVER: Ramp = ['#ffffff', '#dfe6ee', '#b3bfcd', '#8592a5', '#5b677c', '#3c4558']
/** Les teintes qui accrochent la lumière (reflets de `scene/Aura.tsx`). */
export const SHINE: ReadonlySet<string> = new Set([SILVER[1], TEAL[0]])
const WOOD: Ramp = ['#c98a55', '#a5663a', '#824b2a', '#643721', '#482618', '#301810']

const shift = (points: readonly Point[], dx: number): Point[] => points.map(([x, y]) => [x + dx, y])
/** Cuir usé : quelques éraflures claires. */
const worn = (x: number, y: number): Ramp => (hash(Math.floor(x / 2), y, 7) > 0.93 ? [HIDE[0], HIDE[0], HIDE[1], HIDE[2], HIDE[3], HIDE[4]] : HIDE)
/** Concho d'argent, une turquoise au milieu. */
const concho = (s: Sheet, x: number, y: number) => s.stamp(x, y, ['.ab.', 'atub', 'buvc', '.cc.'], { a: SILVER[0], b: SILVER[1], c: SILVER[3], t: TEAL[0], u: TEAL[1], v: TEAL[3] })

/** Tissage du poncho : des bandes en V, des losanges et des dents. `dx` : distance au milieu du dos. */
export function weave(dx: number, y: number): Ramp {
  const b = y + Math.round(Math.abs(dx) * 0.55), step = (((dx + 80) % 8) + 8) % 8, tooth = Math.min(step, 8 - step)
  if (b === 33 || b === 45 || b === 53) return CREAM
  if (b === 51 || b === 52) return RUST
  if (b === 28) return TEAL
  if (b >= 56) return tooth <= b - 56 ? CREAM : UMBER
  // Bande du milieu, bleu nuit : losanges rouille à cœur turquoise
  if (b >= 34 && b <= 44) { const far = tooth + Math.abs(b - 39); return far <= 1 ? TEAL : far <= 3 ? RUST : far === 4 ? CREAM : NIGHT }
  return UMBER
}

/** Le grand poncho : il tombe bas à gauche, et il est rejeté à droite pour dégager l'arme. */
export function poncho(s: Sheet) {
  sculpt(s, [[[[11, 20.4], [18, 18], [25, 19.4], [30.6, 22.6], [34, 29], [35.4, 36], [31.4, 39], [26, 44], [20.6, 52], [15, 57], [8, 53.6], [0.6, 50.6], [2, 40], [4, 30], [6.6, 23.6]], 11]], (x, y) => weave(x - 17, y), {
    bumps: [[8, 40, 1.3, 11, -1.7], [11.6, 42, 1.4, 11, 1.2], [15, 42, 1.2, 10, -1.3], [21.6, 37, 1.3, 9, 1.1], [25, 35, 1.2, 8, -1.6], [29.6, 33, 1.2, 7, 1], [11, 25, 4, 3.4, 1.1], [25.6, 25, 4, 3.4, 1]],
  })
  // Longues franges
  for (let x = 1; x < 36; x++) if (x % 2) for (let y = 60; y > 34; y--) if (s.get(x, y) === INK && s.get(x, y - 1) && s.get(x, y - 1) !== INK) {
    s.px(x, y, CREAM[1]).px(x, y + 1, CREAM[2]).px(x, y + 2, CREAM[3]); break
  }
}

/** Foulard turquoise noué dans le dos. */
export function neckerchief(s: Sheet) {
  sculpt(s, [[[[12, 20.4], [6.4, 21], [3, 24.6], [6.6, 25.4], [5.6, 29], [10, 27], [14.4, 23.6]], 2]], TEAL)
  sculpt(s, [[[[13, 20.4], [16, 17.4], [22.4, 17.6], [26, 20.4], [22.6, 23], [16, 23]], 2.6]], TEAL, { bumps: [[19, 20.6, 4, 0.7, -1.2]] })
  s.stamp(12, 20, ['.kk.', 'kabk', 'kbck', '.kk.'], { k: INK, a: TEAL[0], b: TEAL[2], c: TEAL[3] })
  for (const [x, y] of [[18, 19], [21, 20], [8, 23], [23, 19]] as const) s.px(x, y, CREAM[0])
}

/** Ceinturon de cuir porté bas, cartouches, conchos et long étui attaché à la cuisse. */
export function gunBelt(s: Sheet, y: number) {
  sculpt(s, [[[[11.4, y - 1], [19, y + 0.6], [27.4, y + 1.6], [28, y + 6], [19, y + 5], [11, y + 3.4]], 2]], HIDE)
  for (let x = 12; x < 24; x += 2) s.px(x, y + 1, tone('gold', 0)).px(x, y + 2, tone('gold', 1)).px(x, y + 3, tone('gold', 2))
  sculpt(s, [[[[25.2, y + 5], [31, y + 5], [31.4, y + 12], [29.8, y + 21], [27, y + 21], [25.4, y + 12]], 2.6]], worn)
  // Crosse de nacre
  s.stamp(25, y, ['.kkkk.', 'kwwvk.', 'kwvvsk', '.kssk.', '..kk..'], { k: INK, w: CREAM[0], v: CREAM[2], s: SILVER[2] })
  concho(s, 27, y + 8)
  s.rect(26, y + 16, 5, 1, HIDE[5]).px(31, y + 17, HIDE[1]).px(32, y + 18, HIDE[2])
}

/** Chaps de cuir : conchos et franges le long de la jambe. */
export function chaps(s: Sheet) {
  for (const [from, dir] of [[29, 1], [11, -1]] as const) for (let y = 44; y < 68; y += 2) {
    const x = from + (dir < 0 && y > 58 ? -1 : 0)
    s.px(x, y, HIDE[0]).px(x + dir, y + 1, HIDE[1]).px(x + dir * 2, y + 2, HIDE[2])
  }
  for (const y of [53, 60]) concho(s, 25, y)
}

/** Botte de cuir surpiquée, et l'éperon d'argent à grande molette. */
export function spurBoot(s: Sheet, dx: number) {
  const X = Math.round(dx)
  sculpt(s, [[shift([[8.8, 59.6], [13, 63], [17.8, 59.4], [17, 68], [15.8, 73], [10.2, 73], [9.4, 68]], dx), 4]], worn)
  for (const [x, y] of [[11, 63], [12, 65], [13, 67], [14, 65], [15, 63], [12, 69], [14, 69], [13, 71]] as const) s.px(x + X, y, TEAL[1])
  s.rect(9 + X, 74, 7, 1, SILVER[1]).px(12 + X, 75, SILVER[3])
  s.stamp(3 + X, 71, ['..a..', 'a.b.a', '.bkb.', 'abkcc', '.bcc.', 'a.c.a', '..a..'], { k: INK, a: SILVER[0], b: SILVER[1], c: SILVER[3] })
}

/** Place qu'il faut au-dessus de Billy pour ce chapeau. */
export const MYTHIC_HAT_RISE = 2
/** Grand chapeau de cuir usé, bords roulés vers le haut, bandeau de conchos et plume. `r` : décalage vers le bas. */
export function drifterHat(s: Sheet, r: number) {
  sculpt(s, [[[[5.4, r + 3], [7, r + 5.8], [11, r + 7], [14, r + 7], [27, r + 7], [30, r + 6.8], [33.6, r + 5.4], [35, r + 2.4], [35.8, r + 5.4], [33, r + 8.8], [27, r + 10.4], [18, r + 10.8], [10, r + 10], [5.4, r + 7]], 2.4]], worn)
  sculpt(s, [[[[13.6, r + 8], [13.8, r + 3], [15.2, r - 0.6], [18, r + 0.2], [21.6, r - 1.6], [24.6, r], [25.6, r + 4], [26, r + 8], [20, r + 9.4]], 5]], worn, { bumps: [[18.4, r + 0.6, 1.4, 3, -2.2], [23, r + 2, 1.1, 2.4, -1.1]] })
  // Bandeau
  for (let x = 14; x < 26; x++) s.px(x, r + 4, HIDE[4]).px(x, r + 5, HIDE[5]).px(x, r + 6, HIDE[4])
  for (const x of [14, 18, 22]) concho(s, x, r + 3)
  // Plume glissée dans le bandeau
  s.stamp(9, r - 2, ['kk......', 'kwwk....', '.kwbwk..', '.kbwbwk.', '..kwbwk.', '...kwbtk', '....kkt.'], { k: INK, w: CREAM[0], b: NIGHT[2], t: TEAL[1] })
}

/** « Étoile filante » : une Winchester plus longue que les autres, bois sombre, boîtier d'argent gravé. */
export function longWinchester(s: Sheet) {
  sculpt(s, [[[[38, 14.6], [65, 3], [66.2, 5.4], [39.4, 17.4]], 1.8]], SILVER, { darker: 2 })
  sculpt(s, [[[[38, 16.4], [54, 9.8], [55, 12.6], [39.4, 19.6]], 2]], WOOD)
  // Bagues, guidon et incrustation turquoise
  for (const [x, y] of [[49, 9], [56, 7]] as const) s.stamp(x, y, ['a.', 'ab', 'bc', '.c'], { a: SILVER[0], b: SILVER[1], c: SILVER[3] })
  s.stamp(62, 2, ['.a', 'ak'], { a: SILVER[0], k: INK })
  for (let i = 0; i < 4; i++) s.px(42 + i * 2, Math.round(16.4 - i * 0.84), TEAL[1])
  // Lanière et plume sous le canon
  s.stamp(46, 15, ['h..', 'h..', '.h.', 'kwk', 'kbk', 'kwk', '.k.'], { h: HIDE[1], k: INK, w: CREAM[0], b: NIGHT[2] })
}
/** Boîtier d'argent, posé après la crosse. */
export function engraving(s: Sheet) {
  for (const [x, y] of [[34, 19], [36, 18], [38, 17]] as const) s.px(x, y, TEAL[1]).px(x + 1, y, TEAL[3])
}
/** Matières des bottes et de la crosse. */
export const [hide, stock] = [worn, WOOD]
