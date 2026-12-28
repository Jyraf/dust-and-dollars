import { coatBack, hat, head, legs } from './boss'
import { hash, INK, type Canvas } from './canvas'
import { hand, paint } from './cinema'
import { GUN } from './legends'
import { keys, Sheet, tone } from './sheet'

/**
 * Le Mirage, légende du Lac salé (GDD §9.11) : un joueur de cartes en lin blanc, brûlé par le sel.
 * La chaleur le montre en trois exemplaires, tous identiques : seul le vrai a une ombre.
 */
type Pose = 'rest' | 'draw' | 'bare'

const arm = (s: Sheet, points: [number, number][]) => s.limb(points, 4, 'cream', { shade: 2 })
const palm = (s: Sheet, x: number, y: number) => s.disc(x, y, 3, 3.4, 'skin', { shade: 1 }).stamp(x - 2, y + 1, ['d.d.d'], keys('skin'))

/** Chapeau plat à très large bord, une carte passée dans le ruban. */
function brim(s: Sheet) {
  hat(s, 'cream', 'blue', { brim: 27, curl: 1, flat: true })
  s.stamp(40, 0, ['.kkkk.', 'kwwwwk', 'kwrrwk', 'kwrrwk', 'kwwwwk', 'kwwwwk'], { k: INK, w: '#fffaf0', r: tone('red', 0) })
}

function mirage(pose: Pose): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'cream', 'blue'); legs(s, 'tan', 'worn', 'gold')
  // Gilet bleu à boutons dorés, chaîne de montre
  s.spans([[24, 26, 45], [30, 20, 51], [46, 21, 50], [55, 22, 49]], 'blue', { shade: 4 })
  s.spans([[25, 32, 39], [34, 34, 37]], 'white', { shade: 1 })
  for (const y of [38, 43, 48]) s.stamp(35, y, ['ll', 'dd'], keys('gold'))
  s.stamp(24, 44, ['l.......', '.l.....l', '..lllll.'], keys('gold'))
  s.spans([[52, 21, 50], [56, 21, 50]], 'leather', { shade: 2 }).stamp(31, 51, ['.kkkkkkk.', 'klllllmdk', 'klkkkkkdk', 'klkkkkkdk', 'kmmmddddk', '.kkkkkkk.'], keys('gold'))
  // Manteau de lin, ourlet rongé par le sel
  s.both(71, [[25, 25, 30], [28, 14, 27], [44, 13, 23], [58, 12, 21], [87, 6, 17]], 'cream', { shade: 3 })
  for (const x of [22, 47]) s.stamp(x, 27, ['l..', 'll.', '.l.', '.ll', '..l', '..l'], keys('cream'))
  for (let y = 70; y < 88; y++) for (let x = 5; x < 67; x++) if ([0, 1, 2].some((i) => tone('cream', i as 0) === s.get(x, y)) && hash(x, y, 4) < (y - 69) / 30) s.px(x, y, '#ffffff')
  // Bras droit : l'étui, une gourde vide au bout de sa lanière
  s.limb([[52, 56], [54, 62]], 0.6, 'leather', { shade: 0 }).disc(55, 67, 5, 5.4, 'tan', { shade: 2 }).stamp(53, 65, ['k.k', '.k.', 'k.k'], { k: INK })
  arm(s, [[56, 32], [62, 44], [61, 54]]); palm(s, 61, 57)
  head(s, 'skin', 'black')
  // Coups de soleil, fine moustache, foulard
  s.stamp(30, 18, ['pp', 'pp'], { p: '#d9704e' }).stamp(40, 18, ['pp', 'pp'], { p: '#d9704e' }).stamp(30, 21, ['k..kk..kk..k', '.kk..kk..kk.'], { k: INK })
  s.spans([[24, 26, 45], [28, 26, 45], [34, 33, 38]], 'blue', { shade: 3 }).stamp(28, 25, ['l....l.....d', '.ll...l...d.', '...ll..l.d..'], keys('blue'))
  if (pose === 'bare') s.spans([[4, 31, 40], [7, 28, 43], [14, 27, 44]], 'black', { shade: 3 }).stamp(33, 6, ['l.l.l', 'l.l.l', '.l.l.'], keys('black'))
  else brim(s)
  if (pose === 'draw') {
    arm(s, [[15, 32], [9, 41], [17, 45]])
    s.stamp(0, 38, GUN, keys('steel', { w: tone('cream', 0) })); palm(s, 17, 46)
    s.stamp(0, 34, ['..w..', '.w.w.', 'w...w'], { w: '#fff6c4' })
  } else { arm(s, [[15, 32], [9, 44], [10, 54]]); palm(s, 10, 57) }
  return s
}

