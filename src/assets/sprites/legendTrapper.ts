import { coatBack, head, legs } from './boss'
import { Canvas, hash, INK } from './canvas'
import { paint, SHOT_H, SHOT_W } from './cinema'
import { keys, Sheet, tone } from './sheet'

/**
 * Le Trappeur blanc, légende des Rocheuses (GDD §9.11) : une peau d'ours polaire, tête comprise, et un long fusil.
 * Entre deux bourrasques, on ne voit que ses mains : au repos, piège à loup, gourde, ou le fusil pointé.
 */
type Pose = 'rest' | 'trap' | 'flask' | 'draw' | 'bare'

const mitten = (s: Sheet, x: number, y: number) => s.disc(x, y, 3.8, 3.6, 'red', { shade: 1 }).rect(x - 2, y - 3, 5, 1, tone('white', 0))
/** Fourrure : des mèches semées sur ce qui est déjà blanc. */
function tufts(s: Sheet, y0: number, y1: number) {
  for (let y = y0; y < y1; y += 3) for (let x = 5; x < 67; x += 4) { const a = x + ((y * 2) % 4); if (s.get(a, y) === tone('white') && s.get(a + 1, y + 2) === tone('white')) s.stamp(a, y, (x + y) % 2 ? ['l.', '.l', '.d'] : ['.d', 'd.', 'l.'], { l: tone('white', 0), d: '#b9c4d2' }) }
}
const arm = (s: Sheet, points: [number, number][]) => s.limb(points, 5, 'white', { shade: 2 })

/** La tête d'ours, portée en capuche : oreilles, petits yeux morts, truffe et crocs au-dessus du front. */
function bear(s: Sheet) {
  for (const x of [24, 47]) s.disc(x, 4, 3.4, 3, 'white', { shade: 1 }).disc(x, 5, 1.5, 1.4, 'pink', { shade: 0, ink: false })
  s.spans([[0, 30, 41], [4, 24, 47], [11, 22, 49], [14, 22, 49]], 'white', { shade: 4 })
  s.stamp(27, 5, ['k.k...........k.k', '.k.............k.', 'k.k...........k.k'], { k: INK }).disc(35.5, 8, 4.6, 3.6, 'silver', { shade: 2 }).stamp(33, 5, ['kkkkkk', '.kkkk.', '..kk..'], { k: INK })
  s.rect(23, 13, 26, 1, INK).stamp(26, 13, ['w..w..w..w..w..w..w', 'w..w..w..w..w..w..w'], { w: '#fffdf4' })
}

/** Raquettes croisées dans le dos. */
function snowshoes(s: Sheet) {
  for (const [cx, k] of [[10, 1], [61, -1]] as const) {
    s.shape((x, y) => { const u = x - cx - (y - 18) * 0.12 * k, d = (u / 7) ** 2 + ((y - 18) / 15) ** 2; return d <= 1 && d >= 0.62 }, 'wood', { shade: 1 })
    for (let y = 6; y < 31; y++) for (let x = cx - 6; x <= cx + 6; x++) { const u = x - cx - (y - 18) * 0.12 * k; if ((u / 7) ** 2 + ((y - 18) / 15) ** 2 < 0.55 && ((x + y) % 4 === 0 || (x - y + 60) % 4 === 0)) s.px(x, y, tone('cream', 2)) }
  }
}

