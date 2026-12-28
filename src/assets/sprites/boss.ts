import { BOSS_LOOKS, BOSSES, KIDNAPPER_LOOKS, type BossLook } from '../../content/bosses'
import { bossGaze } from './gazes'
import { CINEMA_ART } from './cinema'
import { Canvas, INK } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Chefs de gang et ravisseurs (72 × 92) : une tête de plus que Billy, deux fois la carrure d'un bandit.
 * Cinq figures de l'Ouest, faites des mêmes pièces : chapeau, cache-poussière, ceinturon, bottes à éperons.
 */
const AXIS = 71

const GUN_DOWN = ['.........kkkkk', '........klllmk', '.......klkmmkk', '......kllmdmkk', '.....klmkmmdkk', '....klmk.kkkk.', '...klmk.......', '..klmk........', '.klmk.........', 'klmk..........', 'kkk...........']
const GUN_UP = ['.kkk..', 'kllmk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdkk', 'kllmmk', 'klkmkk', 'klkmkk', 'kllmdk', 'klmddk', '.kkkkk']

/** Main gauche en (11, 57), revolver pointé vers Billy. */
const aim = (s: Sheet, metal: Material, hand: Material = 'skin') => s.stamp(0, 57, GUN_DOWN, keys(metal)).disc(11, 57, 3, 2.8, hand, { shade: 1 }).stamp(9, 58, ['d.d.d'], keys(hand))
/** Main droite levée, en (63, 23). */
const fist = (s: Sheet, hand: Material = 'skin') => s.disc(63, 23, 3, 3.2, hand, { shade: 1 }).stamp(61, 22, ['dddd', '....', 'dddd'], keys(hand))
const raise = (s: Sheet, metal: Material, hand: Material = 'skin') => fist(s.stamp(60, 4, GUN_UP, keys(metal)), hand)

/** Dos du manteau et doublure, visibles entre les jambes. */
export const coatBack = (s: Sheet, cloth: Material, lining: Material) =>
  s.spans([[26, 14, 57], [44, 13, 58], [86, 8, 63]], cloth, { shade: 3 }).spans([[46, 19, 52], [86, 15, 56]], lining, { ink: false, shade: 6 })

/** Devants du manteau : revers, plis, et la poussière de la piste en bas. */
function coatFront(s: Sheet, cloth: Material, trim: Material = cloth) {
  s.both(AXIS, [[25, 26, 30], [28, 15, 26], [42, 15, 23], [56, 13, 21], [87, 6, 16]], cloth, { shade: 3 })
  s.stamp(23, 27, ['..lll', '.lll.', 'lll..', '.ll..', '..ll.', '..ll.', '..l..', '..l..', '.l...'], keys(trim)).stamp(43, 27, ['mdd..', '.mdd.', '..mdd', '..dd.', '.dd..', '.dd..', '..d..', '..d..', '...d.'], keys(trim))
  for (const [a, b] of [[17, 11], [20, 14]]) for (let y = 58; y < 84; y++) { const x = Math.round(a + ((b - a) * (y - 58)) / 26); s.px(x, y, tone(cloth, 2)).px(AXIS - x, y, tone(cloth, 2)) }
  for (let y = 74; y < 88; y++) for (let x = 5; x < 67; x++) if ([0, 1, 2].some((i) => tone(cloth, i as 0) === s.get(x, y)) && (x * 5 + y * 3) % 7 < (y - 73) / 3.4) s.px(x, y, tone('duster', y > 83 ? 0 : 1))
}

export function legs(s: Sheet, pants: Material, boots: Material, metal: Material) {
  s.both(AXIS, [[54, 22, 34], [64, 21, 33], [84, 21, 30]], pants, { shade: 3 })
  s.both(AXIS, [[69, 20, 32], [72, 21, 31], [83, 21, 30], [86, 17, 30], [88, 15, 30]], boots, { shade: 3 })
  // Coutures de bottes, éperons
  for (const x of [23, 41]) s.stamp(x, 72, ['..ll..', '.l..l.', 'l.ll.l', '.l..l.', '..ll..', '...l..', '...l..'], keys(boots))
  for (const x of [29, 40]) s.stamp(x - 1, 82, ['.l.', 'lkl', '.m.'], keys(metal))
  s.stamp(14, 89, ['kkkkkkkkkkkkkkkkk..........kkkkkkkkkkkkkkkkk'], { k: INK })
}

