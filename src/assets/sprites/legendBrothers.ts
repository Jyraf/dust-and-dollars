import { hat, head } from './boss'
import { Canvas, INK } from './canvas'
import { dusk, paint, SHOT_H, SHOT_W } from './cinema'
import { GUN } from './legends'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * La Fratrie, légende des Grandes Plaines (GDD §9.11) : Primo le grand maigre, Secundo le gros farceur, Tertio le petit dernier.
 * Mêmes cheveux roux et même chemise à carreaux : seules la taille et la moustache changent.
 */
type Pose = 'rest' | 'draw' | 'bare'
type Brother = 'tall' | 'wide' | 'small'
const CLOTH: Record<Brother, readonly [Material, Material]> = { tall: ['blue', 'denim'], wide: ['red', 'rust'], small: ['green', 'olive'] }
/** Descente de la tête : le petit dernier arrive à la ceinture de son frère. */
const DROP: Record<Brother, number> = { tall: 0, wide: 13, small: 41 }

const checks = (who: Brother) => (x: number, y: number): Material => { const [a, b] = CLOTH[who], n = ((x >> 2) % 2) + ((y >> 2) % 2); return n === 0 ? 'cream' : n === 1 ? a : b }
const fist = (s: Sheet, x: number, y: number) => s.disc(x, y, 3, 3.2, 'skin', { shade: 1 }).stamp(x - 2, y + 1, ['d.d.d'], keys('skin'))

function cap(s: Sheet, who: Brother) {
  if (who === 'tall') { hat(s, 'dark', 'gold', { brim: 19, curl: 3 }); s.limb([[43, 8], [51, 1]], 1, 'red', { shade: 0 }) }
  if (who === 'wide') {
    // Melon trop petit, posé de travers
    s.shape((x, y) => y <= 10 && ((x - 38) / 9) ** 2 + ((y - 10) / 9) ** 2 <= 1, 'dark', { shade: 3 }).spans([[8, 29, 47], [9, 29, 47]], 'orange', { shade: 2 }).spans([[10, 25, 51], [12, 26, 50]], 'dark', { shade: 4 }).stamp(33, 4, ['ll', 'l'], keys('dark'))
    s.rect(29, 14, 14, 1, INK)
  }
  // Le chapeau de papa : il lui tombe sur les yeux
  if (who === 'small') { const big = new Sheet(72, 24); hat(big, 'straw', 'red', { brim: 28, curl: 1, worn: true }); s.paste(0, 3, big).spans([[14, 27, 44], [16, 27, 44]], 'straw', { shade: 3 }) }
}

/** Tête, cheveux et moustache : le grand porte une barbe, le petit s'est dessiné trois poils. */
function face(who: Brother, pose: Pose): Sheet {
  const s = new Sheet(72, 60)
  head(s, 'skin', 'ginger')
  s.both(71, [[13, 24, 27], [22, 24, 27]], 'ginger', { shade: 1 })
  if (who === 'tall') {
    s.spans([[19, 26, 28], [21, 26, 45], [28, 27, 44], [40, 31, 41], [48, 35, 37]], 'ginger', { shade: 4 }).stamp(30, 20, ['..llll.mmm..', '.lmmkkkkkmmd'], keys('ginger'))
    for (const [x, y] of [[30, 27], [35, 30], [40, 28], [34, 36], [38, 38]] as const) s.stamp(x, y, ['l.', 'l.', '.d', '.d'], keys('ginger'))
  }
  if (who === 'wide') {
    // Grosses joues rouges, bacchantes en guidon, et un sourire à trous
    s.disc(28, 21, 3, 2.6, 'pink', { shade: 0, ink: false }).disc(43, 21, 3, 2.6, 'pink', { shade: 0, ink: false }).spans([[24, 28, 43], [28, 30, 41]], 'skin', { shade: 3 })
    s.stamp(24, 17, ['kk..................kk', 'klk....kkkkkkkk....klk', '.klkkkkllmmllmmkkkkmk.', '..kllmmmmkkkkmmmmmmk..', '...kkkkkk....kkkkkk...'], keys('ginger')).stamp(31, 23, ['kkkkkkkkkk', 'kwwkwwwkwk', '.kkkkkkkk.'], { k: INK, w: '#fff8ea' })
  }
  if (who === 'small') {
    s.stamp(31, 21, ['..kk..kk..', '.k..kk..k.'], { k: tone('dark', 1) }).stamp(34, 24, ['kkkk'], { k: INK })
    for (const [x, y] of [[30, 19], [32, 20], [40, 19], [42, 20]] as const) s.px(x, y, tone('ginger', 1))
  }
  if (pose === 'bare') s.spans([[6, 31, 40], [8, 28, 43], [14, 27, 44]], 'ginger', { shade: 3 }).stamp(33, 2, ['..l...', 'l.m.l.', 'mlmml.', 'mmmmmm'], keys('ginger')).rect(29, 14, 14, 1, INK)
  else cap(s, who)
  return s
}