function trapper(pose: Pose): Canvas {
  const s = new Sheet(72, 92)
  snowshoes(s)
  coatBack(s, 'white', 'silver'); legs(s, 'leather', 'dark', 'steel')
  s.both(71, [[70, 19, 33], [74, 18, 33]], 'white', { shade: 2 })
  // Gilet de cuir lacé sous la peau d'ours
  s.spans([[24, 26, 45], [30, 19, 52], [46, 19, 52], [56, 21, 50]], 'leather', { shade: 4 })
  for (let y = 40; y < 51; y += 3) s.stamp(32, y, ['l......l', '.ll..ll.', '...ll...'], keys('cream'))
  s.spans([[52, 19, 52], [57, 19, 52]], 'dark', { shade: 2 }).stamp(31, 51, ['.kkkkkkkk.', 'kllllllmmk', 'klkkkkkkdk', 'klkmmmmkdk', 'klkkkkkkdk', 'kmmmdddddk', '.kkkkkkkk.'], keys('steel'))
  s.both(71, [[24, 24, 30], [28, 11, 27], [44, 10, 23], [58, 10, 21], [84, 6, 17]], 'white', { shade: 3 })
  // Au repos, le fusil est debout contre son épaule droite
  if (pose !== 'draw') { s.limb([[62, 20], [62, 56]], 1.2, 'steel', { shade: 1 }).limb([[62, 58], [63, 84]], 2.4, 'wood', { shade: 1 }) }
  arm(s, pose === 'draw' ? [[56, 33], [60, 42], [48, 41]] : [[56, 33], [62, 45], [61, 54]]); tufts(s, 28, 84)
  if (pose !== 'draw') mitten(s, 61, 58)
  head(s, 'ebony', 'white')
  s.stamp(29, 15, ['llllll..llllll', 'kkkkk....kkkkk', '.wwk......kww.', '..d........d..'], { k: INK, l: tone('white', 0), w: '#bfe6ff', d: tone('ebony', 2) })
  if (pose === 'bare') s.spans([[2, 31, 40], [5, 28, 43], [14, 27, 44]], 'ebony', { shade: 3 }).stamp(31, 4, ['lll', 'l'], { l: '#c89070' }).stamp(29, 14, ['llllll..llllll'], { l: tone('white', 0) })
  else bear(s)
  // Barbe givrée, avec ses glaçons
  s.spans([[19, 25, 28], [21, 24, 47], [29, 24, 47], [36, 29, 42], [40, 33, 38]], 'silver', { shade: 4 }).stamp(28, 20, ['..lllllmmmmmmm..', '.lmmmmkkkkmmmmd.'], keys('silver'))
  for (const [x, y] of [[28, 25], [33, 28], [38, 26], [42, 25], [32, 33], [38, 33]] as const) s.stamp(x, y, ['l.', 'l.', '.d', '.d'], keys('silver'))
  for (const [x, y] of [[27, 32], [31, 38], [40, 38], [44, 32]] as const) s.stamp(x, y, ['kwk', 'kbk', 'kbk', '.k.'], { k: INK, w: '#f4fcff', b: '#9ad4f0' })

  if (pose === 'rest' || pose === 'bare') { arm(s, [[15, 33], [8, 45], [10, 54]]); mitten(s, 10, 58) }
  if (pose === 'trap') {
    // Piège à loup tenu à bout de bras, mâchoires ouvertes
    arm(s, [[15, 33], [7, 40], [11, 24]])
    s.shape((x, y) => { const d = Math.hypot((x - 13) / 12, (y - 8) / 7); return d <= 1 && d >= 0.72 }, 'rust', { shade: 1 })
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; s.stamp(Math.round(13 + Math.cos(a) * 7.4) - 1, Math.round(8 + Math.sin(a) * 3.6), ['kwk'], { k: INK, w: '#dfe4ea' }) }
    s.limb([[13, 15], [11, 21]], 0.8, 'steel', { shade: 0 }); mitten(s, 11, 21)
  }
  if (pose === 'flask') {
    arm(s, [[15, 33], [6, 40], [17, 28]])
    s.disc(23, 21, 6, 6.4, 'tan', { shade: 2 }).limb([[27, 22], [31, 23]], 1.4, 'wood', { shade: 0 }).stamp(20, 18, ['kkkkkk', 'k....k', 'kkkkkk'], { k: tone('dark', 1) }); mitten(s, 17, 27)
  }
  if (pose === 'draw') {
    // Le fusil barre la poitrine, la bouche du canon vers Billy
    s.limb([[36, 41], [56, 34]], 3.4, 'wood', { shade: 2 }).limb([[2, 56], [38, 40]], 2, 'steel', { shade: 1 }).limb([[14, 53], [36, 43]], 0.8, 'wood', { shade: 0 }).disc(3, 56, 3.4, 3.8, 'black', { shade: 1 }).disc(2, 56, 1.4, 1.8, 'red', { shade: 0, ink: false })
    arm(s, [[15, 33], [12, 42], [20, 48]]); mitten(s, 21, 49); mitten(s, 44, 40)
  }
  return s
}