const arms = (s: Sheet, cloth: Material, cuff: Material) =>
  s.limb([[16, 32], [9, 43], [11, 53]], 4.2, cloth, { shade: 3 }).limb([[55, 32], [63, 41], [63, 32]], 4.2, cloth, { shade: 3 })
    .stamp(9, 41, ['..d', '.d.', 'd..'], keys(cloth)).stamp(60, 38, ['d..', '.d.', '..d'], keys(cloth))
    .spans([[51, 7, 15], [54, 7, 15]], cuff, { shade: 2 }).spans([[29, 59, 67], [32, 59, 67]], cuff, { shade: 2 })

/** Une cartouchière en travers : départ, longueur, pente. */
export function bullets(s: Sheet, x0: number, y0: number, length: number, slope: number, step = 1) {
  for (let i = 0; i < length; i++) {
    const [x, y, on] = [x0 + i * step, y0 + Math.round(i * slope), i % 3 !== 2]
    s.px(x, y - 1, INK).px(x, y, on ? tone('gold', 0) : tone('dark')).px(x, y + 1, on ? tone('gold') : tone('dark')).px(x, y + 2, tone('leather', on ? 1 : 2)).px(x, y + 3, INK)
  }
}

/** Ceinturon garni, boucle, et l'étui qui pend sur la cuisse. */
function gunbelt(s: Sheet, metal: Material) {
  s.spans([[51, 21, 50], [55, 21, 50]], 'leather', { shade: 2 })
  for (let x = 22; x < 50; x += 3) s.stamp(x, 52, ['l', 'm', 'm'], keys('gold'))
  s.stamp(31, 49, ['.kkkkkkkk.', 'kllllllmmk', 'klkkkkkkdk', 'klkmmmmkdk', 'klkmmmmkdk', 'klkkkkkkdk', 'kmmmdddddk', '.kkkkkkkk.'], keys(metal))
  s.spans([[56, 45, 51], [66, 46, 50]], 'leather', { shade: 1 }).stamp(46, 53, ['kkkk', 'kwwk', 'kwdk', 'kddk'], { k: INK, w: tone('wood', 0), d: tone('wood', 2) }).rect(46, 60, 5, 1, tone('dark')).limb([[48, 67], [49, 70]], 0.5, 'dark', { shade: 0 })
}

/** Chapeau de cow-boy : calotte pincée, ruban, bord qui remonte sur les côtés (`curl`). */
export function hat(s: Sheet, felt: Material, band: Material, { brim = 24, curl = 5, flat = false, worn = false } = {}) {
  s.spans(flat ? [[2, 29, 42], [9, 28, 43]] : [[0, 31, 40], [3, 29, 42], [9, 27, 44]], felt, { shade: 4 })
  if (flat) s.rect(30, 3, 11, 1, tone(felt, 2))
  else s.stamp(32, 0, ['kkdddkkk', '.ddddd..', '..ddd...', '...dd...', '...d....'], keys(felt)).stamp(29, 3, ['l', 'l', 'l'], keys(felt))
  s.shape((x, y) => y >= 7 && y <= 9 && x >= 28 && x <= 43, band, { shade: 3 })
  s.shape((x, y) => {
    const d = Math.abs(x - 35.5), k = Math.max(0, (d - 10) / (brim - 10)), top = Math.round(11 - k * k * curl)
    return d <= brim && y >= top && y <= top + (d > brim - 4 ? 1 : 2) && !(worn && ((x === 17 && y > top) || (x > 54 && x < 57 && y > top)))
  }, felt, { shade: 5 })
  // L'ombre du bord sur le front
  s.rect(29, 14, 14, 1, INK)
}

/** Visage large, dans l'ombre du chapeau. */
export function head(s: Sheet, skin: Material, hair: Material, eyes = '#fff2d8') {
  s.spans([[12, 28, 43], [20, 28, 43], [24, 30, 41]], skin, { shade: 3 })
  s.stamp(26, 15, ['kmm', 'kmd', 'kmd', '.kk'], keys(skin)).stamp(43, 15, ['mdk', 'mdk', 'ddk', 'kk.'], keys(skin)).rect(27, 13, 1, 3, tone(hair, 2)).rect(44, 13, 1, 3, tone(hair, 2))
  s.stamp(29, 15, ['dddddddddddddd', 'kkkkk....kkkkk', '.wwkd....dkww.', '..dd......dd..'], keys(skin, { w: eyes }))
  s.stamp(34, 16, ['ll..', '.lm.', 'llmd', 'lmmd', '.dd.'], keys(skin))
}

