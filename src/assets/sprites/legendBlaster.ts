import { coatBack, head, legs } from './boss'
import { Canvas, hash, INK } from './canvas'
import { dusk, paint, SHOT_H, SHOT_W } from './cinema'
import { keys, Sheet, tone } from './sheet'

/**
 * La Dynamiteuse, légende de la Sierra (GDD §9.11) : nattes rousses, casque de mineur, tablier de cuir et bâtons à la ceinture.
 * `lit` : la mèche brûle ; `draw` : trop tard, le bâton est parti.
 */
type Pose = 'rest' | 'lit' | 'draw' | 'bare'

const arm = (s: Sheet, points: [number, number][]) => s.limb(points, 4, 'green', { shade: 2 })
const glove = (s: Sheet, x: number, y: number) => s.disc(x, y, 3.6, 3.6, 'tan', { shade: 1 }).stamp(x - 2, y + 1, ['d.d.d'], keys('tan'))
const STICK = ['.kkkk.', 'krrrdk', 'krrrdk', 'kwwwsk', 'kwwwsk', 'krrrdk', 'krrrdk', 'krrrdk', '.kkkk.']
const RED = { k: INK, r: '#d8402c', d: '#8c1f1c', w: '#f7e8c4', s: '#bfa67c' }
const SPARK = ['..o.o..', '.o.y.o.', 'o.ywy.o', '.ywwwy.', 'o.ywy.o', '.o.y.o.', '..o.o..']
const FIRE = { o: '#ff8a2a', y: '#ffd34a', w: '#fffbe0' }

/** Casque de mineur en cuir bouilli, sa bougie allumée. */
function helmet(s: Sheet) {
  s.spans([[3, 31, 40], [6, 27, 44], [11, 26, 45]], 'bronze', { shade: 4 }).spans([[11, 21, 50], [13, 21, 50]], 'bronze', { shade: 3 }).rect(29, 14, 14, 1, INK)
  s.stamp(33, 4, ['.kkkk.', 'kwwwsk', 'kwwwsk', 'kwwwsk', 'kkkkkk'], RED).stamp(34, 0, ['.oo.', 'oyyo', 'oywo', '.kk.'], { ...FIRE, k: INK })
  for (const x of [24, 45]) s.px(x, 12, tone('gold', 0)).px(x + 1, 12, tone('gold', 1))
}
/** Une natte qui descend sur l'épaule, nouée de rouge. */
function braid(s: Sheet, x: number, side: 1 | -1) {
  for (let i = 0; i < 5; i++) s.disc(x + side * i * 0.9, 24 + i * 4.4, 3, 2.9, 'ginger', { shade: 1 })
  s.rect(x + side * 4 - 2, 45, 5, 2, tone('red', 1)).stamp(x + side * 4 - 2, 47, ['kmmdk', '.kmk.'], keys('ginger'))
}

function blaster(pose: Pose): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'worn', 'dark'); legs(s, 'denim', 'leather', 'steel')
  s.spans([[24, 27, 44], [29, 18, 53], [44, 21, 50], [55, 21, 50]], 'green', { shade: 4, tint: (x, y) => (x % 7 < 2 || y % 7 < 2 ? 'olive' : 'green') })
  // Tablier brûlé par endroits, et les bâtons en bandoulière
  s.spans([[34, 27, 44], [38, 24, 47], [56, 22, 49], [72, 21, 50]], 'leather', { shade: 4 }).limb([[28, 34], [26, 26]], 0.8, 'leather', { shade: 0 }).limb([[43, 34], [45, 26]], 0.8, 'leather', { shade: 0 })
  for (const [x, y, r] of [[30, 63, 2.6], [43, 67, 2], [40, 58, 1.4]] as const) s.disc(x, y, r, r, 'dark', { shade: 0, ink: false })
  s.spans([[51, 20, 51], [55, 20, 51]], 'dark', { shade: 2 })
  for (const x of [22, 28, 39, 45]) s.stamp(x, 48, STICK, RED).px(x + 3, 47, tone('cream', 1)).px(x + 4, 46, tone('cream', 1))
  s.both(71, [[26, 24, 28], [29, 14, 24], [44, 13, 21], [58, 12, 19], [84, 7, 15]], 'worn', { shade: 3 })
  arm(s, pose === 'draw' ? [[56, 32], [64, 24], [62, 13]] : [[56, 32], [63, 43], [56, 50]]); glove(s, pose === 'draw' ? 62 : 55, pose === 'draw' ? 10 : 50)
  head(s, 'skin', 'ginger')
  // Suie sur les joues, taches de rousseur, sourire en coin
  s.stamp(29, 19, ['dd........d', '.d.......dd'], { d: '#7a5a4a' }).stamp(31, 21, pose === 'draw' ? ['kkkkkkkkkk', '.kwwwwwwk.', '..kkkkkk..'] : ['........k.', '.kkkkkkk..'], { k: INK, w: '#fffaf0' })
  s.stamp(29, 14, ['mmmmm....mmmmm'], keys('ginger'))
  braid(s, 25, -1); braid(s, 46, 1)
  s.spans([[24, 28, 43], [27, 28, 43], [31, 34, 37]], 'red', { shade: 2 })
  if (pose === 'bare') {
    // Sans casque : tout est dressé sur la tête, l'habitude du métier
    s.shape((x, y) => y >= 0 && y <= 14 && Math.abs(x - 35.5) <= 11 - (y < 9 ? ((x * 5 + 3) % 7) * 0.4 : 0) && y >= 2 + ((x * 3) % 5) + Math.abs(x - 35.5) * 0.3, 'ginger', { shade: 3 })
    s.stamp(29, 13, ['mm.mm....mm.mm'], keys('ginger'))
  } else helmet(s)
  if (pose === 'lit') {
    // À bout de bras, le bâton allumé ; la mèche est en grand au-dessus de la rue
    arm(s, [[15, 32], [8, 26], [10, 16]])
    s.stamp(7, 3, STICK, RED).limb([[10, 3], [8, 0]], 0.4, 'cream', { shade: 0 }); glove(s, 10, 14)
    s.stamp(2, 0, SPARK, FIRE)
  } else if (pose === 'draw') {
    arm(s, [[15, 32], [7, 32], [4, 22]]); glove(s, 4, 19)
    s.stamp(0, 0, SPARK, FIRE).stamp(12, 4, ['.w...', 'w..w.', '..w..', 'w...w'], { w: '#c4bdb4' })
  } else { arm(s, [[15, 32], [9, 43], [11, 52]]); s.stamp(8, 55, STICK, RED).limb([[11, 64], [9, 69], [12, 73]], 0.4, 'cream', { shade: 0 }); glove(s, 11, 55) }
  return s
}