/** Son regard : la truffe d'ours, des lunettes de neige en bois, fendues, et le givre. */
function eyes(squint: boolean): Canvas {
  const s = new Sheet(96, 24)
  paint(s, (x, y) => {
    const fur = 5 + Math.round(2 * Math.sin(x / 2.3) + 1.5 * Math.sin(x / 5.1)), side = 10 + Math.round(1.5 * Math.sin(y / 1.7)), edge = Math.min(x, 95 - x)
    if (y < fur || edge < side) return (x * 3 + y * 5) % 11 < 2 ? '#c4cedb' : (x + y) % 6 === 0 ? tone('white', 0) : '#eef0f0'
    return y === fur || edge === side ? INK : tone('ebony', y < fur + 3 ? 2 : 1)
  })
  // Lunettes : un bandeau de bois et deux fentes
  s.spans([[9, 14, 81], [18, 14, 81]], 'wood', { shade: 2 }).spans([[17, 43, 52], [19, 44, 51]], 'ebony', { shade: 1 })
  for (let x = 16; x < 80; x += 5) s.px(x, 10 + (x % 7), tone('wood', 2)).px(x + 1, 10 + (x % 7), tone('wood', 2))
  for (const side of [0, 1]) {
    const at = (x: number) => (side ? 95 - x : x), open = squint ? 1 : 3
    for (let x = 20; x < 42; x++) for (let k = 0; k < open + 2; k++) {
      const edge = k === 0 || k === open + 1 || x === 20 || x === 41, pupil = x > 27 && x < 34
      s.px(at(x), 12 + (squint ? 1 : 0) + k, edge ? INK : pupil ? (k === 1 && x === (side ? 32 : 29) ? '#ffffff' : '#5ab4e8') : '#1c2430')
    }
    for (const [x, h] of [[24, 4], [31, 3], [38, 5]] as const) for (let k = 0; k < h; k++) s.px(at(x), 19 + k, k === h - 1 ? '#7ab8d8' : '#e4f6ff').px(at(x) + 1, 19 + k, k === h - 1 ? undefined : INK)
  }
  return s
}

/** Une botte de fourrure sur sa raquette. */
function boot(): Canvas {
  const s = new Sheet(72, 78)
  s.spans([[0, 16, 44], [30, 16, 43]], 'leather', { shade: 5 }).spans([[20, 14, 45], [50, 16, 41], [60, 14, 46], [66, 14, 58], [69, 14, 60]], 'white', { shade: 5 })
  for (let y = 24; y < 66; y += 4) for (let x = 17; x < 50; x += 5) if (s.get(x, y) === tone('white')) s.stamp(x, y, (x + y) % 2 ? ['l.', '.d'] : ['.d', 'd.'], { l: '#ffffff', d: '#b9c4d2' })
  for (const y of [34, 44, 54]) s.limb([[15, y], [42, y + 4]], 1.2, 'leather', { shade: 0 })
  s.spans([[70, 0, 71], [74, 2, 69]], 'wood', { shade: 2 })
  for (let x = 3; x < 69; x += 6) s.stamp(x, 71, ['kk.', '.kk'], { k: tone('wood', 2) })
  for (let x = 6; x < 68; x += 9) s.stamp(x, 74, ['kwk', '.k.'], { k: INK, w: tone('steel', 0) })
  return s
}
/** Étoile de glace, à la place de l'éperon. */
const spur = (): Canvas => paint(new Canvas(15, 15), (x, y) => {
  const [dx, dy] = [x - 7, y - 7], r = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) / Math.PI) * 3 + 6) % 1, ray = Math.min(a, 1 - a) * r
  return r < 1.6 ? '#ffffff' : r < 7.4 && ray < 0.62 ? (r > 5.6 ? '#9ad4f0' : '#e4f6ff') : Math.abs(r - 4.6) < 0.5 && ray < 1.3 ? '#9ad4f0' : null
})