/** Foulard noué autour du cou. */
export const bandana = (s: Sheet, cloth: Material) => s.spans([[24, 27, 44], [27, 27, 44], [33, 34, 37]], cloth, { shade: 3 }).stamp(29, 25, ['l....l....d.', '.ll...l..d..', '...ll.l.d...', '.....ll.....'], keys(cloth))

/** Le Balafré : hors-la-loi en noir, cache-œil, cartouchières croisées, un colt dans chaque main. */
function outlaw(): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'black', 'dark'); legs(s, 'slate', 'dark', 'steel')
  s.spans([[24, 27, 44], [29, 19, 52], [44, 20, 51], [54, 21, 50]], 'cream', { shade: 3 })
  s.both(AXIS, [[27, 25, 31], [31, 21, 33], [54, 22, 35]], 'leather', { shade: 3 })
  for (const y of [38, 43, 48]) s.stamp(33, y, ['l..l'], keys('steel'))
  bullets(s, 23, 28, 26, 0.8); bullets(s, 48, 28, 26, 0.8, -1)
  gunbelt(s, 'steel'); coatFront(s, 'black', 'slate'); arms(s, 'black', 'leather'); aim(s, 'steel'); raise(s, 'steel')
  head(s, 'skin', 'black')
  s.stamp(36, 15, ['.kkkkkkk', '..kkkkkk', '..kkkkkk', '...kkkk.'], { k: '#1c181e' }).stamp(30, 18, ['p....', '.p...', '.pp..', '..p..'], { p: '#f6cdb0' })
  s.spans([[19, 27, 29], [21, 27, 44], [25, 29, 42], [28, 33, 38]], 'black', { shade: 3 }).stamp(29, 19, ['...kkkk.kkkk...', '.kkmlmmkmmmmkk.', 'klmk..kkk..kmmk', 'kk..kwwwwk...kk'], keys('black', { w: '#d9a07a' }))
  for (const [x, y] of [[31, 24], [35, 25], [39, 24], [33, 26]]) s.px(x, y, tone('grey', 1))
  // Cigare
  s.stamp(24, 22, ['.kkkkk', 'rommmk', '.kkkkk'], keys('leather', { r: '#ff7a2a', o: '#ffd24a' }))
  bandana(s, 'red')
  hat(s, 'black', 'leather')
  for (let x = 29; x < 43; x += 4) s.stamp(x, 7, ['.l.', 'lmd', '.d.'], keys('steel'))
  return s
}