/** Le revolver du petit dernier est plus long que son bras. */
const gun = (s: Sheet, x: number, y: number, metal: Material) => s.stamp(x, y, GUN, keys(metal, { w: tone('wood', 1) }))
const holster = (s: Sheet, x: number, y: number, full: boolean) => { s.spans([[y, x, x + 7], [y + 11, x + 1, x + 6]], 'leather', { shade: 2 }); if (full) s.stamp(x, y - 6, ['.kkkk.', 'kwwddk', 'kwwddk', 'kwdddk', '.kkkk.'], keys('wood', { w: tone('wood', 0) })) }

export function brother(who: Brother, pose: Pose): Canvas {
  const s = new Sheet(72, 92), tint = checks(who), armed = pose === 'draw'
  if (who === 'tall') {
    s.both(71, [[52, 25, 34], [84, 24, 32]], 'denim', { shade: 3 }).both(71, [[72, 23, 32], [86, 19, 32], [88, 17, 32]], 'dark', { shade: 3 })
    s.spans([[24, 28, 43], [28, 20, 51], [46, 23, 48], [55, 23, 48]], CLOTH.tall[0], { shade: 3, tint })
    s.both(71, [[25, 28, 30], [54, 27, 29]], 'leather', { shade: 1 }).spans([[52, 22, 49], [56, 22, 49]], 'leather', { shade: 2 }).stamp(32, 51, ['kkkkkkkk', 'kllllmmk', 'klkkkkdk', 'klkkkkdk', 'kmmdddkk', 'kkkkkkkk'], keys('gold'))
    holster(s, 17, 57, !armed)
    s.limb([[51, 31], [57, 44], [55, 57]], 3, CLOTH.tall[0], { shade: 1, tint }); fist(s, 55, 61)
    if (armed) { s.limb([[21, 31], [10, 37], [16, 46]], 3, CLOTH.tall[0], { shade: 1, tint }); gun(s, 0, 44, 'steel'); fist(s, 17, 50) }
    else { s.limb([[20, 31], [13, 43], [13, 54]], 3, CLOTH.tall[0], { shade: 1, tint }); fist(s, 13, 58) }
  }
  if (who === 'wide') {
    s.both(71, [[70, 18, 34], [84, 20, 32]], 'denim', { shade: 3 }).both(71, [[79, 18, 32], [86, 15, 32], [88, 13, 32]], 'dark', { shade: 3 })
    s.spans([[37, 24, 47], [42, 12, 59], [54, 6, 65], [64, 6, 65], [70, 10, 61]], CLOTH.wide[0], { shade: 5, tint })
    // Le ventre dépasse sous la chemise
    s.spans([[65, 12, 59], [70, 16, 55], [73, 24, 47]], 'skin', { shade: 4 }).stamp(34, 68, ['kk', 'dk'], keys('skin'))
    s.both(71, [[38, 23, 26], [64, 19, 22]], 'leather', { shade: 1 })
    for (const y of [44, 50, 56]) s.stamp(35, y, ['kk', 'wk'], { k: INK, w: '#fff8ea' })
    s.spans([[72, 14, 57], [75, 15, 56]], 'leather', { shade: 2 }).stamp(32, 71, ['kkkkkkkk', 'kllllmmk', 'klkkkkdk', 'kmmmdddk', 'kkkkkkkk'], keys('gold'))
    holster(s, 9, 74, !armed)
    s.limb([[59, 45], [66, 56], [60, 66]], 4.4, CLOTH.wide[0], { shade: 2, tint }); fist(s, 57, 69)
    if (armed) { s.limb([[14, 45], [5, 52], [14, 59]], 4.4, CLOTH.wide[0], { shade: 2, tint }); gun(s, 0, 56, 'grey'); fist(s, 17, 62) }
    else { s.limb([[12, 45], [5, 56], [7, 64]], 4.4, CLOTH.wide[0], { shade: 2, tint }); fist(s, 8, 69) }
  }
  if (who === 'small') {
    s.both(71, [[78, 28, 34], [86, 28, 34]], 'denim', { shade: 2 }).both(71, [[84, 26, 34], [88, 23, 34]], 'dark', { shade: 2 })
    // Salopette, une bretelle qui tombe
    s.spans([[64, 29, 42], [67, 24, 47], [79, 25, 46]], CLOTH.small[0], { shade: 3, tint }).spans([[71, 28, 43], [81, 26, 45]], 'denim', { shade: 3 }).limb([[30, 71], [28, 65]], 0.9, 'denim', { shade: 0 }).stamp(33, 73, ['kkkkk', 'klmmk', 'kmmdk', '.kkk.'], keys('denim')).px(30, 72, tone('gold', 0)).px(41, 72, tone('gold', 0))
    holster(s, 19, 78, !armed)
    s.limb([[46, 68], [51, 74], [49, 78]], 2.6, CLOTH.small[0], { shade: 1, tint }); fist(s, 49, 81)
    if (armed) { s.limb([[25, 68], [16, 70], [19, 72]], 2.6, CLOTH.small[0], { shade: 1, tint }); gun(s, 2, 67, 'gold'); fist(s, 19, 73) }
    else { s.limb([[25, 68], [19, 73], [18, 75]], 2.6, CLOTH.small[0], { shade: 1, tint }); fist(s, 17, 78) }
  }
  return s.paste(0, DROP[who], face(who, pose))
}