/** Son regard : lunettes de protection remontées, suie partout sauf autour des yeux. */
function eyes(squint: boolean): Canvas {
  const s = new Sheet(96, 24)
  paint(s, (x, y) => {
    const side = Math.min(x, 95 - x), clean = Math.hypot((side - 31) / 17, (y - 15) / 8) < 1
    if (side < 9) return tone('ginger', (x + (y >> 2)) % 4 === 1 ? 0 : (y + (side >> 1)) % 6 === 0 ? 2 : 1)
    return side === 9 ? INK : clean ? tone('skin', y < 9 ? 2 : 1) : hash(x >> 1, y >> 1, 3) > 0.4 ? '#7a5140' : '#8d624c'
  })
  s.spans([[0, 0, 95], [4, 0, 95]], 'leather', { shade: 0 })
  for (const side of [0, 1]) {
    const at = (x: number) => (side ? 95 - x : x), open = squint ? 1 : 4
    s.disc(at(30), 1, 13, 5, 'gold', { shade: 2 }).disc(at(30), 0, 9.6, 3, 'amber', { shade: 0 })
    for (let x = 19; x < 43; x++) { const y = 9 + Math.round((x - 19) / 11) + (squint ? 1 : 0); for (let k = 0; k < 3; k++) s.px(at(x), y + k, k === 2 ? INK : tone('ginger', (x + k) % 3 ? 1 : 0)) }
    for (let x = 23; x < 41; x++) for (let k = 0; k < open + 2; k++) {
      const edge = k === 0 || k === open + 1 || x === 23 || x === 40, iris = x > 28 && x < 35
      // Une flamme danse déjà dans ses pupilles
      s.px(at(x), 13 + (squint ? 1 : 0) + k, edge ? INK : iris ? (x === 31 || (x === 32 && k > 1) ? '#ffb43a' : '#3f7a3a') : '#f4ecd8')
    }
    for (const [x, y] of [[24, 21], [28, 22], [33, 21], [37, 22]] as const) s.px(at(x), y, '#a3623f')
  }
  return s
}

/** Brodequin lacé, bout ferré, une mèche qui traîne. */
function boot(): Canvas {
  const s = new Sheet(72, 78)
  s.spans([[0, 12, 46], [24, 14, 44]], 'denim', { shade: 5 }).spans([[20, 12, 46], [26, 12, 46]], 'red', { shade: 3 })
  s.spans([[25, 14, 43], [48, 15, 41], [58, 13, 46], [64, 12, 60], [70, 12, 67]], 'leather', { shade: 5 }).disc(60, 68, 8, 5.4, 'steel', { shade: 3 })
  for (let y = 30; y < 60; y += 6) s.limb([[30, y], [42, y + 3]], 0.7, 'cream', { shade: 0 }).limb([[42, y], [30, y + 3]], 0.7, 'cream', { shade: 0 })
  s.spans([[70, 12, 68], [74, 12, 68]], 'black', { shade: 2 })
  for (let x = 14; x < 66; x += 6) s.stamp(x, 75, ['kwk', '.k.'], { k: INK, w: tone('steel', 0) })
  return s
}
const spur = (): Canvas => new Sheet(15, 15).stamp(4, 4, SPARK, FIRE).stamp(0, 0, ['o.....o.....o', '..y.......y..', '.............', '.............', '.............', 'o............', '............o', '.............', '.............', '.............', '..y.......y..', '.............', 'o.....o.....o'], FIRE)