/** Le Trappeur : colosse à barbe rousse, manteau de bison, winchester et canon scié. */
function trapper(): Canvas {
  const s = new Sheet(72, 92)
  // Winchester tenue droite, crosse vers le bas
  s.limb([[63, 1], [63, 20]], 1.2, 'steel', { shade: 1 }).limb([[65, 7], [65, 22]], 0.8, 'wood', { shade: 0 })
  coatBack(s, 'hair', 'worn'); legs(s, 'suede', 'dark', 'rust')
  for (let y = 57; y < 70; y += 2) s.stamp(18, y, ['kll', 'k.m'], keys('suede')).stamp(51, y, ['mdk', 'd.k'], keys('suede'))
  // Caleçon long rouge, bretelles, gros ventre
  s.spans([[24, 26, 45], [30, 17, 54], [44, 17, 54], [54, 20, 51]], 'red', { shade: 5 })
  for (let y = 30; y < 50; y += 5) s.stamp(35, y, ['w', 'd'], { w: tone('cream', 0), d: tone('red', 2) })
  s.both(AXIS, [[26, 25, 27], [52, 24, 26]], 'leather', { shade: 1 })
  s.stamp(23, 45, ['d..............d.......d', '.dd...........d.......d.', '...dddd....ddd.....ddd..'], keys('red'))
  gunbelt(s, 'gold')
  // Manteau de bison : la fourrure déborde
  s.both(AXIS, [[25, 25, 29], [28, 13, 25], [44, 12, 21], [58, 11, 20], [84, 7, 16]], 'hair', { shade: 3 })
  s.limb([[15, 33], [8, 44], [11, 53]], 5, 'hair', { shade: 3 }).limb([[56, 33], [63, 43], [63, 33]], 5, 'hair', { shade: 3 })
  for (let y = 28; y < 84; y += 3) for (let x = 5; x < 67; x += 3) { const [a, b] = [x + ((y * 2) % 3), y]; if (s.get(a, b) === tone('hair') && s.get(a + 1, b + 2) === tone('hair')) s.stamp(a, b, (x + y) % 2 ? ['l.', '.l', '.d'] : ['.d', 'd.', 'l.'], keys('hair', { l: '#8a5a38' })) }
  for (let i = 0; i < 10; i += 3) for (const x of [7 + i, 56 + i]) s.stamp(x, 84, ['mdk', 'mk.', 'k..'], keys('hair'))
  s.spans([[50, 5, 16], [54, 6, 16]], 'worn', { shade: 2 }).spans([[29, 58, 68], [33, 58, 68]], 'worn', { shade: 2 })
  // Canon scié pointé vers Billy
  s.limb([[14, 60], [3, 69]], 2.2, 'steel', { shade: 1 }).limb([[13, 60], [2, 69]], 0.4, 'dark', { shade: 0, ink: false }).limb([[14, 59], [19, 55]], 1.8, 'wood', { shade: 1 }).disc(12, 58, 3.6, 3.2, 'skin', { shade: 1 }).stamp(10, 59, ['d.d.d'], keys('skin'))
  s.disc(63, 23, 3.8, 3.8, 'skin', { shade: 1 }).stamp(60, 21, ['ddddd', '.....', 'ddddd', '.....', 'ddddd'], keys('skin')).limb([[64, 33], [66, 41]], 1.8, 'wood', { shade: 1 })
  // Tête, col de fourrure, barbe jusqu'à la poitrine
  for (const [x, y, r] of [[15, 30, 4.4], [20, 27, 4.6], [25, 25, 4]] as const) for (const cx of [x, AXIS - x]) s.disc(cx, y, r, r * 0.85, 'worn', { shade: 2 }).stamp(cx - 2, y - 2, ['l..', '.d.', 'l.d'], keys('worn'))
  head(s, 'skin', 'ginger')
  s.stamp(33, 18, ['.pp..', 'lppd.', '.pp..'], keys('skin', { p: '#dd8263' })).stamp(29, 15, ['mmmmm....mmmmm'], keys('ginger'))
  s.spans([[17, 26, 28], [20, 25, 46], [27, 25, 46], [35, 29, 42], [40, 34, 37]], 'ginger', { shade: 4 })
  s.stamp(28, 20, ['..lllllmmmmmmm..', '.lmmmmkkkkmmmmd.', 'lmm..kwwkwk..mmd'], keys('ginger', { w: '#f4ecd8' }))
  for (const [x, y] of [[28, 25], [32, 27], [37, 26], [41, 25], [31, 32], [36, 33], [40, 31]]) s.stamp(x, y, ['l.', 'l.', '.d', '.d'], keys('ginger'))
  hat(s, 'worn', 'dark', { brim: 21, curl: -1, worn: true })
  // Dents d'ours sur le ruban
  for (let x = 29; x < 43; x += 3) s.stamp(x, 8, ['w', 'w', 's'], { w: '#fff8ea', s: '#c8bca8' })
  return s
}