/** Les trois ensemble, du plus grand au plus petit. */
function family(): Canvas {
  const s = new Canvas(140, 92)
  return s.paste(68, 0, brother('small', 'rest')).paste(-6, 0, brother('tall', 'rest')).paste(32, 0, brother('wide', 'rest'))
}

/** Trois paires d'yeux côte à côte : l'aîné s'ennuie, le farceur louche, le petit regarde par-dessous son chapeau. */
function eyes(squint: boolean): Canvas {
  const s = new Sheet(96, 24)
  for (const [i, felt] of (['dark', 'dark', 'straw'] as const).entries()) {
    const x0 = i * 32, brim = i === 2 ? 9 : 4
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
      const side = Math.min(x, 31 - x)
      s.px(x0 + x, y, y < brim - 1 ? tone(felt, y ? 1 : 0) : y === brim - 1 ? INK : side < 3 ? tone('ginger', (x + y) % 3 === 0 ? 0 : 1) : side === 3 ? INK : tone('skin', y < brim + 2 || (y < brim + 4 && (x + y) % 2) ? 2 : 1))
    }
    for (const side of [0, 1]) {
      const at = (x: number) => x0 + (side ? 31 - x : x), low = i === 0 ? 1 : 0, top = i === 2 ? 11 : 10
      const open = squint ? 1 : i === 0 ? 2 : i === 1 ? 4 : 3
      // Sourcils : las, bondissants, puis tout petits
      if (i < 2) for (let x = 6; x < 14; x++) for (let k = 0; k < 3; k++) s.px(at(x), (i ? 5 + (squint ? 2 : 0) + (x < 9 ? 1 : 0) : 7 - (x > 10 ? 1 : 0)) + k, k === 2 ? INK : tone('ginger', k ? 1 : 0))
      for (let x = 6; x < 14; x++) for (let k = 0; k < open + 2; k++) {
        const edge = k === 0 || k === open + 1 || x === 6 || x === 13
        // Le farceur louche ; les deux autres regardent droit devant
        const p = i === 1 ? x > 9 : x > 7 && x < 12
        s.px(at(x), top + low + k, edge ? INK : p ? (k === 1 && x === (side ? 11 : 9) ? '#fffbe6' : ['#4a6a48', '#38507a', '#7a4a22'][i]!) : '#f4ecd8')
      }
    }
    // Nez, puis taches de rousseur du petit dernier
    s.rect(x0 + 15, 13, 2, 7, tone('skin', 0)).rect(x0 + 17, 14, 1, 6, tone('skin', 2)).rect(x0 + 14, 20, 4, 1, tone('skin', 2))
    if (i === 2) for (const [x, y] of [[8, 19], [11, 20], [9, 21], [21, 20], [23, 19], [22, 22]] as const) s.px(x0 + x, y, tone('ginger', 1))
    if (i === 1) s.disc(x0 + 8, 21, 3.4, 2.4, 'pink', { shade: 0, ink: false }).disc(x0 + 24, 21, 3.4, 2.4, 'pink', { shade: 0, ink: false })
    if (i) for (let y = 0; y < 24; y++) s.px(x0 - 1, y, '#000000').px(x0, y, '#000000')
  }
  return s
}