/** L'allumette s'approche de la mèche ; `tense` : elle prend. */
function hand(tense: boolean): Canvas {
  const s = new Sheet(SHOT_W, SHOT_H)
  paint(s, (x, y) => { const d = Math.hypot(x - 58, y - 38); return d < (tense ? 44 : 26) && (x + y) % 2 ? '#fcc860' : dusk(x, y + 14, 128) })
  // Trois bâtons liés, en gros plan
  for (const [y, r] of [[92, 11], [74, 11], [100, 12]] as const) s.limb([[62, y], [140, y - 8]], r, 'red', { shade: 5 }).disc(62, y, 5, r - 1, 'paper', { shade: 2 })
  s.spans([[58, 92, 100], [111, 90, 98]], 'black', { shade: 2 })
  s.stamp(104, 74, ['kkk.k..k.kkk', '.k..kk.k..k.', '.k..k.kk..k.', '.k..k..k..k.'], { k: '#5a1414' })
  s.limb([[60, 74], [48, 66], [54, 54], [64, 48]], 1.6, 'cream', { shade: 1 })
  // Le gant et l'allumette
  const [x, y] = tense ? [30, 50] : [18, 46]
  s.limb([[-8, y + 26], [x - 8, y + 6]], 13, 'green', { shade: 5 }).limb([[x - 14, y + 11], [x - 7, y + 5]], 12, 'worn', { shade: 3 })
  s.disc(x + 2, y + 2, 12, 10, 'tan', { shade: 4 })
  s.limb([[x + 6, y], [x + 34, y - 4]], 1.2, 'wood', { shade: 0 })
  for (const [dx, dy] of [[14, -3], [15, 2]] as const) s.limb([[x + 4, y + dy], [x + dx, y + dy - 1]], 3.6, 'tan', { shade: 2 })
  s.limb([[x - 2, y + 9], [x + 8, y + 10], [x + 13, y + 5]], 3.4, 'tan', { shade: 1 })
  const [fx, fy] = [x + 35, y - 5]
  s.shape((a, b) => { const v = (fy + 3 - b) / 17; return v >= 0 && v <= 1 && Math.abs(a - fx - Math.sin(v * 5) * 1.4) <= 5 * Math.sin(Math.PI * Math.min(1, v + 0.22)) }, 'orange', { shade: 1, ink: false })
  s.shape((a, b) => { const v = (fy + 2 - b) / 10; return v >= 0 && v <= 1 && Math.abs(a - fx) <= 2.8 * Math.sin(Math.PI * Math.min(1, v + 0.25)) }, 'paper', { shade: 0, ink: false })
  if (tense) for (let k = 0; k < 22; k++) { const a = k * 0.9, r = 7 + (k % 5) * 3.4; s.px(Math.round(64 + Math.cos(a) * r), Math.round(47 + Math.sin(a) * r), k % 3 ? '#ffd34a' : '#fffbe0').px(Math.round(65 + Math.cos(a) * r), Math.round(47 + Math.sin(a) * r), '#ff8a2a') }
  return s
}

/** Le bâton au bout de la grande mèche, et l'étincelle qui la remonte (DuelOverlay). */
const bundle = (): Canvas => {
  const s = new Sheet(34, 26)
  for (const y of [5, 20, 12]) s.limb([[7, y], [28, y]], 4.4, 'red', { shade: 2 }).disc(5, y, 2.4, 4, 'paper', { shade: 1 })
  return s.rect(14, 1, 3, 24, INK).rect(23, 1, 3, 24, INK)
}

export const BLASTER_ART: Record<string, () => Canvas> = {
  'legend.sierra': () => blaster('rest'), 'legend.sierra.lit': () => blaster('lit'), 'legend.sierra.draw': () => blaster('draw'), 'legend.sierra.bare': () => blaster('bare'),
  'legend.sierra.hatOnly': () => { const s = new Sheet(72, 24); helmet(s); return s },
  'legend.sierra.eyes': () => eyes(false), 'legend.sierra.squint': () => eyes(true), 'legend.sierra.boot': boot, 'legend.sierra.spur': spur,
  'legend.sierra.hand': () => hand(false), 'legend.sierra.handTense': () => hand(true),
  'fx.dynamite': bundle, 'fx.spark': () => new Canvas(7, 7).stamp(0, 0, SPARK, FIRE),
}