/** La Veuve : cache-poussière noir, chapeau plat, tresse rousse, jupe de cuir fendue, colts dorés. */
function widow(): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'black', 'purple'); legs(s, 'slate', 'dark', 'gold')
  // Jupe de cheval en cuir, fendue, à franges
  s.both(AXIS, [[53, 23, 35], [60, 19, 33], [76, 15, 27]], 'leather', { shade: 3 })
  for (let x = 14; x < 28; x += 2) s.stamp(x, 76, ['mk', 'mk', 'k.'], keys('leather')).stamp(AXIS - x - 1, 76, ['mk', 'dk', 'k.'], keys('leather'))
  for (let y = 58; y < 74; y += 4) s.px(Math.round(32 - (y - 58) * 0.36), y, tone('gold', 0)).px(AXIS - Math.round(32 - (y - 58) * 0.36), y, tone('gold'))
  // Chemisier, corset lacé
  s.spans([[24, 28, 43], [30, 21, 50], [38, 25, 46], [44, 26, 45]], 'cream', { shade: 3 })
  s.spans([[35, 24, 47], [44, 26, 45], [52, 24, 47]], 'purple', { shade: 3 })
  for (const x of [28, 42]) s.rect(x, 37, 1, 14, tone('purple', 2))
  for (let y = 37; y < 51; y += 3) s.stamp(33, y, ['l....l', '.l..l.', '..ll..'], keys('tan'))
  // Ceinturon porté bas sur la hanche
  bullets(s, 22, 51, 28, 0.22)
  s.spans([[58, 46, 52], [68, 47, 51]], 'dark', { shade: 1 }).stamp(47, 54, ['kkkk', 'kwwk', 'kwdk'], { k: INK, w: '#fff8ea', d: '#cfc2ac' })
  coatFront(s, 'black', 'purple'); arms(s, 'black', 'leather'); aim(s, 'gold', 'dark'); raise(s, 'gold', 'dark')
  // Visage
  s.spans([[12, 29, 42], [19, 29, 42], [22, 31, 40], [24, 33, 38]], 'skin', { shade: 2 })
  s.both(AXIS, [[12, 25, 29], [20, 24, 28], [27, 24, 28]], 'ginger', { shade: 1 })
  s.stamp(29, 14, ['.kkkk....kkkk.', 'k............k', 'kkkkk....kkkkk', '.wgk......kgw.', '..d........d..'], { k: INK, w: '#fff8ea', g: '#3f8a4a', d: tone('skin', 2) })
  s.stamp(35, 16, ['l.', 'l.', 'ld', 'dd'], keys('skin')).stamp(33, 21, ['rr.rr', 'RRRRR', '.rrr.'], { r: tone('red', 0), R: tone('red', 2) }).px(40, 20, INK)
  bandana(s, 'purple')
  // Tresse ramenée sur l'épaule
  for (let i = 0; i < 6; i++) s.disc(25 - (i > 3 ? 1 : 0), 28 + i * 3.4, 2.6 - i * 0.12, 2.2, 'ginger', { shade: 1 }).px(24, 28 + Math.round(i * 3.4), tone('ginger', 2))
  s.rect(22, 47, 4, 2, tone('red')).stamp(22, 49, ['lmd.', '.md.'], keys('ginger'))
  hat(s, 'black', 'purple', { flat: true, brim: 25, curl: 1 })
  s.stamp(39, 4, ['.rrr.', 'rRrRr', 'rrRrr', '.rrrg', '..ggg'], { r: tone('red', 0), R: tone('red', 2), g: tone('green') })
  return s
}