/** Son regard : paupières brûlées, cils blancs de sel, iris d'eau claire. */
function eyes(squint: boolean): Canvas {
  const s = new Sheet(96, 24)
  paint(s, (x, y) => (y < 3 ? tone('cream', y ? 1 : 0) : y === 3 ? INK : y < 8 || (y < 10 && (x + y) % 2) ? tone('skin', 2) : hash(x >> 1, y >> 1, 6) > 0.9 ? '#d9704e' : tone('skin', 1)))
  paint(s, (x, y) => { const d = Math.min(x, 95 - x); return y > 3 && d < 9 ? tone('black', x % 4 === 1 ? 0 : 1) : y > 3 && d === 9 ? INK : null })
  for (const side of [0, 1]) {
    const at = (x: number) => (side ? 95 - x : x), open = squint ? 1 : 4
    for (let x = 18; x < 43; x++) { const y = 9 + Math.round(Math.abs(x - 28) / 8) + (squint ? 1 : 0); s.px(at(x), y, tone('black', 1)).px(at(x), y + 1, INK) }
    for (let x = 22; x < 41; x++) for (let k = 0; k < open + 2; k++) {
      const edge = k === 0 || k === open + 1 || x === 22 || x === 40, iris = x > 28 && x < 35
      s.px(at(x), 13 + (squint ? 1 : 0) + k, edge ? INK : iris ? (k === 1 && x === (side ? 33 : 30) ? '#ffffff' : '#58b8d0') : '#f4ecd8')
    }
    // Craquelures de sel sous les yeux
    for (const [x, y] of [[20, 20], [21, 21], [22, 21], [24, 22], [28, 21], [30, 22], [34, 21], [36, 20], [38, 21]] as const) s.px(at(x), y, '#fff6e8').px(at(x), y + 1, '#d9704e')
  }
  s.spans([[12, 45, 50], [23, 43, 52]], 'skin', { shade: 2 })
  return s
}

/** Bottine blanche à guêtre boutonnée. */
function boot(): Canvas {
  const s = new Sheet(72, 78)
  s.spans([[0, 12, 46], [22, 14, 44]], 'tan', { shade: 5 }).spans([[20, 13, 43], [46, 15, 40], [58, 13, 44], [66, 12, 52]], 'cream', { shade: 5 })
  s.spans([[60, 34, 46], [64, 36, 60], [70, 38, 67]], 'worn', { shade: 3 }).spans([[70, 12, 68], [73, 12, 68]], 'black', { shade: 2 }).spans([[73, 12, 24], [77, 13, 23]], 'black', { shade: 2 })
  for (let y = 25; y < 64; y += 7) s.stamp(35, y, ['.kk.', 'kyok', '.kk.'], { k: INK, y: tone('gold', 0), o: tone('gold', 1) })
  for (let y = 48; y < 68; y++) for (let x = 13; x < 50; x++) if (s.get(x, y) === tone('cream') && hash(x, y, 8) < (y - 46) / 40) s.px(x, y, '#ffffff')
  s.limb([[8, 60], [36, 59]], 1.4, 'gold', { shade: 1 })
  return s
}
/** En guise d'éperon, un as de carreau. */
const spur = (): Canvas => new Sheet(15, 15).shape((x, y) => Math.abs(x - 7) + Math.abs(y - 7) <= 6, 'red', { shade: 2 }).px(6, 5, '#ffffff').px(5, 6, '#ffffff')

const linen = { coat: 'blue', cloth: ['cream', 'cream', 'cream', 'cream', 'cream'], fringe: false, sleeve: 'cream', cuff: 'white', skin: 'skin', grip: 'steel' } as const
export const MIRAGE_ART: Record<string, () => Canvas> = {
  'legend.saltLake': () => mirage('rest'), 'legend.saltLake.draw': () => mirage('draw'), 'legend.saltLake.bare': () => mirage('bare'),
  'legend.saltLake.hatOnly': () => { const s = new Sheet(72, 24); brim(s); return s },
  'legend.saltLake.eyes': () => eyes(false), 'legend.saltLake.squint': () => eyes(true), 'legend.saltLake.boot': boot, 'legend.saltLake.spur': spur,
  'legend.saltLake.hand': () => hand(false, linen), 'legend.saltLake.handTense': () => hand(true, linen),
}