/** La même botte pour tous, passée de l'aîné au benjamin : le gros orteil est sorti. */
function boot(): Canvas {
  const s = new Sheet(72, 78)
  s.spans([[0, 14, 44], [22, 15, 43], [26, 13, 46]], 'denim', { shade: 5 })
  s.spans([[22, 13, 43], [46, 15, 40], [58, 13, 46], [64, 12, 60], [70, 12, 66]], 'leather', { shade: 5 })
  s.spans([[70, 12, 68], [73, 12, 68]], 'black', { shade: 2 }).spans([[73, 12, 24], [77, 13, 23]], 'black', { shade: 2 })
  // Pièces cousues, trou et orteil
  s.spans([[32, 20, 32], [43, 20, 32]], 'red', { shade: 1, tint: checks('wide') })
  for (const x of [18, 34]) for (let y = 33; y < 44; y += 3) s.px(x, y, tone('cream', 0))
  s.disc(60, 66, 6, 4.6, 'dark', { shade: 0 }).disc(62, 66, 4.6, 3.6, 'skin', { shade: 2 }).stamp(63, 63, ['ww', 'ww'], { w: '#f6e2cc' })
  s.limb([[8, 60], [44, 58]], 1.4, 'steel', { shade: 1 }).disc(28, 59, 3, 3, 'gold', { shade: 1 })
  return s
}
const spur = (): Canvas => new Sheet(15, 15).shape((x, y) => {
  const [dx, dy] = [x - 7, y - 7], r = Math.hypot(dx, dy)
  return r < 3 + 3.8 * Math.max(0, Math.cos(Math.atan2(dy, dx) * 5))
}, 'steel', { shade: 1 }).px(7, 7, INK)

/** Trois mains au-dessus de trois étuis, à trois hauteurs. */
function hands(tense: boolean): Canvas {
  const s = new Sheet(SHOT_W, SHOT_H)
  paint(s, (x, y) => dusk(x, y + 10, 128))
  for (const [i, who] of (['tall', 'wide', 'small'] as const).entries()) {
    const x0 = i * 43, y0 = [14, 26, 52][i]!, wide = [8, 0, 10][i]!, tint = checks(who)
    s.spans([[y0 + 24, x0 + wide, x0 + 42 - wide / 2], [111, x0 + wide + 1, x0 + 41 - wide / 2]], 'denim', { shade: 4 })
    s.spans([[Math.max(0, y0 - 40), x0 + wide, x0 + 42 - wide / 2], [y0 + 18, x0 + wide, x0 + 42 - wide / 2]], CLOTH[who][0], { shade: 4, tint: (x, y) => tint(x >> 1, y >> 1) })
    s.spans([[y0 + 18, x0 + wide - 1, x0 + 43 - wide / 2], [y0 + 25, x0 + wide - 1, x0 + 43 - wide / 2]], 'leather', { shade: 2 })
    s.spans([[y0 + 32, x0 + 14, x0 + 31], [y0 + 58, x0 + 17, x0 + 29]], 'dark', { shade: 3 })
    s.limb([[x0 + 24, y0 + 35], [x0 + 21, y0 + 26], [x0 + 15, y0 + 25]], 3.2, i === 2 ? 'gold' : 'wood', { shade: 2 })
    // La main plane, les doigts s'écartent
    s.limb([[x0 - 4, y0 - 12], [x0 + 5, y0 + 8]], 6, CLOTH[who][0], { shade: 2, tint: (x, y) => tint(x >> 1, y >> 1) }).disc(x0 + 10, y0 + 16, 6.4, 5.6, 'skin', { shade: 2 })
    const reach = tense ? [[24, 9], [27, 16], [23, 23]] : [[21, 14], [22, 19], [19, 24]]
    for (const [k, [x, y]] of reach.entries()) s.limb([[x0 + 13, y0 + 13 + k * 3], [x0 + x!, y0 + y!]], 2, 'skin', { shade: 1 })
  }
  for (const x of [42, 85]) s.rect(x, 0, 2, SHOT_H, '#000000')
  return s
}

const capOnly = (who: Brother) => (): Canvas => { const s = new Sheet(72, 24); cap(s, who); return new Canvas(72, 24 + DROP[who]).paste(0, DROP[who], s) }

export const BROTHERS_ART: Record<string, () => Canvas> = {
  'legend.plains': family,
  ...Object.fromEntries((['tall', 'wide', 'small'] as const).flatMap((who) => [
    [`legend.plains.${who}`, () => brother(who, 'rest')], [`legend.plains.${who}.draw`, () => brother(who, 'draw')],
    [`legend.plains.${who}.bare`, () => brother(who, 'bare')], [`legend.plains.${who}.hatOnly`, capOnly(who)],
  ])),
  'legend.plains.eyes': () => eyes(false), 'legend.plains.squint': () => eyes(true),
  'legend.plains.boot': boot, 'legend.plains.spur': spur,
  'legend.plains.hand': () => hands(false), 'legend.plains.handTense': () => hands(true),
}
