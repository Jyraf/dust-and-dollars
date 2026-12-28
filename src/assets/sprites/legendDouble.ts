import type { BillyLayer } from './billy'
import { BELTS, BOOTS, HATS, PANTS, SCARVES, VESTS } from './billy'
import { bandana, bullets, coatBack, hat, head, legs } from './boss'
import { clamp, INK, mix, rgb, toHex, Canvas, type Rgb } from './canvas'
import type { CostumeId } from './costumes'
import { GUN } from './legends'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Ton double, légende du Pacifique (GDD §9.11) : toi, vu de face, dans ta tenue, passé au crépuscule, les yeux rouges.
 * Billy et ses skins sont dessinés de dos ; ici tout est redessiné de face, avec les pièces des autres légendes.
 */
export type DoublePose = 'rest' | 'spin' | 'tip' | 'draw' | 'bare'
/** Rouge des yeux : la seule couleur que le crépuscule ne touche pas. */
const EYE = '#ff5a4a'
const AXIS = 71

const DUSK: readonly Rgb[] = ['#160c22', '#38215a', '#6a4696', '#a98ad0', '#efe0ff'].map(rgb)
export function shade(canvas: Canvas): Canvas {
  const out = new Canvas(canvas.width, canvas.height)
  canvas.cells.forEach((color, n) => {
    if (!color) return
    const [r, g, b] = rgb(color), light = clamp(((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 1.28) * (DUSK.length - 1), i = Math.min(DUSK.length - 2, Math.floor(light))
    out.cells[n] = toHex(mix(DUSK[i]!, DUSK[i + 1]!, light - i))
  })
  return out
}
/** Des yeux qui luisent, dans la bande où sont les yeux de ce dessin. */
export function glow(canvas: Canvas, source: Canvas, white: readonly string[], top = 0, bottom = Infinity): Canvas {
  source.cells.forEach((c, n) => { const y = Math.floor(n / source.width); if (c && white.includes(c) && y >= top && y <= bottom) canvas.cells[n] = EYE })
  return canvas
}

interface Outfit {
  sleeve: Material
  cuff?: Material
  hand?: Material
  tint?: (x: number, y: number) => Material
  /** Hauteur prise sur les jambes pour ce qui dépasse de la tête. */
  rise?: number
  /** L'étui se voit-il sur la cuisse ? */
  holster?: boolean
  /** Le corps, sans les bras. */
  body: (s: Sheet) => void
  /** Le visage, à la hauteur habituelle. */
  face: (s: Sheet) => void
  /** Ce qui s'envole à la dernière balle ; `r` vaut `rise`. */
  top: (s: Sheet, r: number) => void
  /** Dessous le chapeau. */
  scalp?: Material
  finish?: (s: Sheet) => void
}

const torso = (s: Sheet, cloth: Material, tint?: Outfit['tint']) => s.spans([[24, 27, 44], [29, 18, 53], [44, 20, 51], [56, 21, 50]], cloth, { shade: 4, tint })
/** Deux pans ouverts : gilet ou veste. */
const flaps = (s: Sheet, cloth: Material, inner = 30, hem = 56) => s.both(AXIS, [[25, 25, 30], [29, 18, inner + 1], [44, 20, inner], [hem, 19, inner - 1]], cloth, { shade: 3 })
const longCoat = (s: Sheet, cloth: Material, hem = 84) => s.both(AXIS, [[25, 25, 30], [29, 15, 28], [44, 15, 25], [58, 13, 23], [hem, 7, 18]], cloth, { shade: 3 })
const strap = (s: Sheet, leather: Material, metal: Material) => s.spans([[51, 20, 51], [55, 20, 51]], leather, { shade: 2 }).stamp(31, 50, ['.kkkkkkkk.', 'kllllllmmk', 'klkkkkkkdk', 'klkkkkkkdk', 'kmmmdddddk', '.kkkkkkkk.'], keys(metal))
const moustache = (s: Sheet, hair: Material) => s.stamp(29, 20, ['...kkkk.kkkk..', '.kkmmmmkmmmmkk', '.kmkkkkkkkkkmk', '..k........k..'], keys(hair))
const mouth = (s: Sheet) => s.stamp(32, 22, ['kkkkkkk'], { k: INK })
/** Haut-de-forme et tuyau de poêle : un cylindre posé sur un bord droit. */
const cylinder = (s: Sheet, r: number, felt: Material, band: Material, half = 9, brim = 17) => s
  .spans([[0, 35 - half, 36 + half], [8 + r, 36 - half, 35 + half]], felt, { shade: 5 }).spans([[6 + r, 36 - half, 35 + half], [9 + r, 36 - half, 35 + half]], band, { shade: 3 })
  .spans([[10 + r, 35 - brim, 36 + brim], [12 + r, 35 - brim, 36 + brim]], felt, { shade: 5 })

const OUTFITS: Record<CostumeId, Outfit> = {
  redhead: {
    sleeve: 'cream', cuff: 'leather', scalp: 'ginger',
    body: (s) => {
      legs(s, 'cream', 'leather', 'steel'); torso(s, 'cream')
      s.spans([[52, 20, 51], [58, 17, 54], [72, 13, 58]], 'suede', { shade: 5 })
      for (let x = 15; x < 57; x += 3) s.stamp(x, 73, ['ld', 'ld', 'k.'], keys('suede'))
      s.spans([[35, 22, 49], [45, 24, 47], [54, 21, 50]], 'red', { shade: 4 })
      for (let y = 37; y < 53; y += 4) s.stamp(32, y, ['w.....w', '.ww.ww.', '...w...'], { w: tone('cream', 0) })
    },
    face: (s) => { head(s, 'skin', 'ginger', EYE); mouth(s); for (let i = 0; i < 6; i++) s.disc(47 + i * 0.7, 21 + i * 4.4, 3, 2.9, 'ginger', { shade: 1 }); bandana(s, 'red') },
    top: (s) => { hat(s, 'worn', 'red', { brim: 22 }); s.limb([[43, 8], [51, 0]], 1.6, 'white', { shade: 1 }) },
  },
  potato: {
    sleeve: 'skin', scalp: 'hair',
    body: (s) => {
      legs(s, 'skin', 'skin', 'skin')
      s.spans([[24, 26, 45], [29, 17, 54], [72, 14, 57]], 'rope', { shade: 6, tint: (x, y) => ((x + y) % 5 === 0 || (x - y + 90) % 7 === 0 ? 'straw' : 'rope') })
      s.stamp(21, 60, ['kkkkkkkk', 'kmmlmmmk', 'kmmmmldk', 'klmmmmdk', 'kmmmdddk', 'kkkkkkkk'], keys('brown')).disc(38, 44, 7, 6, 'leather', { shade: 2 }).stamp(35, 41, ['k...', '..k.', '....', '.k.k'], { k: INK })
    },
    face: (s) => { head(s, 'skin', 'hair', EYE); moustache(s, 'hair') },
    top: (s) => { s.spans([[0, 26, 45], [12, 26, 45]], 'steel', { shade: 5 }).limb([[47, 5], [62, 3]], 1.8, 'dark', { shade: 1 }).rect(25, 13, 22, 1, INK).px(30, 5, INK).px(39, 8, INK) },
  },
  ronin: {
    sleeve: 'indigo', rise: 5, scalp: 'black',
    body: (s) => {
      s.both(AXIS, [[82, 19, 32], [88, 16, 32]], 'cream', { shade: 3 })
      s.limb([[50, 48], [68, 72]], 2, 'black', { shade: 1 })
      s.spans([[52, 20, 51], [84, 11, 60]], 'navy', { shade: 4 })
      for (const [a, b] of [[25, 18], [30, 27], [41, 44], [46, 53]] as const) for (let y = 57; y < 84; y++) s.px(Math.round(a + ((b - a) * (y - 57)) / 27), y, INK)
      torso(s, 'indigo')
      for (let i = 0; i < 24; i++) s.rect(27 + Math.round(i * 0.4), 27 + i, 3, 1, tone('cream', i % 2 ? 0 : 1)).rect(42 - Math.round(i * 0.4), 27 + i, 3, 1, tone('cream', 1))
      s.spans([[49, 19, 52], [55, 19, 52]], 'black', { shade: 2 }).limb([[50, 48], [42, 38]], 2, 'cream', { shade: 1 }).disc(49, 47, 3.4, 2.6, 'gold', { shade: 1 })
    },
    face: (s) => { head(s, 'skin', 'black', EYE); mouth(s); s.both(AXIS, [[14, 25, 27], [28, 24, 27]], 'black', { shade: 1 }) },
    top: (s, r) => { s.shape((x, y) => y >= 0 && y <= 14 + r && Math.abs(x - 35.5) <= 2 + y * (25 / (14 + r)), 'straw', { shade: 7, tint: (x, y) => ((x * 2 + y) % 7 === 0 ? 'worn' : 'straw') }) },
  },
  giraffe: {
    sleeve: 'cream', hand: 'dark', rise: 22, tint: (x, y) => spots(x, y),
    body: (s) => {
      s.both(AXIS, [[54, 22, 33], [84, 22, 31]], 'cream', { shade: 3, tint: spots }).both(AXIS, [[82, 20, 32], [89, 18, 32]], 'dark', { shade: 3 })
      torso(s, 'cream', spots); strap(s, 'dark', 'gold')
    },
    // La tête est tout en haut du cou : elle remonte de la hauteur gagnée.
    face: () => {},
    top: () => {},
    finish: (s) => {
      s.spans([[22, 31, 40], [40, 30, 41], [52, 26, 45]], 'cream', { shade: 3, tint: spots }).spans([[49, 24, 47], [53, 24, 47], [58, 34, 37]], 'red', { shade: 3 })
      for (const side of [-1, 1]) s.limb([[35.5 + side * 11, 13], [35.5 + side * 18, 10]], 2.4, 'cream', { shade: 1 }).limb([[35.5 + side * 5, 7], [35.5 + side * 6, 2]], 1.4, 'dark', { shade: 0 })
      s.spans([[6, 30, 41], [15, 28, 43], [21, 31, 40]], 'cream', { shade: 3 }).spans([[20, 31, 40], [27, 29, 42], [30, 31, 40]], 'worn', { shade: 3 })
      s.stamp(28, 13, ['kkkkk....kkkkk', '.wwwk....kwww.', '.wwkk....kkww.'], { k: INK, w: EYE }).rect(32, 24, 1, 2, INK).rect(38, 24, 1, 2, INK).stamp(31, 28, ['kkkkkkkkk'], { k: INK })
    },
  },
  drifter: {
    sleeve: 'indigo', cuff: 'leather', hand: 'tawny', scalp: 'hair', holster: true,
    body: (s) => { legs(s, 'worn', 'leather', 'steel'); torso(s, 'cream'); flaps(s, 'indigo', 29); bullets(s, 22, 28, 27, 0.82); bullets(s, 49, 28, 27, 0.82, -1); strap(s, 'leather', 'steel') },
    face: (s) => { head(s, 'tawny', 'hair', EYE); for (let x = 29; x < 43; x++) for (let y = 20; y < 25; y++) if ((x + y) % 2) s.px(x, y, tone('hair', 1)); mouth(s); bandana(s, 'dark') },
    top: (s) => { hat(s, 'straw', 'dark', { brim: 28, curl: 3, worn: true }) },
  },
  ember: {
    sleeve: 'black', cuff: 'dark', hand: 'black', rise: 12, scalp: 'black',
    body: (s) => {
      coatBack(s, 'black', 'orange'); legs(s, 'dark', 'black', 'orange'); torso(s, 'dark'); strap(s, 'black', 'gold'); longCoat(s, 'black')
      // Fentes de lave dans le manteau
      for (const side of [0, 1]) for (const [x, y, n] of [[20, 32, 12], [17, 50, 14], [22, 60, 10], [14, 68, 15], [19, 74, 9]] as const) for (let i = 0; i < n; i++) { const px = x + Math.round(Math.sin(i * 0.9 + y) * 1.6); s.px(side ? 71 - px : px, y + i, tone(i % 3 ? 'orange' : 'gold', 0)) }
    },
    face: (s) => { head(s, 'black', 'black', EYE); bandana(s, 'orange') },
    top: (s, r) => {
      // Des flammes effilées, dressées sur la calotte
      for (const [x, tall, lean] of [[29, 10, -3], [36, 13, 2], [43, 9, 4], [32.5, 7, -1], [40, 8, 1]] as const) for (let j = 0; j < tall; j++) {
        const k = j / tall, half = 3 * (1 - k) ** 0.8, cx = x + lean * k * k + Math.sin(j * 0.9 + x) * 0.7
        for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) s.px(i, r + 2 - j, tone(Math.abs(i - cx) < half * 0.5 && k < 0.6 ? 'gold' : 'orange', k > 0.7 ? 2 : k > 0.4 ? 1 : 0))
      }
      const felt = new Sheet(72, 92); hat(felt, 'black', 'orange', { brim: 28, curl: 4 }); felt.cells.forEach((c, n) => { if (c) s.px(n % 72, Math.floor(n / 72) + r, c) })
    },
  },
  undertaker: {
    sleeve: 'black', cuff: 'white', hand: 'pale', rise: 9, scalp: 'grey',
    body: (s) => {
      coatBack(s, 'black', 'dark'); legs(s, 'slate', 'black', 'silver'); torso(s, 'white')
      s.spans([[30, 30, 41], [56, 24, 47]], 'slate', { shade: 3 }); for (const y of [36, 42, 48]) s.px(35, y, tone('silver', 0)).px(36, y, tone('silver', 1))
      longCoat(s, 'black'); s.stamp(32, 27, ['kkk.kkk', 'kmmkmmk', 'kkk.kkk'], keys('black'))
    },
    face: (s) => { head(s, 'pale', 'grey', EYE); s.both(AXIS, [[14, 24, 27], [27, 23, 27]], 'grey', { shade: 1 }); s.stamp(31, 22, ['.kkkkkkk.', 'k.......k'], { k: INK }) },
    top: (s, r) => { cylinder(s, r, 'black', 'red') },
  },
  cactus: {
    sleeve: 'green', hand: 'green', rise: 6, tint: (x) => ribs(x),
    body: (s) => {
      s.both(AXIS, [[84, 21, 32], [89, 18, 32]], 'leather', { shade: 3 }); s.spans([[24, 21, 50], [70, 19, 52]], 'green', { shade: 5, tint: ribs })
      s.spans([[68, 17, 54], [86, 22, 49]], 'rust', { shade: 6 }).spans([[64, 14, 57], [69, 14, 57]], 'orange', { shade: 5 }); thorns(s, 28, 62)
    },
    face: () => {},
    top: () => {},
    finish: (s) => {
      s.spans([[5, 30, 41], [8, 25, 46], [14, 21, 50], [36, 21, 50]], 'green', { shade: 5, tint: ribs }); thorns(s, 10, 16)
      s.disc(35.5, 25, 9.5, 8, 'skin', { shade: 2 }).stamp(29, 21, ['kkkkk....kkkkk', '.wwkk....kkww.', '.wwk......kww.'], { k: INK, w: EYE }).stamp(33, 23, ['.lm.', 'llmd', '.dd.'], keys('skin')).stamp(30, 28, ['.kkkkkkkkkk.', 'kk........kk'], { k: INK })
      for (const [x, y] of [[31, 3], [40, 3], [35.5, 6], [33, 0], [38, 0]] as const) s.disc(x, y, 2.6, 2.4, 'pink', { shade: 1 })
      s.disc(35.5, 3, 1.8, 1.6, 'gold', { shade: 0 })
    },
  },
  masked: {
    sleeve: 'cream', cuff: 'dark', scalp: 'black', holster: true, tint: (_, y) => (y % 7 < 3 ? 'black' : 'cream'),
    body: (s) => { legs(s, 'slate', 'dark', 'steel'); torso(s, 'cream', (_, y) => (y % 7 < 3 ? 'black' : 'cream')); s.both(AXIS, [[25, 27, 29], [54, 24, 26]], 'leather', { shade: 0 }); strap(s, 'leather', 'steel') },
    face: (s) => { head(s, 'skin', 'black', EYE); s.spans([[19, 27, 44], [27, 26, 45], [36, 34, 37]], 'red', { shade: 4 }).stamp(30, 22, ['l....l....d', '.ll...l..d.', '...ll.l.d..'], keys('red')) },
    top: (s) => { hat(s, 'black', 'leather', { brim: 23 }) },
  },
  chicken: {
    sleeve: 'white', rise: 5,
    body: (s) => {
      for (const x of [27, 44]) s.limb([[x, 64], [x, 85]], 2, 'orange', { shade: 1 }).stamp(x - 7, 85, ['.....kkkkk.....', '..kkkllmmkkkk..', 'kkllkkmmkkmmmkk', 'kkkk.kkkk.kkkkk'], keys('orange'))
      s.disc(35.5, 46, 21, 23, 'white', { shade: 6 })
      for (let y = 34; y < 66; y += 5) for (let x = 19 + (y % 2) * 3; x < 53; x += 7) if (s.get(x, y)) s.stamp(x, y, ['d.d', '.d.'], keys('white'))
      for (const y of [38, 46, 54]) s.disc(35.5, y, 1.6, 1.6, 'red', { shade: 0 })
    },
    face: () => {},
    top: () => {},
    finish: (s) => {
      for (const [x, y] of [[30, 5], [36, 3], [42, 5]] as const) s.disc(x, y, 3.4, 4, 'red', { shade: 1 })
      s.spans([[7, 29, 42], [11, 26, 45], [30, 24, 47], [35, 20, 51]], 'white', { shade: 4 })
      s.disc(35.5, 25, 7, 6, 'skin', { shade: 2 }).stamp(29, 21, ['kkkkk....kkkkk', '.wwkk....kkww.', '.wwk......kww.'], { k: INK, w: EYE }).stamp(31, 28, ['.kkkkkkk.', 'k.......k'], { k: INK })
      s.spans([[13, 30, 41], [16, 29, 42], [19, 34, 37]], 'orange', { shade: 3 }).rect(28, 11, 2, 2, INK).rect(42, 11, 2, 2, INK)
    },
  },
  banker: {
    sleeve: 'navy', cuff: 'white', scalp: 'hair', tint: (x) => (x % 4 === 0 ? 'silver' : 'navy'),
    body: (s) => {
      legs(s, 'navy', 'black', 'black'); torso(s, 'white'); s.disc(35.5, 47, 15, 11, 'white', { shade: 4 }); s.spans([[28, 33, 38], [44, 32, 39], [47, 35, 36]], 'red', { shade: 2 })
      s.both(AXIS, [[25, 25, 30], [29, 17, 30], [44, 16, 26], [60, 17, 27]], 'navy', { shade: 3, tint: (x) => (x % 4 === 0 ? 'silver' : 'navy') })
      s.stamp(44, 40, ['klmk', 'klmk', 'kkkk'], keys('green')).limb([[27, 50], [35, 53], [43, 50]], 0.6, 'gold', { shade: 0 })
    },
    face: (s) => {
      head(s, 'skin', 'hair', EYE); moustache(s, 'hair')
      s.stamp(37, 14, ['.ggggg.', 'g.....g', 'g.....g', 'g.....g', '.ggggg.', '.....g.', '......g'], { g: tone('gold', 0) }).stamp(23, 22, ['.kkkkkkk', 'rommmmmk', '.kkkkkkk'], keys('leather', { r: '#ff7a2a', o: '#ffd24a' }))
    },
    top: (s) => { s.spans([[1, 31, 40], [4, 28, 43], [10, 27, 44]], 'black', { shade: 5 }).spans([[8, 27, 44], [10, 27, 44]], 'grey', { shade: 2 }).spans([[11, 22, 49], [13, 23, 48]], 'black', { shade: 4 }) },
  },
  ghost: {
    sleeve: 'white', cuff: 'silver', hand: 'white', scalp: 'silver',
    body: (s) => { s.spans([[24, 27, 44], [29, 17, 54], [58, 16, 55], [92, 8, 63]], 'white', { shade: 5 }); for (const x of [22, 29, 36, 43, 49]) for (let y = 52; y < 92; y++) s.px(x + Math.round(((x - 35.5) * (y - 52)) / 90), y, tone('silver', 2)); s.disc(41, 40, 2.6, 2.6, 'slate', { shade: 0 }); strap(s, 'silver', 'grey') },
    face: (s) => { head(s, 'white', 'silver', EYE); s.disc(35.5, 23, 2.4, 2, 'black', { shade: 0 }) },
    top: (s) => { hat(s, 'silver', 'slate', { brim: 24 }); s.disc(38, 5, 2, 2, 'black', { shade: 0 }) },
    // Il s'effiloche au lieu de toucher le sol
    finish: (s) => { for (let y = 70; y < 92; y++) for (let x = 0; x < 72; x++) if (((x * 7 + y * 5) % 23) / 23 < (y - 70) / 20) s.cells[y * 72 + x] = undefined },
  },
  marshal: {
    sleeve: 'white', cuff: 'black', scalp: 'hair', holster: true,
    body: (s) => {
      coatBack(s, 'white', 'slate'); legs(s, 'slate', 'black', 'silver'); torso(s, 'slate'); strap(s, 'black', 'silver'); longCoat(s, 'white')
      s.spans([[26, 23, 48], [30, 15, 56], [36, 14, 57]], 'white', { shade: 4 }).stamp(20, 38, ['...k...', '..klk..', 'kkklkkk', 'kllllmk', '.klmmk.', '.klkmk.', 'kkk.kkk'], keys('gold'))
    },
    face: (s) => { head(s, 'skin', 'hair', EYE); moustache(s, 'silver'); bandana(s, 'black') },
    top: (s) => { hat(s, 'black', 'silver', { brim: 24 }) },
  },
  steam: {
    sleeve: 'bronze', cuff: 'gold', hand: 'steel', rise: 9,
    body: (s) => {
      s.both(AXIS, [[54, 21, 33], [84, 22, 31]], 'bronze', { shade: 3 }).both(AXIS, [[80, 19, 32], [89, 16, 32]], 'dark', { shade: 3 })
      for (const x of [27, 44]) s.disc(x, 74, 5, 5, 'gold', { shade: 2 }).rect(x - 1, 74, 4, 1, INK)
      torso(s, 'bronze'); for (let x = 24; x < 48; x += 4) s.rect(x, 43, 2, 9, INK).rect(x, 46, 2, 4, '#ff9a3a')
      s.disc(35.5, 35, 6, 6, 'white', { shade: 2 }).limb([[35.5, 35], [39, 32]], 0.5, 'red', { shade: 0 }); strap(s, 'dark', 'gold')
      for (const x of [22, 48]) s.px(x, 32, tone('gold', 0)).px(x, 40, tone('gold', 0))
    },
    face: (s) => {
      s.spans([[12, 27, 44], [25, 27, 44]], 'steel', { shade: 4 }).spans([[25, 31, 40], [28, 31, 40]], 'bronze', { shade: 2 })
      for (const x of [31, 40]) s.disc(x, 17, 4.4, 4, 'gold', { shade: 1 }).disc(x, 17, 2.4, 2, 'black', { shade: 0 }).rect(x - 1, 16, 2, 2, EYE)
      for (let x = 30; x < 42; x += 2) s.rect(x, 23, 1, 3, INK)
    },
    scalp: 'steel',
    top: (s, r) => { cylinder(s, r, 'dark', 'gold', 8, 14) },
  },
}
function spots(x: number, y: number): Material { const row = Math.floor(y / 6), dx = (x + row * 5 + (y % 6 > 3 ? 1 : 0)) % 9; return dx < 6 - (row % 2) && y % 6 < 5 && !(dx === 0 && y % 6 === 0) ? 'suede' : 'cream' }
function ribs(x: number): Material { return x % 6 === 0 ? 'olive' : 'green' }
function thorns(s: Sheet, from: number, to: number) { for (let y = from; y < to; y += 8) for (let x = 24 + (y % 16 ? 3 : 0); x < 50; x += 9) s.stamp(x, y, ['w.w', '.w.'], { w: tone('white', 0) }) }

/** Sans skin : les pièces d'équipement du joueur, vues de devant. */
function geared(levels: Record<BillyLayer, number>): Outfit {
  const vest = VESTS[levels.vest] ?? VESTS[0]!, belt = BELTS[levels.belt], boots = BOOTS[levels.boots], felt = HATS[levels.hat], scarf = SCARVES[levels.scarf]
  const serape = vest.kind === 'serape', poncho = vest.kind === 'poncho' || serape, stripes: Material[] = serape ? ['brown', 'night', 'cream', 'night', 'star', 'night'] : ['olive', 'olive', 'cream', 'red', 'cream', 'olive']
  return {
    sleeve: vest.sleeve, cuff: vest.cuff, scalp: 'hair', holster: !poncho,
    body: (s) => {
      if (vest.kind === 'coat') coatBack(s, vest.cloth, 'dark')
      legs(s, PANTS[levels.pants] ?? 'rags', boots?.leather ?? 'skin', boots?.metal ?? 'skin')
      torso(s, 'cream')
      if (vest.kind === 'none') s.both(AXIS, [[26, 27, 29], [54, 24, 26]], 'leather', { shade: 0 })
      if (vest.kind === 'vest') flaps(s, vest.cloth, 30)
      if (vest.kind === 'jacket' || vest.kind === 'fringed') flaps(s, vest.cloth, 33, 58)
      if (vest.kind === 'fringed') for (let x = 20; x < 52; x += 3) if (x < 30 || x > 40) s.stamp(x, 36, ['ld', 'ld', 'ld', 'k.'], keys(vest.cloth))
      for (const y of [36, 42, 48]) s.px(35, y, tone('worn', 2)).px(36, y, tone('worn', 1))
      if (belt?.kind === 'string') s.spans([[52, 20, 51], [54, 20, 51]], 'rope', { shade: 2 })
      else if (belt) { strap(s, belt.strap, belt.metal); if (belt.kind !== 'plain') for (const x of [22, 26, 43, 47]) s.stamp(x, 52, ['lm', 'md'], keys(belt.metal)) }
      if (vest.kind === 'coat') longCoat(s, vest.cloth)
      if (poncho) {
        s.spans([[25, 25, 46], [29, 15, 56], [42, 10, 61], [54, 9, 62], [60, 14, 57]], vest.cloth, { shade: 4, tint: (x, y) => stripes[Math.floor((y - 24 - Math.round(3 - Math.abs(x - 35.5) / 9)) / 4) % 6] ?? 'olive' })
        for (let x = 14; x < 58; x += 3) s.stamp(x, 60, ['km', 'km', '.k'], keys('cream'))
      }
    },
    face: (s) => { head(s, 'skin', 'hair', EYE); moustache(s, 'hair'); if (scarf) bandana(s, scarf) },
    top: (s) => { if (felt) hat(s, felt.felt, felt.band, { brim: 11 + felt.brim, curl: felt.brim > 11 ? 5 : 2, worn: felt.felt === 'worn' }) },
  }
}


const UP = ['.kkk..', 'kllmk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdk.', 'klmdkk', 'kllmmk', 'klkmkk', 'kllmdk', 'klmddk', '.kkkkk']

/** Le double entier, avant le crépuscule. */
function draw(outfit: Outfit, pose: DoublePose): Sheet {
  const { sleeve, cuff, hand = 'skin', tint, rise = 0, scalp } = outfit, out = new Sheet(72, 92), body = new Sheet(72, 92), face = new Sheet(72, 92), arms = new Sheet(72, 92)
  outfit.body(body)
  // Ce qui dépasse de la tête est pris sur les cuisses : les pieds restent au sol
  for (let y = rise; y < 92; y++) for (let x = 0; x < 72; x++) { const c = body.get(x, y - rise < 60 ? y - rise : y); if (c) out.px(x, y, c) }
  const lay = (layer: Sheet) => layer.cells.forEach((c, n) => { if (c) out.px(n % 72, Math.floor(n / 72) + rise, c) })
  if (scalp) face.spans([[4, 31, 40], [8, 27, 44], [15, 26, 45]], scalp, { shade: 3 })
  outfit.face(face); lay(face)
  outfit.finish?.(out)
  if (pose !== 'bare') outfit.top(out, rise)
  // Les bras : un seul tient l'arme
  const arm = (...points: [number, number][]) => {
    arms.limb(points, 4.1, sleeve, { shade: 2, tint })
    const [x, y] = points[points.length - 1]!
    if (cuff) arms.disc(x, y, 4.6, 3, cuff, { shade: 1 })
  }
  const fist = (x: number, y: number) => arms.disc(x, y, 3.4, 3.4, hand, { shade: 1 }).stamp(x - 2, y + 1, ['d.d.d'], keys(hand))
  if (outfit.holster) {
    arms.spans([[57, 18, 24], [69, 19, 23]], 'leather', { shade: 2 })
    if (pose === 'rest' || pose === 'tip' || pose === 'bare') arms.stamp(17, 51, ['.kkkk.', 'kwwddk', 'kwwddk', 'kwdddk', '.kkkk.'], keys('wood', { w: tone('wood', 0) }))
  }
  if (pose === 'tip') { arm([55, 32], [66, 27], [60, 17]); fist(57, 13) } else { arm([55, 32], [62, 43], [60, 52]); fist(60, 56) }
  if (pose === 'draw') {
    arm([21, 33], [15, 38])
    arms.stamp(0, 35, GUN, keys('steel', { w: tone('wood', 1), l: '#ffffff' })); fist(13, 40)
    // L'éclat au bout du canon : dans la manche muette, c'est le seul signal
    arms.stamp(0, 28, ['w..w..w', '.w.w.w.', '..www..', 'wwwwwww', '..www..', '.w.w.w.'], { w: '#ffffff' })
  } else if (pose === 'spin') {
    arm([16, 33], [8, 45], [9, 37]); arms.stamp(6, 21, UP, keys('steel')); fist(9, 34)
    // Le barillet siffle : deux arcs autour du canon
    arms.stamp(1, 18, ['...ww', '.ww..', '.w...', 'w....', 'w....', 'w....'], { w: '#ffffff' }).stamp(13, 23, ['..w', '..w', '..w', '.w.', 'w..'], { w: '#ffffff' })
  } else { arm([16, 33], [9, 43], [11, 52]); fist(11, 56) }
  lay(arms)
  return out
}

/** `part` : '', '.spin', '.tip', '.draw', '.bare' ou '.hatOnly'. */
export function doubleCanvas(levels: Record<BillyLayer, number>, costume: CostumeId | undefined, part: string): Canvas {
  const outfit = costume ? OUTFITS[costume] : geared(levels)
  let art: Sheet
  if (part === '.hatOnly') { art = new Sheet(72, 92); outfit.top(art, outfit.rise ?? 0) } else art = draw(outfit, (part.slice(1) || 'rest') as DoublePose)
  return glow(shade(art), art, [EYE])
}