/** Sa moufle sur le chien du fusil ; `tense` : le doigt sort et l'arme. */
function hand(tense: boolean): Canvas {
  const s = new Sheet(SHOT_W, SHOT_H)
  paint(s, (x, y) => (hash(x >> 1, y >> 1, 5) > 0.97 ? '#ffffff' : ['#7f9cb8', '#91adc6', '#a6bfd3', '#bdd1e0', '#d5e3ec'][Math.min(4, Math.floor(y / 24 + ((x + y) % 2) * 0.5))]!))
  s.spans([[0, 30, 127], [111, 16, 127]], 'white', { shade: 0 })
  for (let y = 4; y < 108; y += 5) for (let x = 24; x < 126; x += 6) if (s.get(x, y) === tone('white')) s.stamp(x + (y % 4), y, (x + y) % 2 ? ['l..', '.l.', '..d'] : ['..d', '.d.', 'l..'], { l: '#ffffff', d: '#b0bccb' })
  // Crosse, platine et canon en travers du cadre
  s.limb([[128, 40], [84, 58]], 11, 'wood', { shade: 5 }).limb([[-6, 92], [70, 62]], 5.6, 'steel', { shade: 3 }).limb([[0, 98], [66, 72]], 3, 'wood', { shade: 2 })
  s.spans([[52, 66, 92], [68, 62, 90]], 'steel', { shade: 3 }).disc(76, 60, 2, 2, 'dark', { shade: 0 })
  s.shape((x, y) => { const d = Math.hypot((x - 82) / 10, (y - 76) / 8); return d <= 1 && d >= 0.7 }, 'gold', { shade: 1 })
  s.limb(tense ? [[86, 52], [98, 40], [104, 42]] : [[84, 52], [84, 38], [78, 34]], 3, 'steel', { shade: 1 })
  // Manche de fourrure et moufle rouge
  s.limb([[127, 104], [108, 88]], 13, 'white', { shade: 4 }).limb([[112, 92], [104, 84]], 13, 'silver', { shade: 3 }).disc(96, 74, 13, 11, 'red', { shade: 4 })
  s.limb(tense ? [[90, 70], [98, 56], [102, 47]] : [[92, 68], [92, 54], [88, 46]], 4.6, 'red', { shade: 2 }).limb([[90, 78], [tense ? 80 : 84, 76]], 3.6, 'red', { shade: 1 })
  for (const [x, y] of [[92, 74], [98, 70], [102, 78], [95, 80]] as const) s.stamp(x, y, ['l.l', '.l.', 'l.l'], keys('white'))
  return s
}

/** La bourrasque qui le cache : des paquets de neige qui filent en travers, au bord troué. */
function gust(): Canvas {
  const size = 104, c = new Canvas(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot((x - 52) / 50, (y - 52) / 48), streak = hash((x + y * 2) >> 3, y >> 1, 5)
    const edge = 0.72 + hash(x >> 3, y >> 2, 9) * 0.26
    if (d > edge || (d > edge - 0.14 && (x + y) % 2)) { if (d < 1 && hash(x, y, 3) > 0.96) c.px(x, y, '#ffffff'); continue }
    c.px(x, y, streak > 0.72 ? '#ffffff' : streak < 0.2 ? '#cfdde8' : streak < 0.34 ? '#dfe9f0' : '#eff5f9')
  }
  return c
}

export const TRAPPER_ART: Record<string, () => Canvas> = {
  'fx.gust': gust,
  'legend.rockies': () => trapper('rest'), 'legend.rockies.trap': () => trapper('trap'), 'legend.rockies.flask': () => trapper('flask'),
  'legend.rockies.draw': () => trapper('draw'), 'legend.rockies.bare': () => trapper('bare'),
  'legend.rockies.hatOnly': () => { const s = new Sheet(72, 24); bear(s); return s },
  'legend.rockies.eyes': () => eyes(false), 'legend.rockies.squint': () => eyes(true),
  'legend.rockies.boot': boot, 'legend.rockies.spur': spur,
  'legend.rockies.hand': () => hand(false), 'legend.rockies.handTense': () => hand(true),
}