/** Le Colonel : déserteur de la cavalerie, tunique bleue, foulard jaune, gantelets et sabre. */
function colonel(): Canvas {
  const s = new Sheet(72, 92)
  s.limb([[62, 20], [63, 10], [68, 0]], 1.3, 'steel', { shade: 1 })
  coatBack(s, 'navy', 'gold'); legs(s, 'denim', 'black', 'gold')
  for (let y = 57; y < 69; y++) s.rect(22, y, 2, 1, tone('gold', 1)).rect(48, y, 2, 1, tone('gold', 2))
  // Tunique à deux rangs de boutons
  s.spans([[24, 26, 45], [30, 17, 54], [44, 18, 53], [54, 20, 51]], 'navy', { shade: 4 }).both(AXIS, [[54, 20, 33], [63, 17, 30]], 'navy', { shade: 3 })
  s.rect(35, 30, 1, 21, tone('navy', 2)).rect(36, 30, 1, 21, tone('navy', 0))
  for (let y = 33; y < 50; y += 5) for (const x of [29, 41]) s.stamp(x, y, ['lm', 'md'], keys('gold'))
  // Médaille gagnée aux cartes, baudrier
  for (let i = 0; i < 28; i++) s.rect(21 + i, 30 + Math.round(i * 0.75), 1, 3, tone('leather', i % 5 ? 1 : 0)).px(21 + i, 29 + Math.round(i * 0.75), INK).px(21 + i, 33 + Math.round(i * 0.75), INK)
  s.stamp(45, 34, ['rrr', 'rrr', '.y.', 'yyy', '.y.'], { r: tone('red'), y: tone('gold', 0) })
  gunbelt(s, 'gold')
  s.limb([[16, 33], [9, 43], [11, 53]], 4.4, 'navy', { shade: 3 }).limb([[55, 33], [63, 42], [63, 32]], 4.4, 'navy', { shade: 3 })
  // Épaulettes plates, galons de manche, gantelets à crispin
  s.both(AXIS, [[28, 14, 23], [31, 12, 22]], 'gold', { shade: 1 }).stamp(14, 29, ['mmmmmmm', 'mmmmmmm'], keys('navy')).stamp(51, 29, ['ddddddd', 'ddddddd'], keys('navy'))
  for (const [x, y] of [[6, 44], [6, 47]]) s.stamp(x, y, ['...l...', '..l.l..', '.l...l.'], keys('gold'))
  s.spans([[49, 5, 16], [55, 8, 14]], 'tan', { shade: 2 }).spans([[27, 60, 66], [33, 57, 68]], 'tan', { shade: 2 })
  aim(s, 'steel', 'tan'); s.disc(63, 20, 4.6, 1.4, 'gold', { shade: 1 }); fist(s, 'tan').limb([[67, 21], [67, 26]], 0.7, 'gold', { shade: 0 })
  head(s, 'skin', 'silver', '#e4f0ff')
  s.stamp(29, 15, ['llllm....llllm'], keys('silver'))
  // Moustache en guidon, barbiche, cheveux longs
  s.both(AXIS, [[13, 25, 27], [24, 24, 27]], 'silver', { shade: 1 })
  s.stamp(26, 20, ['....kkkkkkkkkkkk....', '.kkklllllmmllllmkkk.', 'klllllmmkkkkmmlllmmk', '.kkkkkk.dddd.kkkkkk.'], keys('silver')).stamp(33, 23, ['klllmk', 'kllmmk', '.klmk.', '.klmk.', '..kk..'], keys('silver'))
  s.spans([[25, 28, 32], [30, 30, 34]], 'gold', { shade: 1 }).spans([[25, 39, 43], [30, 37, 41]], 'gold', { shade: 1 }).stamp(34, 29, ['kkkk', 'klmk', 'kmdk', 'klkmk', 'kmkdk', '.k.k.'], keys('gold'))
  s.stamp(33, 24, ['klllmk', 'kllmmk', '.klmk.', '..kk..'], keys('silver'))
  // Chapeau de campagne, cordon et sabres croisés
  hat(s, 'black', 'gold', { brim: 24, curl: 4 })
  s.stamp(32, 2, ['y.....y', '.y...y.', '..y.y..', '...y...', '..y.y..', 'yy...yy'], { y: tone('gold', 0) }).stamp(43, 10, ['y..', 'yy.', '.yy'], { y: tone('gold', 0) })
  return s
}

/** Le Prêcheur : longue redingote noire, col blanc, regard creux, une bible dans une main, un colt dans l'autre. */
function preacher(): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'rags', 'black'); legs(s, 'black', 'dark', 'steel')
  // Redingote boutonnée jusqu'en bas
  s.spans([[25, 26, 45], [30, 19, 52], [46, 21, 50], [60, 19, 52], [72, 17, 54]], 'black', { shade: 4 }).spans([[62, 35, 36], [73, 32, 39]], 'dark', { ink: false, shade: 0 })
  for (let y = 33; y < 60; y += 4) s.stamp(35, y, ['lm'], keys('grey'))
  s.stamp(26, 27, ['l.........', '.l........', '..l.......', '...l......', '....l.....', '.....l....', '......l...', '.......l..'], keys('slate')).stamp(37, 27, ['.........d', '........d.', '.......d..', '......d...', '.....d....', '....d.....', '...d......', '..d.......'], keys('slate'))
  // Croix d'argent au bout d'une chaîne
  for (const [x, y] of [[29, 30], [30, 32], [31, 34], [32, 36], [42, 30], [41, 32], [40, 34], [39, 36]]) s.px(x, y, tone('steel', 0))
  s.stamp(32, 37, ['..kkkk..', '..kllk..', 'kkkllkkk', 'klllmmmk', 'kkklmkkk', '..klmk..', '..klmk..', '..klmk..', '..kkkk..'], keys('steel'))
  gunbelt(s, 'steel'); coatFront(s, 'rags', 'rags'); arms(s, 'rags', 'black')
  aim(s, 'steel', 'pale')
  // Bible levée
  s.stamp(56, 5, ['kkkkkkkkkkkkkk.', 'klmmmmmmmmmmdpk', 'klmmmmyymmmmdpk', 'klmmmmyymmmmdpk', 'klmmyyyyyymmdpk', 'klmmyyyyyymmdpk', 'klmmmmyymmmmdpk', 'klmmmmyymmmmdpk', 'klmmmmyymmmmdpk', 'klmmmmyymmmmdpk', 'klmmmmmmmmmmdpk', 'klmmmmmmmmmmdpk', 'kddddddddddddpk', '.kppppppppppppk', '..kkkkkkkkkkkk.'], keys('leather', { y: tone('gold', 0), p: tone('paper', 0) }))
  fist(s, 'pale')
  // Visage creusé, longs cheveux gris
  s.both(AXIS, [[12, 25, 29], [24, 23, 28], [34, 21, 26], [38, 22, 24]], 'silver', { shade: 1 })
  for (const x of [24, 46]) for (let y = 16; y < 34; y += 5) s.stamp(x, y, ['d', 'd', 'd'], keys('silver'))
  s.spans([[12, 29, 42], [19, 29, 42], [23, 31, 40], [26, 32, 39]], 'pale', { shade: 2 })
  s.stamp(29, 14, ['kkkkk....kkkkk', 'dkkkkd..dkkkkd', 'dkwbkd..dkbwkd', '.dkkd....dkkd.', '..dd......dd..', '..............', '.dd........dd.', '..dd......dd..'], keys('pale', { w: '#fff8ea', b: '#5f9ac0' }))
  s.stamp(34, 16, ['.l..', '.ll.', '.lm.', 'llmd', '.dd.'], keys('pale')).stamp(32, 22, ['.kkkkkk.', '...dd...'], keys('pale'))
  for (const [x, y] of [[32, 24], [34, 25], [36, 24], [38, 25], [35, 23], [39, 24]]) s.px(x, y, tone('grey', 1))
  s.spans([[27, 30, 41], [29, 30, 41]], 'black', { shade: 2 }).stamp(33, 27, ['wwwwww', 'wwwwww', 'ssssss'], { w: '#fffdf4', s: '#cfc8ba' })
  hat(s, 'black', 'dark', { flat: true, brim: 27, curl: 0 })
  return s
}

export const BOSS_ART: Record<BossLook, () => Canvas> = { outlaw, trapper, widow, colonel, preacher }

/** Matières remplacées pour distinguer deux personnages de même allure. */
type Swap = Partial<Record<Material, Material>>
const COLORS: Record<string, Swap> = {
  cole: { black: 'brown', red: 'blue', slate: 'denim', leather: 'dark' }, sancho: { black: 'dark', red: 'green', leather: 'worn', skin: 'tawny', cream: 'red' },
  grosJim: { ginger: 'black', red: 'denim', hair: 'rags', skin: 'ebony', suede: 'olive' },
  bigBertha: { purple: 'red', ginger: 'blond', black: 'brown' }, dirtyDora: { purple: 'green', ginger: 'black', black: 'worn', skin: 'tawny' }, calicoKate: { purple: 'blue', ginger: 'silver', black: 'navy' },
  colonelCustard: { navy: 'olive', silver: 'blond', denim: 'tan' }, paleSam: { rags: 'dark', silver: 'black', leather: 'red' },
  papyPepite: { red: 'olive', ginger: 'silver', suede: 'brown' }, rosieLasso: { red: 'orange', black: 'suede', slate: 'brown' }, mortimerLapelle: { rags: 'slate', leather: 'purple' },
  dynamiteDan: { purple: 'orange', ginger: 'black', black: 'dark' }, mabelBricABrac: { navy: 'slate', silver: 'ginger', denim: 'grey' }, hankSansFrein: { red: 'cream', ginger: 'blond', hair: 'dark' },
  ebenezerGrosSous: { purple: 'green', black: 'slate', ginger: 'silver' }, gedeonBourde: { red: 'gold', black: 'worn', skin: 'tawny' }, baronVapeur: { red: 'navy', hair: 'black', ginger: 'hair' },
  dollyPointBarre: { navy: 'purple', denim: 'slate', silver: 'hair' }, eusebeBoum: { rags: 'navy', silver: 'ginger', leather: 'blue' }, gretaGravier: { red: 'worn', black: 'olive', slate: 'tan' },
  gunsmith: { navy: 'red', denim: 'white', silver: 'black' }, sharpshooter: { rags: 'olive', silver: 'blond', pale: 'skin' }, mayor: { navy: 'green', silver: 'black', denim: 'tan', skin: 'tawny' }, bountyHunter: { purple: 'navy', ginger: 'hair', black: 'leather', leather: 'dark' },
}

/** Son retour, en légende (GDD §6.8) : long manteau noir, armes et boucles en or. Le reste garde ses couleurs à lui. */
const GRAND: Record<BossLook, Swap> = {
  outlaw: { black: 'black', steel: 'gold', slate: 'dark' }, trapper: { hair: 'black', worn: 'dark', steel: 'gold', rust: 'gold' }, widow: { black: 'black', leather: 'black', slate: 'dark' },
  colonel: { navy: 'black', steel: 'gold', black: 'dark' }, preacher: { rags: 'black', black: 'red', steel: 'gold', slate: 'orange' },
}

function recolor(from: Canvas, swap: Swap): Canvas {
  const colors = new Map(Object.entries(swap).flatMap(([a, b]) => ([0, 1, 2] as const).map((i) => [tone(a as Material, i), tone(b, i)] as const)))
  const to = new Canvas(from.width, from.height)
  from.cells.forEach((c, i) => { if (c) to.cells[i] = colors.get(c) ?? c })
  return to
}

/** Chaque chef de gang, et chaque premier ravisseur (par identifiant d'allié). */
const CAST = [...BOSSES.map((b) => [b.id, b.look] as const), ...Object.entries(KIDNAPPER_LOOKS)]
export const BOSS_CAST: Record<string, () => Canvas> = Object.fromEntries(CAST.map(([id, look]) => [id, () => recolor(BOSS_ART[look](), COLORS[id] ?? {})]))
export const GRAND_CAST: Record<string, () => Canvas> = Object.fromEntries(Object.entries(KIDNAPPER_LOOKS).map(([id, look]) => [`${id}.grand`, () => recolor(BOSS_ART[look](), { ...COLORS[id], ...GRAND[look] })]))
/** Ses gros plans avant le grand duel : bottes et gants noirs, éperons d'or ; son regard, lui, n'a pas changé. */
const CLOSE_UP: Swap = { dark: 'black', worn: 'slate', steel: 'gold', leather: 'gold' }, GLOVE: Swap = { rust: 'black', slate: 'dark', cream: 'black', white: 'slate', tawny: 'leather', pale: 'suede', steel: 'gold', dark: 'black' }
for (const [id, look] of Object.entries(KIDNAPPER_LOOKS)) {
  for (const part of ['boot', 'spur']) GRAND_CAST[`${id}.grand.${part}`] = () => recolor(CINEMA_ART[`legend.canyon.${part}`](), CLOSE_UP)
  for (const part of ['hand', 'handTense']) GRAND_CAST[`${id}.grand.${part}`] = () => recolor(CINEMA_ART[`legend.canyon.${part}`](), GLOVE)
  for (const squint of [false, true]) GRAND_CAST[`${id}.grand.${squint ? 'squint' : 'eyes'}`] = () => recolor(bossGaze(look, squint), COLORS[id] ?? {})
}

/** Le regard de chacun, yeux ouverts puis plissés (`<id>.eyes`, `<id>.squint`), pour le face-à-face avant un duel. */
export const BOSS_GAZES: Record<string, () => Canvas> = Object.fromEntries(
  [...BOSS_LOOKS.map((look) => [look, look] as const), ...CAST].flatMap(([id, look]) =>
    [false, true].map((squint) => [`${id}.${squint ? 'squint' : 'eyes'}`, () => recolor(bossGaze(look, squint), COLORS[id] ?? {})] as const)),
)
