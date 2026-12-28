import { rampOf, sculpt, type Bump, type Point, type Ramp } from './anatomy'
import { clamp, hash, INK, mix, rgb, toHex } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Skins de Billy (GDD §9.9) : une tenue complète qui remplace l'équipement dessiné. L'arme, elle, reste celle du joueur.
 * Même pose que Billy, de trois quarts dos, pour que les bras et les armes tombent toujours en face.
 */
export interface Costume {
  sleeve: Material
  cuff?: Material
  /** Motif des manches, s'il y en a un. */
  weave?: (x: number, y: number) => Ramp
  /** Teint du visage et des mains. */
  skin?: Material
  /** Lignes ajoutées au-dessus de la tête, pour ce qui dépasse. */
  rise: number
  /** Hauteur des yeux au-dessus de ceux de Billy, pour un long cou : il cligne au bon endroit. */
  tall?: number
  legs: (s: Sheet) => void
  /** Tout ce qui se dessine sous le bras gauche. */
  body: (s: Sheet) => void
  /** Tête et coiffure ; `y` est le décalage dû à `rise`. */
  head: (s: Sheet, y: number) => void
  /** Dernière passe sur le dessin entier, arme comprise. */
  finish?: (s: Sheet) => Sheet
}

/** Pan de tissu coupé net au ras de `hem`, au lieu d'un bas arrondi. */
function hang(s: Sheet, points: readonly Point[], round: number, ramp: Ramp | ((x: number, y: number) => Ramp), bumps: readonly Bump[], hem: (x: number) => number) {
  const cloth = sculpt(new Sheet(s.width, 100), [[points, round]], ramp, { bumps })
  for (let x = 0; x < s.width; x++) for (let y = 0; y < s.height; y++) {
    const c = cloth.get(x, y), end = Math.round(hem(x))
    if (c && y <= end) s.px(x, y, y === end ? INK : c)
  }
}
const shift = (p: readonly Point[], dx: number, dy = 0): Point[] => p.map(([x, y]) => [x + dx, y + dy])
const dim = (r: Ramp, n = 1): Ramp => r.map((_, i) => r[Math.min(5, i + n)]!) as unknown as Ramp
const LEFT_LEG: Point[] = [[12, 41], [19.8, 41], [19, 51], [17.2, 59.6], [16.6, 67], [15.8, 75], [10.4, 75], [10, 67], [11, 59], [11, 50]]
const RIGHT_LEG: Point[] = [[17.6, 41], [27, 41], [28.4, 49], [29, 58.6], [29, 67], [28.6, 75], [23.2, 75], [22.8, 67], [22.4, 59], [19.4, 50]]
const SHOE: Point[] = [[10.2, 71.6], [15.6, 71.6], [16, 73.6], [19, 75.4], [20, 77.4], [19, 78], [10, 78], [9.4, 75]]
/** Visage de profil, tourné vers la droite. */
const FACE: Point[] = [[18, 8], [24, 8.4], [25, 11], [27, 13.4], [25.6, 14.6], [25.6, 16.4], [23, 18.4], [19, 17.4]]
const NECK: Point[] = [[18, 14], [22.6, 14], [22.8, 20], [17, 20]]

/** Croque-mort : haut-de-forme à crêpe, redingote noire à pans, teint de papier mâché. */
const undertaker: Costume = {
  sleeve: 'black', cuff: 'white', skin: 'pale', rise: 9,
  legs: (s) => {
    const stripe = (x: number, y: number): Ramp => (x % 3 === 0 ? dim(rampOf('slate')) : rampOf(hash(x, y, 3) > 0.95 ? 'black' : 'slate'))
    sculpt(s, [[RIGHT_LEG, 5], [LEFT_LEG, 5]], stripe)
    for (const dx of [12.8, 0]) {
      sculpt(s, [[shift(SHOE, dx), 3]], rampOf('black'))
      const x = Math.round(dx)
      s.rect(10 + x, 78, 4, 1, INK).rect(15 + x, 78, 5, 1, INK).rect(10 + x, 73, 6, 2, tone('white', 1)).px(16 + x, 75, tone('silver', 0)).px(17 + x, 75, tone('silver', 0))
    }
  },
  body: (s) => {
    const coat = rampOf('black')
    hang(s, [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.4, 30], [25.2, 37], [27, 46], [29, 56], [31, 68], [31, 80], [18, 82], [6, 80], [7, 68], [9.4, 56], [12, 45], [13.2, 37], [11.2, 29], [10.8, 23.6]], 6, coat, [[14.4, 26, 3, 4, 1.1], [22.6, 26, 3.4, 4, 1.2], [18, 31, 1.4, 8, -1.3], [13, 54, 1.2, 10, 1.1], [15.4, 55, 1, 10, -1.4], [22, 54, 1.2, 10, -1.3], [25, 54, 1.3, 10, 1.2]], (x) => 67 - Math.abs(x - 17.5) * 0.25)
    for (let y = 43; y < 67; y++) s.px(17, y, INK).px(18, y, y > 52 ? INK : coat[4])
    for (let y = 24; y < 38; y++) s.px(17, y, coat[5])
    // Taille marquée et deux boutons d'argent
    for (let x = 13; x < 26; x++) s.px(x, 38, coat[5]).px(x, 39, coat[1])
    for (const x of [15, 20]) s.stamp(x, 39, ['ld', 'dd'], keys('silver'))
    // Mètre ruban qui sort de la poche : il prend déjà les mesures
    for (const [i, x] of [24, 25, 25, 26, 26, 26, 27, 27, 27, 28, 28].entries()) s.px(x, 42 + i, tone('gold', i % 3 ? 0 : 2)).px(x + 1, 42 + i, tone('gold', i % 3 ? 1 : 2))
  },
  head: (s, r) => {
    const skin = rampOf('pale'), coat = rampOf('black')
    sculpt(s, [[shift(NECK, 0, r), 3]], skin, { darker: 1 })
    // Col blanc cassé, col relevé
    sculpt(s, [[shift([[14, 20], [16.4, 17.4], [22.6, 17.4], [25, 20], [22, 21.6], [16.6, 21.6]], 0, r), 2.2]], coat)
    s.rect(17, 17 + r, 7, 1, tone('white', 0)).rect(23, 18 + r, 2, 1, tone('white', 0)).px(25, 19 + r, INK)
    sculpt(s, [[shift(FACE, 0, r), 4]], skin)
    // Cheveux filasse, joue creuse, œil cerné, bouche en bas
    s.stamp(13, 10 + r, [
      'khiijijkdeeeeek.',
      'khijijkcddkkkkk.',
      'khiijikbccdkwkbk',
      'khijijkabcdeecbk',
      'khiijikdcbbbbbbbk',
      'khijijkkccbbdkkk.',
      'kiijijkdkccbbck..',
      'kiijijk.kdckkkk..',
      'kijkjjk.kddccbk..',
      '.k.kjk...kkkkk...',
    ], { k: INK, b: skin[1], c: skin[2], d: skin[4], e: skin[5], w: tone('white', 0), h: tone('grey', 0), i: tone('grey', 1), j: tone('grey', 2), n: INK })
    // Haut-de-forme : tuyau légèrement évasé, bord roulé, crêpe qui pend derrière
    sculpt(s, [[shift([[14.8, 7.6], [14, -7], [15, -8.2], [20, -8.6], [25, -8.2], [26, -7], [25.2, 7.6]], 0, r), 5]], coat, { bumps: [[16.6, -1, 1, 8, 1.4]] })
    s.rect(16, 1, 9, 1, coat[1])
    s.rect(15, 3 + r, 11, 3, tone('red', 2)).rect(15, 3 + r, 4, 3, tone('red', 1)).rect(15, 6 + r, 11, 1, INK)
    sculpt(s, [[shift([[8.6, 6.6], [12, 7], [27.6, 7], [31, 6.2], [30, 8.6], [26, 9.6], [14, 9.6], [9.6, 8.8]], 0, r), 2]], coat)
    s.stamp(9, 5 + r, ['....kk', '...krd', '..krdk', '..krdk', '.krrdk', '.krdk.', 'krrdk.', 'krdk..', 'kdkk..', 'kk....'], { k: INK, r: tone('red', 1), d: tone('red', 2) })
  },
}

/** Poulet : barbotine blanche, ailes, croupion et crête. Billy n'a pas l'air convaincu. */
const chicken: Costume = {
  sleeve: 'white', rise: 5,
  legs: (s) => {
    const tights = rampOf('orange')
    for (const dx of [13, 0]) {
      sculpt(s, [[shift([[10.6, 54], [17, 54], [15.4, 63], [14.6, 74.6], [11.6, 74.6], [11, 63]], dx), 3]], (x, y) => (y % 4 === 0 && x % 2 === 0 ? dim(tights) : tights))
      // Trois doigts devant, un derrière
      const x = Math.round(dx)
      s.stamp(6 + x, 73, ['.....kllmk......', '....kllmmkkk....', '.kkklmmlmmllkk..', 'klmmkkllmkmmllk.', '.kkkkllmkkkkmmlk', '...klmmk...kkkk.', '...kkkk.........'], keys('orange'))
    }
  },
  body: (s) => {
    const down = rampOf('white')
    // Plumes de la queue
    for (const [p, d] of [[[[12, 40], [7, 35], [3.4, 30], [1.6, 32], [3.6, 38], [10, 46]], 1], [[[12, 43], [5, 39.6], [0.8, 38], [0.6, 41], [5, 45], [11, 49]], 0], [[[12, 46], [5, 45], [1.4, 45.4], [2, 48.4], [7, 50.6], [12, 51]], 1]] as const) sculpt(s, [[p, 2.6]], down, { darker: d })
    sculpt(s, [[[[13, 21], [18, 18.8], [24.6, 19.8], [28.4, 24], [29.6, 32], [31.8, 41], [31, 51], [26, 58], [18, 59.6], [10.6, 57], [7, 49], [7.6, 40], [10, 31], [10.8, 24]], 11]], down, { bumps: [[13, 51, 4, 4, 0.8], [25, 51, 4.4, 4, 0.9], [18.6, 54, 1.4, 5, -1.4]] })
    // Plumes en écailles, plus serrées en bas
    for (let y = 26; y < 57; y += 4) for (let x = 9 + ((y >> 2) % 2) * 3; x < 31; x += 6) {
      if ([-1, 0, 1, 2, 3].some((i) => !s.get(x + i, y) || s.get(x + i, y) === INK || s.get(x + i, y + 1) === INK)) continue
      s.px(x - 1, y, down[4]).px(x, y + 1, down[4]).px(x + 1, y + 1, down[5]).px(x + 2, y, down[4])
    }
    // Fermeture à boutons : ce n'est pas un vrai poulet
    for (let y = 24; y < 50; y++) s.px(18, y, down[4])
    for (const y of [27, 33, 39, 45]) s.stamp(17, y, ['kkk', 'krk', 'kkk'], { k: down[5], r: tone('red', 1) })
  },
  head: (s, r) => {
    const down = rampOf('white'), skin = rampOf('skin')
    // Crête
    sculpt(s, [[shift([[13, 5], [12, 0.6], [14, -1.4], [16, 0.6], [17, -3], [19.4, -4.4], [21, -1.4], [23, -3], [25, -1.8], [24.8, 2], [25.4, 5]], 0, r), 2.4]], rampOf('red'))
    // Cagoule de plumes, visage dans l'ouverture
    sculpt(s, [[shift([[13, 21.4], [12, 14], [12.6, 7], [16, 2.6], [21, 1.8], [25.6, 4], [27.4, 8], [26.8, 13], [27, 19], [24, 22], [18, 22.6]], 0, r), 7]], down)
    for (const [x, y] of [[14, 12], [17, 16], [15, 19], [18, 8], [15, 7]] as const) s.px(x, y + r, down[4]).px(x + 1, y + 1 + r, down[4]).px(x + 2, y + r, down[4])
    s.stamp(20, 8 + r, ['.kkkkkk.', 'kddccbbk', 'kdkkwkbk', 'kdcbbbbbk', 'kdchhcbak', 'kdhhihhbk', 'kdcckkck.', '.kdcccck.', '..kkkkk..'], { k: INK, a: skin[0], b: skin[1], c: skin[2], d: skin[4], w: tone('white', 0), h: tone('hair', 0), i: tone('hair', 1) })
    // Œil de la cagoule, bec au-dessus du front, barbillon
    s.stamp(20, 4 + r, ['kkk', 'kwk', 'kkk'], { k: INK, w: tone('white', 0) })
    s.stamp(25, 4 + r, ['kkkk....', 'klllkkk.', 'kllmmmmk', 'kmmmdkk.', 'kkkkk...'], keys('orange'))
    s.stamp(26, 17 + r, ['kk.', 'rrk', 'rdk', 'kk.'], { k: INK, r: tone('red', 0), d: tone('red', 1) })
  },
}

/** La Rouquine : longue tresse, chemisier crème, corset rouge et jupe d'écuyère à franges. */
const redhead: Costume = {
  sleeve: 'cream', cuff: 'leather', rise: 0,
  legs: (s) => {
    const hide = rampOf('red')
    for (const dx of [12.4, 0.4]) {
      const x = Math.round(dx)
      sculpt(s, [[shift([[10.4, 57], [16.8, 57], [16.4, 65], [15, 73], [10.6, 73], [10, 65]], dx), 3.6], [shift(SHOE, dx), 3]], hide, { bumps: [[13 + dx, 70.6, 3.4, 0.8, -1.3], [13 + dx, 65, 1.4, 5, 0.9]] })
      // Talon haut, surpiqûres dorées, éperon
      s.rect(14 + x, 78, 1, 1, INK).rect(10 + x, 76, 3, 2, tone('dark', 2)).rect(13 + x, 77, 2, 1, INK)
      s.stamp(12 + x, 64, ['g.g', '.g.', 'g.g', '.g.'], { g: tone('gold', 0) }).stamp(6 + x, 73, ['.l.', 'lml', '.l.'], keys('gold'))
    }
  },
  body: (s) => {
    const skirt = rampOf('suede'), red = rampOf('red'), cream = rampOf('cream')
    // Jupe d'écuyère, évasée, et ses franges
    hang(s, [[13.6, 37], [24.6, 37], [28.4, 43], [30, 52], [31.6, 64], [32, 76], [18, 78], [6, 76], [6.6, 64], [8.6, 52], [10.8, 43]], 7, skirt, [[14.6, 44.6, 3.4, 3.6, 1], [23.4, 44.6, 3.6, 3.6, 1], [18.6, 47, 1.2, 8, -1.3], [12.4, 55, 1.1, 8, -1.2], [15, 55, 1.2, 8, 0.9], [23, 55, 1.1, 8, -1.2], [26, 55, 1.2, 8, 0.9]], () => 60)
    for (let x = 8; x < 31; x++) s.rect(x, 60, 1, x % 2 ? 4 : 3, skirt[x % 2 ? 1 : 4]).px(x, 59, skirt[5])
    for (let x = 9; x < 30; x++) if (s.get(x, 55) && s.get(x, 55) !== INK) s.px(x, 55, tone('gold', x % 3 ? 1 : 0))
    // Chemisier, épaules fines
    sculpt(s, [[[[13.6, 21.6], [18, 19.4], [24, 20.2], [26.8, 23], [26, 29], [24, 35], [24.4, 39], [14, 39], [14.4, 35], [12.6, 29], [11.8, 24]], 7]], cream, { bumps: [[15, 26, 3, 3.6, 0.9], [22.6, 26, 3, 3.6, 1]] })
    // Corset lacé dans le dos
    sculpt(s, [[[[13.2, 29], [16, 30], [19, 29], [22, 30], [25.6, 29], [23.8, 34.6], [25, 40], [19, 41.4], [13.2, 40], [14.4, 34.6]], 6]], red, { bumps: [[15.6, 34, 1, 5, 0.9], [22, 34, 1, 5, 0.9]] })
    for (let y = 31; y < 41; y++) s.px(18, y, red[5]).px(17, y, y % 2 ? cream[0] : red[4]).px(19, y, y % 2 ? cream[1] : red[4])
    s.stamp(15, 40, ['ll.k.ll', '.lkmkl.', '..m.m..', '.m...m.'], { l: cream[0], m: cream[1], k: red[5] })
    // Ceinturon posé sur la hanche, étui à droite
    for (let x = 11; x < 29; x++) { const y = 43 + Math.round((x - 11) * 0.12); s.px(x, y, INK).px(x, y + 1, tone('leather', x % 3 ? 1 : 0)).px(x, y + 2, tone('leather', 2)).px(x, y + 3, INK); if (x % 2) s.px(x, y + 1, tone('gold', 0)) }
    sculpt(s, [[[[25.4, 46], [29.4, 46], [30, 52], [28.6, 58], [26.6, 58], [25.6, 52]], 2.4]], rampOf('dark'))
    s.px(27, 49, tone('gold', 0)).px(28, 50, tone('gold', 1)).px(28, 55, tone('gold', 1))
  },
  head: (s) => {
    const skin = rampOf('skin'), hair = rampOf('ginger'), blue = rampOf('blue')
    sculpt(s, [[[[18.4, 14], [22, 14], [22.2, 20], [17.6, 20]], 3]], skin, { darker: 1 })
    // Foulard bleu noué
    sculpt(s, [[[[14.4, 20.6], [16.8, 18.2], [22, 18.2], [24.4, 20.4], [21.6, 22], [17, 22]], 2.2]], blue)
    for (const [x, y] of [[20, 19], [22, 20]] as const) s.px(x, y, tone('white', 0))
    sculpt(s, [[[[18, 8], [24, 8.4], [25, 11], [26, 13.4], [25, 15], [24.4, 16.6], [22.6, 17.6], [19, 17]], 4]], skin)
    // Mèches, oreille et boucle, grand œil, bouche rouge
    s.stamp(13, 10, [
      'khiijiijjccbbbk.',
      'khijijjjccbkkkkk',
      'hiijijkbcbbkwgk.',
      'hijiijkacbbbwgbk',
      'hijiijkcbbpbbbbak',
      'khijijkgcbppbbkk.',
      'khijijjkccbbrrk..',
      '.khijijkdccbbk...',
      '.kkijjk.kddkk....',
    ], { k: INK, a: skin[0], b: skin[1], c: skin[2], d: skin[4], w: tone('white', 0), g: tone('green', 1), p: '#e08a6a', r: tone('red', 1), h: hair[1], i: hair[2], j: hair[4] })
    // Tresse dans le dos, nouée d'un ruban
    for (const [i, [x, y]] of ([[15.6, 18], [14.8, 21.4], [15.4, 24.8], [16.2, 28.2], [16.8, 31.4]] as const).entries()) sculpt(s, [[[[x - 2.4, y - 1], [x, y - 2], [x + 2.4, y - 0.6], [x + 1.6, y + 1.8], [x - 0.4, y + 2.4], [x - 2, y + 1.2]], 2]], hair, { bumps: [[x + (i % 2 ? 1 : -1), y, 1, 1.4, 1]] })
    s.stamp(14, 33, ['bkkkb', 'kbbak', 'b.k.b'], { k: INK, b: blue[2], a: blue[0] }).stamp(16, 35, ['hik', 'hik', 'ijk', '.k.'], { h: hair[1], i: hair[2], j: hair[4], k: INK })
    // Chapeau blanc à large bord, relevé sur les côtés
    const felt = rampOf('cream')
    for (let x = 15; x < 26; x++) { const c = s.get(x, 10); if (c && c !== INK) s.px(x, 10, x > 21 ? skin[3] : hair[4]) }
    sculpt(s, [[[[6.6, 4.8], [9.4, 7], [13, 7.2], [26.6, 7.2], [30.4, 6.4], [33, 4], [32, 8], [26, 10.2], [18, 10.6], [11, 9.8], [7.6, 8]], 2.4]], felt)
    sculpt(s, [[[[14.8, 8], [15.2, 3], [16.6, 0.8], [18.8, 1.8], [21.4, 0.6], [23.8, 1.8], [24.6, 5], [24.8, 8], [20, 9]], 5]], felt, { bumps: [[19.2, 1.6, 1.3, 2.6, -2]] })
    s.rect(15, 6, 10, 1, tone('red', 1)).rect(15, 7, 10, 1, tone('red', 2))
    // Plume piquée dans le ruban
    s.stamp(9, 0, ['kk.....', 'kbak...', '.kbbk..', '.kbabk.', '..kbbak', '...kbbk', '....kkk'], { k: INK, a: blue[0], b: blue[2] })
  },
}

/** Coiffure et visage de Billy ; sous un chapeau, on n'en garde que le bas (`slice(6)`). */
export const HEAD = [
  '.........kkk....',
  '...kk.kkkhhhkk..',
  '..khhkhhiihhihk.',
  '..kiiihhiiiiihk.',
  '.khhiiihhiijiik.',
  'kkhiijiiihiijik.',
  'khiijjiiiijjkkk.',
  'khiijiijjjcbbbk.',
  'kiijiijkkjjiiik.',
  'kiijijkbckbwkbk.',
  'kjijijkadkbbbak.',
  '.kjjjjkcdkcbbabk',
  '.kkjjjnkkccbcdk.',
  '..kkjjnddciiiik.',
  '....kndeddccek..',
  '....kdddkeddk...',
  '....kddddkkk....',
]
export const headKeys = (skin: Ramp, hair: Material): Record<string, string> => ({ k: INK, a: skin[0], b: skin[1], c: skin[2], d: skin[3], e: skin[4], w: tone('white', 0), h: tone(hair, 0), i: rampOf(hair)[2], j: rampOf(hair)[3], n: rampOf(hair)[4] })

/** Nuque et visage de Billy, sous un couvre-chef. */
function face(s: Sheet, r: number, skin: Material = 'skin', hair: Material = 'hair') {
  const ramp = rampOf(skin)
  sculpt(s, [[shift(NECK, 0, r), 3]], ramp, { darker: 1 })
  sculpt(s, [[shift(FACE, 0, r), 4]], ramp, { bumps: [[23, 13.4 + r, 1.6, 1.4, 0.8]] })
  s.stamp(13, 8 + r, HEAD.slice(6), headKeys(ramp, hair))
  for (let x = 14; x < 27; x++) { const c = s.get(x, 10 + r); if (c && c !== INK) s.px(x, 10 + r, x > 21 ? ramp[3] : tone(hair, 2)) }
}
const legs = (s: Sheet, coat: Ramp | ((x: number, y: number) => Ramp)) => sculpt(s, [[RIGHT_LEG, 5], [LEFT_LEG, 5], [[[12.4, 38], [26.2, 38], [27, 44], [26.6, 47.6], [19.6, 48.4], [12, 47.6], [11.6, 43]], 6]], coat, { bumps: [[15, 45.4, 3.4, 3, 1], [23, 45.4, 3.6, 3, 1], [14, 58, 4, 0.9, -1.2], [26, 57.4, 4, 0.9, -1.2]] })
function shoes(s: Sheet, leather: Material, top = 71.6) {
  for (const dx of [12.8, 0]) {
    const x = Math.round(dx)
    sculpt(s, [[shift([[9.8, top], [16.2, top], [16, 73], [10.2, 73]], dx), 3], [shift(SHOE, dx), 3]], rampOf(leather))
    s.rect(10 + x, 78, 4, 1, INK).rect(15 + x, 78, 5, 1, INK)
  }
}
const TORSO: Point[] = [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 29], [25.8, 35.6], [26.4, 42.4], [12.4, 42.4], [13, 35], [11.4, 28.4], [10.8, 23.6]]
const BACKBONE: Bump[] = [[14.4, 26, 3, 4, 1], [22.4, 26, 3.4, 4, 1.1], [18, 31, 1.5, 8, -1.3], [14, 37, 4, 1, -1], [23, 35.4, 4, 1, -1]]

/** Sac à patates : tout perdu, sauf les bretelles. Une casserole en guise de chapeau. */
const potato: Costume = {
  sleeve: 'skin', rise: 3,
  legs: (s) => {
    const skin = rampOf('skin')
    for (const dx of [12.8, 0]) {
      sculpt(s, [[shift([[10.6, 52], [17, 52], [16.4, 60], [15.6, 72], [10.4, 72], [10.4, 62]], dx), 3.4], [shift(SHOE, dx), 3]], skin, { bumps: [[13 + dx, 65, 1.6, 4, 1], [14 + dx, 59, 3, 0.8, -1]] })
      // Poils aux jambes et orteils
      const x = Math.round(dx)
      for (const [a, b] of [[12, 61], [14, 64], [12, 67], [14, 69]] as const) s.px(a + x, b, skin[4])
      s.px(17 + x, 76, skin[4]).px(19 + x, 77, skin[4])
    }
  },
  body: (s) => {
    const jute = rampOf('tan'), thread = dim(jute)
    const weave = (x: number, y: number): Ramp => ((x + y) % 2 === 0 && hash(x, y, 4) > 0.72 ? thread : jute)
    hang(s, [[12.6, 21.4], [18, 19.6], [24.6, 20], [28, 23], [28.4, 32], [29, 42], [30.4, 54], [31, 66], [18, 68], [7, 66], [8, 54], [9.4, 42], [10, 31], [10.6, 24]], 8, weave, [[13, 48, 1.2, 9, -1.3], [16, 49, 1.3, 9, 1], [22, 48, 1.2, 9, -1.2], [26, 49, 1.2, 8, 1], [14, 28, 3, 4, 1], [23, 28, 3.4, 4, 1]], (x) => 58 + (x % 4 === 1 ? 1 : 0) + (x > 22 ? 1 : 0))
    // Imprimé délavé : une patate et ses yeux
    const p = jute[5]
    s.stamp(15, 35, ['...ppppp..', '.pp.....p.', 'p...p....p', 'p......p.p', 'p..p.....p', '.p....p.p.', '..pp..pp..', '....pp....'], { p })
    // Pièce cousue, trou, bretelles en corde
    s.stamp(22, 49, ['kkkkk', 'kbabk', 'kabbk', 'kbbak', 'kkkkk'], { k: thread[5], a: tone('red', 0), b: tone('red', 1) }).stamp(11, 52, ['.kk', 'kkk', 'kk.'], { k: INK })
    for (let i = 0; i < 12; i++) s.px(14 + Math.round(i * 0.3), 20 + i, tone('rope', (i % 2) as 0 | 1)).px(15 + Math.round(i * 0.3), 20 + i, tone('rope', 2)).px(24 - Math.round(i * 0.3), 20 + i, tone('rope', (i % 2) as 0 | 1)).px(25 - Math.round(i * 0.3), 20 + i, tone('rope', 2))
  },
  head: (s, r) => {
    face(s, r)
    // Casserole retournée, manche vers l'arrière
    sculpt(s, [[shift([[13.6, 4], [8, 2.6], [1, 1.6], [0.6, 3.8], [7, 5.6], [13.6, 7]], 0, r), 1.8]], rampOf('dark'))
    s.px(2, 2 + r, INK).px(3, 3 + r, tone('steel', 0))
    sculpt(s, [[shift([[13, 8.4], [13.4, 0], [15, -1.6], [20, -2.2], [25, -1.6], [26.6, 0], [27, 8.4], [20, 9.2]], 0, r), 5]], rampOf('steel'), { bumps: [[16.6, 3, 1.1, 5, 1.6]] })
    s.rect(13, 7 + r, 15, 1, tone('steel', 0)).rect(13, 8 + r, 15, 2, tone('steel', 2)).rect(12, 9 + r, 17, 1, INK).stamp(21, 2 + r, ['.kk', 'kd.', '.d.'], { k: tone('steel', 2), d: tone('steel', 2) })
  },
}

/** Banquier véreux : costume rayé bien rempli, melon, cigare, et des billets qui dépassent. */
const pinstripe = (x: number, y: number): Ramp => (x % 3 === 0 && y % 7 !== 0 ? [tone('navy', 0), tone('silver', 2), tone('navy', 0), tone('navy', 0), tone('navy', 1), tone('navy', 2)] : rampOf('navy'))
const banker: Costume = {
  sleeve: 'navy', cuff: 'white', weave: pinstripe, rise: 1,
  legs: (s) => {
    legs(s, pinstripe)
    shoes(s, 'black')
    for (const x of [10, 23]) s.rect(x, 72, 6, 2, tone('white', 1)).rect(x, 72, 3, 1, tone('white', 0)).px(x + 5, 73, INK)
  },
  body: (s) => {
    sculpt(s, [[[[12.4, 21.4], [18, 19], [25, 20], [29, 23.6], [30.6, 31], [31.6, 39], [30.4, 46], [25, 49], [18.4, 48], [12, 49], [7.4, 46], [7, 38], [9, 30], [10, 24]], 11]], pinstripe, { bumps: [[14.4, 26, 3, 4, 0.8], [23.4, 26, 3.4, 4, 0.9], [18.6, 44, 1.2, 5, -1.4]] })
    for (let y = 40; y < 49; y++) s.px(18, y, INK)
    for (let x = 9; x < 31; x++) if (x < 17 || x > 20) s.px(x, 38, tone('navy', 2))
    // Liasse qui dépasse de la poche, une autre qui s'échappe
    s.stamp(22, 33, ['.kkkkkk.', 'kgGgggkk', 'kgg$ggGk', 'kggggGgk', 'kGgggggk'], { k: INK, g: tone('green', 0), G: tone('green', 1), $: tone('cream', 0) }).stamp(23, 31, ['.kkkkk', 'kggGgk'], { k: INK, g: tone('green', 1), G: tone('green', 2) })
    s.stamp(28, 50, ['kkkkk.', 'kgg$gk', '.kggGk', '..kkkk'], { k: INK, g: tone('green', 0), G: tone('green', 1), $: tone('cream', 0) })
    // Chaîne de montre en or
    for (const [x, y] of [[12, 40], [13, 41], [14, 42], [15, 42], [16, 41]] as const) s.px(x, y, tone('gold', 0)).px(x, y + 1, tone('gold', 2))
  },
  head: (s, r) => {
    face(s, r, 'skin', 'grey')
    s.rect(16, 18 + r, 7, 1, tone('white', 0)).rect(15, 19 + r, 10, 2, tone('navy', 1)).rect(15, 21 + r, 10, 1, INK)
    // Monocle et cigare allumé
    s.stamp(23, 11 + r, ['.gg.', 'gwbg', 'gbbg', '.gg.'], { g: tone('gold', 0), w: tone('white', 0), b: tone('blue', 0) }).px(24, 15 + r, tone('gold', 1)).px(23, 16 + r, tone('gold', 1))
    s.stamp(26, 15 + r, ['kkkkkk.', 'kllmmok', 'kkkkkk.'], { k: INK, l: tone('brown', 0), m: tone('brown', 1), o: tone('orange', 0) })
    s.stamp(30, 8 + r, ['.ww', 'ww.', '.w.', '..w', '.w.'], { w: tone('silver', 1) })
    // Chapeau melon
    const felt = rampOf('black')
    sculpt(s, [[shift([[14, 8.4], [14, 3.4], [16.4, 0], [20, -0.8], [23.8, 0], [26, 3.4], [26, 8.4], [20, 9]], 0, r), 6]], felt)
    sculpt(s, [[shift([[10.6, 6.2], [14, 7.4], [26, 7.4], [30, 6], [29, 9], [25, 10], [15, 10], [11.4, 8.8]], 0, r), 2]], felt)
    s.rect(15, 5 + r, 11, 2, tone('gold', 1)).rect(15, 5 + r, 4, 1, tone('gold', 0)).rect(15, 7 + r, 11, 1, INK)
  },
}

/** Déguisé en cactus, pot compris. Personne n'ose le contredire, ni le toucher. */
const ribs = (x: number, y: number): Ramp => (hash(x, y, 9) > 0.97 ? rampOf('green') : x % 4 === 0 ? dim(rampOf('green')) : rampOf('green'))
const cactus: Costume = {
  sleeve: 'green', weave: ribs, rise: 7,
  legs: (s) => {
    legs(s, rampOf('denim'))
    shoes(s, 'brown', 66)
  },
  body: (s) => {
    sculpt(s, [[[[12, 22], [18, 18.4], [25, 19], [29, 24], [30.4, 34], [31, 46], [30, 60], [18, 62], [8, 60], [7.4, 46], [8.4, 34], [9.6, 26]], 10]], ribs, { bumps: [12, 16, 20, 24, 28].map((x): Bump => [x, 40, 0.8, 22, -1.2]) })
    // Pot en terre cuite
    sculpt(s, [[[[8, 55], [30, 55], [28.4, 68], [27, 69.6], [11, 69.6], [9.6, 68]], 7]], rampOf('rust'))
    sculpt(s, [[[[6, 51.6], [32, 51.6], [32.4, 56], [31, 57], [7, 57], [5.6, 56]], 3]], rampOf('bronze'))
    for (let x = 10; x < 29; x += 4) s.stamp(x, 61, ['.w.', 'w.w'], { w: tone('cream', 0) })
    spines(s, 0, 22, 50)
  },
  head: (s, r) => {
    const skin = rampOf('skin')
    sculpt(s, [[shift([[11.6, 24], [11, 14], [11.6, 4], [15, -2], [20, -3.6], [25, -2], [28.4, 4], [29, 14], [28.4, 22], [20, 24]], 0, r), 8]], ribs, { bumps: [13, 17, 21, 25].map((x): Bump => [x, 8 + r, 0.8, 16, -1.1]) })
    // Le col se fond dans le corps
    for (let x = 13; x < 28; x++) for (let y = 22; y < 26; y++) if (s.get(x, y + r) === INK) s.px(x, y + r, ribs(x, y)[3])
    s.stamp(20, 7 + r, ['.kkkkkk.', 'kddccbbk', 'kdkkwkbk', 'kdcbbbbbk', 'kdchhcbak', 'kdhhihhbk', 'kdcckkck.', '.kdcccck.', '..kkkkk..'], { k: INK, a: skin[0], b: skin[1], c: skin[2], d: skin[4], w: tone('white', 0), h: tone('hair', 0), i: tone('hair', 1) })
    spines(s, r, -1, 18)
    // Une fleur, pour la séduction
    s.stamp(15, -7 + r, ['..kkk.k..', '.kapkpak.', 'kaapkpppk', 'kpkkykkpk', 'kppyyypdk', '.kkpykdk.', '..kdpdk..', '...kkk...'], { k: INK, a: tone('pink', 0), p: tone('pink', 1), d: tone('pink', 2), y: tone('gold', 0) })
  },
}
/** Épines en petites croix claires, sur le vert seulement. */
function spines(s: Sheet, r: number, from: number, to: number) {
  const green = new Set<string | undefined>(rampOf('green'))
  for (let y = from; y < to; y += 5) for (let x = 11 + (((y - from) / 5) % 2) * 4; x < 30; x += 8) {
    if (!green.has(s.get(x, y + r)) || !green.has(s.get(x + 1, y + r)) || !green.has(s.get(x - 1, y + r))) continue
    s.px(x, y + r, tone('cream', 0)).px(x - 1, y - 1 + r, tone('cream', 0)).px(x + 1, y - 1 + r, tone('cream', 0))
  }
}

/** Bandit masqué : maillot rayé, foulard sur le nez, et le butin sur le dos. */
const bars = (_x: number, y: number): Ramp => rampOf(y % 6 < 3 ? 'black' : 'cream')
const masked: Costume = {
  sleeve: 'cream', cuff: 'dark', weave: bars, rise: 0,
  legs: (s) => {
    legs(s, rampOf('slate'))
    for (const x of [12, 20]) s.stamp(x, 43, ['d...d', 'd...d', '.ddd.'], { d: rampOf('slate')[5] })
    shoes(s, 'dark', 63)
  },
  body: (s) => {
    sculpt(s, [[TORSO, 8]], bars, { bumps: BACKBONE })
    s.rect(12, 40, 15, 3, tone('dark', 1)).rect(12, 40, 15, 1, tone('dark', 0)).rect(12, 43, 15, 1, INK).stamp(21, 40, ['lm', 'md', 'dd'], keys('gold'))
    // Sac de butin, noué, sanglé en travers
    for (let i = 0; i < 9; i++) s.px(19 + i, 27 - i, tone('leather', 0)).px(19 + i, 28 - i, tone('leather', 1)).px(19 + i, 29 - i, INK)
    sculpt(s, [[[[12, 27], [16, 25.6], [20.4, 27], [25.4, 32], [26.6, 39], [24, 45], [17, 47], [10, 45.4], [7, 39], [8, 31.6]], 9]], rampOf('tan'), { bumps: [[13, 33, 1, 5, -1], [20, 32, 1, 4, -1.1], [22, 40, 1.2, 4, -0.8]] })
    sculpt(s, [[[[13, 27], [11, 22.6], [14, 23.4], [16, 21.6], [18, 23.4], [21, 22.4], [19.4, 27]], 2.4]], rampOf('tan'))
    s.rect(13, 26, 7, 1, tone('red', 1)).rect(13, 27, 7, 1, tone('red', 2))
    s.stamp(14, 32, ['..d..', '.dddd', 'd.d..', '.ddd.', '..d.d', 'dddd.', '..d..'], { d: tone('dark', 2) })
    // Un billet s'échappe
    s.stamp(6, 25, ['kkkkk', 'kgGgk', '.kggk', '..kkk'], { k: INK, g: tone('green', 0), G: tone('green', 1) })
  },
  head: (s, r) => {
    face(s, r)
    // Regard mauvais entre le chapeau et le foulard rouge, noué derrière
    s.stamp(21, 11 + r, ['kkkkkkk', 'cbkwkbk'], { k: INK, w: tone('white', 0), b: tone('skin', 0), c: tone('skin', 1) })
    s.stamp(17, 13 + r, ['kkkkkkkkkkk', 'krararraark', '.krrdrardrk', '.kdrrarrrk.', '..kddrrdk..', '...kddrk...', '....kkk....'], { k: INK, r: tone('red', 1), a: tone('red', 0), d: tone('red', 2) })
    s.stamp(11, 13 + r, ['.kkk...', 'krrrkkk', '.kkrrrd', '..krdk.', '.krdk..', '.kdk...', '..k....'], { k: INK, r: tone('red', 1), d: tone('red', 2) })
    s.stamp(14, 20 + r, ['kkkkkkkkkk'], { k: INK })
    const felt = rampOf('worn')
    sculpt(s, [[shift([[6, 8.4], [9, 7.4], [13, 7], [27, 7], [31, 7.6], [34, 9.4], [31, 10.4], [26, 10.4], [18, 10.8], [10, 10]], 0, r), 2.4]], felt)
    sculpt(s, [[shift([[14.6, 8], [14.6, 3], [16, 1], [18.6, 1.8], [21.4, 0.8], [24.4, 2], [25.2, 5], [25.2, 8], [20, 9]], 0, r), 5]], felt, { bumps: [[19, 2, 1.3, 2.6, -2]] })
    s.rect(15, 6 + r, 11, 2, tone('dark', 2))
  },
}

/** Fantôme de l'Ouest : long manteau en lambeaux, un trou dans le chapeau, et plus de jambes. */
const SPECTRE = ['#23405e', '#3f6f95', '#74abc9', '#b4dcea', '#f2fdff'].map(rgb)
function spectral(canvas: Sheet): Sheet {
  const out = new Sheet(canvas.width, canvas.height)
  canvas.cells.forEach((color, n) => {
    if (!color) return
    const x = n % canvas.width, y = Math.floor(n / canvas.width)
    // Le bas s'évapore, un pixel sur deux puis sur quatre
    if (y > canvas.height - 9 && (x + y) % 2) return
    const [r, g, b] = rgb(color), light = clamp(((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 1.2) * 4, i = Math.min(3, Math.floor(light))
    out.px(x, y, color === '#ffffff' ? color : toHex(mix(SPECTRE[i]!, SPECTRE[i + 1]!, light - i)))
  })
  return out
}
const ghost: Costume = {
  sleeve: 'duster', cuff: 'leather', skin: 'white', rise: 0, finish: spectral,
  legs: (s) => {
    // Une traîne de brume à la place des jambes
    sculpt(s, [[[[10, 50], [29, 50], [30, 60], [27, 67], [21, 71], [17, 75], [10, 77.6], [3, 78], [9, 74.6], [12.4, 70], [9.6, 65], [8.6, 58]], 6]], rampOf('cream'), { bumps: [[16, 62, 1.2, 9, -1.3], [23, 60, 1.2, 8, -1.2], [20, 62, 1.2, 8, 1]] })
  },
  body: (s) => {
    const coat = rampOf('duster')
    hang(s, [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 30], [26, 37], [28.4, 47], [31, 58], [33, 70], [18, 74], [6, 70], [8.4, 55], [11.4, 44], [12.4, 36], [11.2, 28], [10.8, 23.6]], 8, coat, [...BACKBONE.slice(0, 3), [13, 52, 1.1, 12, -1.5], [10.6, 54, 1.2, 10, 1], [21.4, 53, 1.1, 11, -1.4], [24, 52, 1.4, 11, 1.1], [27, 54, 1.1, 9, -1.4]], (x) => 60 + [0, 3, 5, 2, -2, 1, 4][x % 7]!)
    for (let y = 46; y < 60; y++) s.px(17, y, INK)
    for (let x = 12; x < 27; x++) s.px(x, 27, coat[4]).px(x, 26, coat[1])
    sculpt(s, [[[[12.6, 36.6], [26, 36.6], [26.4, 39.4], [12.2, 39.4]], 2]], rampOf('dark'))
    // Trois impacts : on comprend mieux
    for (const [x, y] of [[15, 31], [22, 29], [20, 34]] as const) s.stamp(x, y, ['.k.', 'kWk', '.k.'], { k: INK, W: '#ffffff' })
  },
  head: (s, r) => {
    face(s, r, 'white', 'grey')
    // Orbite creuse et bouche ouverte : houuu
    s.stamp(19, 11 + r, ['bbbbbbb.', 'bbbkkbk.', 'bbbkkbbk', 'bbbbbbk.', 'bbbkkbk.', 'bbbkkbk.', '.bbbbk..'], { k: INK, b: tone('white', 0) })
    sculpt(s, [[shift([[13.6, 20.6], [16.4, 18], [22.4, 18], [25, 20.4], [22, 22], [16.6, 22]], 0, r), 2.4]], rampOf('grey'))
    const felt = rampOf('worn')
    sculpt(s, [[shift([[5.4, 7], [9, 7.6], [13, 7], [27, 7], [31, 7.4], [34, 6], [32, 9.4], [26, 10.2], [18, 10.6], [10, 9.8]], 0, r), 2.4]], felt)
    sculpt(s, [[shift([[14.6, 8], [15, 3], [16.4, 0.8], [18.6, 1.6], [21.4, 0.4], [24, 1.8], [24.8, 5], [25, 8], [20, 9]], 0, r), 5]], felt)
    s.rect(15, 6 + r, 10, 2, tone('dark', 1))
    // On voit le ciel à travers
    s.stamp(19, 2 + r, ['.kk.', 'k  k', 'k  k', '.kk.'], { k: INK })
    for (const [x, y] of [[20, 3], [21, 3], [20, 4], [21, 4]] as const) s.px(x, y + r, undefined)
  },
}

/** Ronin : chapeau de paille conique, kimono à vagues, hakama, katana au côté. Il a gardé le revolver. */
const waves = (x: number, y: number): Ramp => {
  const row = Math.floor(y / 4), u = (x + (row % 2) * 3) % 6, v = y % 4
  return (v === 0 && u > 1 && u < 5) || (v === 1 && (u === 1 || u === 5)) ? [tone('blue', 0), tone('blue', 0), tone('blue', 0), tone('blue', 1), tone('blue', 2), tone('navy', 2)] : rampOf('navy')
}
const ronin: Costume = {
  sleeve: 'navy', weave: waves, rise: 8,
  legs: (s) => {
    for (const dx of [12.8, 0]) {
      const x = Math.round(dx)
      // Chaussettes blanches et sandales de paille
      sculpt(s, [[shift([[10.6, 66], [15.6, 66], [15.4, 73], [10.4, 73]], dx), 3], [shift(SHOE, dx), 3]], rampOf('white'))
      s.rect(9 + x, 77, 11, 1, tone('straw', 1)).rect(9 + x, 78, 11, 1, tone('straw', 2)).rect(9 + x, 79, 11, 1, INK)
      for (const [a, b] of [[14, 74], [15, 75], [16, 76], [12, 73], [11, 74]] as const) s.px(a + x, b, tone('red', 1))
    }
    // Hakama : pantalon large à plis
    const cloth = rampOf('slate')
    hang(s, [[12.6, 37], [26, 37], [28.4, 46], [31, 58], [33, 74], [18, 78], [5, 74], [7, 58], [10, 46]], 7, cloth, [[12, 56, 1, 13, -1.4], [14.6, 56, 1.1, 13, 1], [21, 56, 1, 13, -1.3], [24, 56, 1.1, 13, 1], [27.4, 58, 1, 12, -1.4]], (x) => 70 - Math.abs(x - 18.5) * 0.16)
    for (let y = 48; y < 71; y++) s.px(18, y, INK).px(19, y, y > 60 ? INK : cloth[5])
  },
  body: (s) => {
    // Fourreau du katana, dans le dos de la hanche
    sculpt(s, [[[[27, 38], [29, 40.4], [14, 48], [1.6, 56.6], [0.4, 54.4], [12, 45.4]], 1.8]], rampOf('black'))
    s.px(2, 54, tone('gold', 0)).px(2, 55, tone('gold', 1)).px(3, 54, tone('gold', 1))
    sculpt(s, [[[...TORSO.slice(0, 6), [27, 43.4], [11.8, 43.4], ...TORSO.slice(8)], 8]], waves, { bumps: BACKBONE })
    // Blason blanc entre les épaules
    s.stamp(18, 23, ['.www.', 'wwdww', 'wdddw', 'wwdww', '.www.'], { w: tone('white', 0), d: tone('navy', 2) })
    // Ceinture rouge nouée derrière
    s.rect(12, 37, 15, 4, tone('red', 1)).rect(12, 37, 15, 1, tone('red', 0)).rect(12, 40, 15, 1, tone('red', 2)).rect(12, 36, 15, 1, INK).rect(12, 41, 15, 1, INK)
    s.stamp(13, 35, ['.kkk.kkk.', 'kaarkarrk', 'krrdkrrdk', 'kddkrkddk', '.kkkrkkk.', '..krkrk..', '.krrkrdk.', '.krdkrdk.', '.kdk.kdk.', '.kk...kk.'], { k: INK, a: tone('red', 0), r: tone('red', 1), d: tone('red', 2) })
    // Garde et poignée tressée, devant la hanche
    sculpt(s, [[[[27.4, 37], [35, 32.6], [36.4, 34.6], [29, 39.6]], 1.6]], rampOf('cream'))
    for (const [x, y] of [[29, 37], [31, 36], [33, 35], [35, 34]] as const) s.px(x, y, INK).px(x + 1, y - 1, tone('red', 2))
    s.stamp(26, 35, ['.kk.', 'kllk', 'klmk', '.kmk', '..k.'], keys('gold'))
  },
  head: (s, r) => {
    face(s, r, 'skin', 'black')
    // Joue mal rasée au lieu de la moustache, cicatrice
    const skin = rampOf('skin')
    s.stamp(22, 15 + r, ['cbbbk', 'dcdkk', 'edek.'], { b: skin[1], c: skin[2], d: skin[4], e: tone('black', 1), k: INK }).px(22, 13 + r, tone('red', 2)).px(22, 14 + r, tone('red', 1))
    s.stamp(21, 11 + r, ['jkkkkkk', 'cbkwkbk'], { k: INK, w: tone('white', 0), b: skin[1], c: skin[2], j: tone('black', 1) })
    // Col croisé du kimono
    sculpt(s, [[shift([[13.8, 21], [16.4, 18], [22.6, 18], [25, 20.6], [22, 22], [16.6, 22.4]], 0, r), 2]], rampOf('white'))
    // Queue de cheval
    sculpt(s, [[shift([[14.4, 13], [16.6, 14], [15.6, 19], [13, 25], [9.6, 27.6], [10.8, 23], [12.4, 18]], 0, r), 2.2]], rampOf('black'))
    s.rect(13, 14 + r, 4, 1, tone('red', 1)).rect(13, 15 + r, 4, 1, tone('red', 2))
    // Chapeau conique en paille tressée
    const straw = (x: number, y: number): Ramp => ((x + y * 2) % 5 === 0 || y % 3 === 0 ? dim(rampOf('straw')) : rampOf('straw'))
    sculpt(s, [[shift([[4.4, 7.4], [9.6, 2.6], [15, -3], [19.4, -6.4], [23.6, -3], [28.6, 2.6], [33.4, 7.4], [30, 9.2], [19.6, 9.8], [7.6, 9.2]], 0, r), 7]], straw)
    for (let x = 6; x < 35; x++) if (x < 33 && s.get(x, 8 + r) !== INK && s.get(x, 8 + r)) s.px(x, 8 + r, tone('straw', 2))
    s.stamp(18, -8 + r, ['.kkk', 'kddk', '.kkk'], { k: INK, d: tone('red', 1) })
  },
}

/** Marshal : long cache-poussière blanc, grande étoile d'argent dans le dos, chapeau noir. */
const marshal: Costume = {
  sleeve: 'cream', cuff: 'black', rise: 0,
  legs: (s) => {
    legs(s, rampOf('slate'))
    shoes(s, 'black', 60)
    for (const dx of [12.8, 0]) s.stamp(6 + Math.round(dx), 73, ['.l.', 'lml', '.l.'], keys('gold'))
  },
  body: (s) => {
    const coat = rampOf('cream')
    hang(s, [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 30], [26, 37], [28, 47], [30, 58], [31.6, 70], [18, 74], [6, 70], [8.4, 56], [11.4, 45], [12.6, 36], [11.2, 28], [10.8, 23.6]], 8, coat, [...BACKBONE.slice(0, 2), [13, 52, 1.1, 10, -1.4], [15.2, 54, 1.1, 10, 1], [22, 53, 1.1, 10, -1.3], [25, 53, 1.3, 10, 1]], (x) => 65 - Math.abs(x - 18) * 0.2)
    for (let y = 45; y < 65; y++) s.px(18, y, y > 52 ? INK : coat[4])
    // Pèlerine courte, bordée de noir
    sculpt(s, [[[[12.4, 21.4], [18, 18.8], [25, 19.8], [28.8, 23.4], [29, 28.4], [20, 31], [10, 28.4], [10.6, 23.6]], 6]], coat)
    for (let x = 11; x < 29; x++) { const y = 28 + Math.round(2 - Math.abs(x - 19.5) * 0.24); s.px(x, y, tone('black', 1)) }
    // Grande étoile d'argent
    s.stamp(12, 30, ['......k......', '.....klk.....', '.....klk.....', 'kkkkkllmkkkkk', 'kllllllmmmmdk', '.kkllllmmmkk.', '...kllmmmk...', '...kllmmmk...', '..kllmkmmdk..', '..klkk.kkdk..', '..kk.....kk..'], { ...keys('silver'), l: '#ffffff' })
    s.rect(12, 42, 15, 2, tone('dark', 1)).rect(12, 42, 15, 1, tone('dark', 0)).stamp(17, 41, ['kkkk', 'klmk', 'kmdk', 'kkkk'], keys('gold'))
  },
  head: (s, r) => {
    face(s, r, 'skin', 'silver')
    // Foulard rouge impeccable
    sculpt(s, [[shift([[14.2, 21], [16.8, 18.2], [22.4, 18.2], [24.8, 20.6], [22, 22.2], [16.8, 22.2]], 0, r), 2.2]], rampOf('red'))
    const felt = rampOf('black')
    sculpt(s, [[shift([[5.4, 5.6], [9, 7.4], [13, 7.2], [27, 7.2], [31, 7], [34.4, 5], [32.6, 9], [26, 10.2], [18, 10.6], [10, 9.8]], 0, r), 2.4]], felt)
    sculpt(s, [[shift([[14.4, 8], [14.6, 2.6], [16.4, 0.4], [18.8, 1.6], [21.4, 0.2], [24.4, 1.6], [25.4, 5], [25.4, 8], [20, 9]], 0, r), 5]], felt, { bumps: [[19.2, 1.8, 1.3, 2.4, -2]] })
    s.rect(15, 6 + r, 11, 2, tone('silver', 1)).rect(15, 6 + r, 5, 1, '#ffffff').stamp(20, 4 + r, ['.k.', 'klk', 'lll', 'klk'], { k: INK, l: tone('gold', 0) })
  },
}

/** Billy à vapeur : un automate en cuivre bâti avec les restes d'un coffre-fort. Il siffle quand il s'énerve. */
const steam: Costume = {
  sleeve: 'bronze', cuff: 'gold', skin: 'steel', rise: 9,
  legs: (s) => {
    for (const dx of [12.8, 0]) {
      const x = Math.round(dx)
      sculpt(s, [[shift([[11, 42], [18.6, 42], [17.8, 56], [11, 56]], dx * 0.8), 3.6], [shift([[10.6, 60], [16.6, 60], [16.4, 73], [10.4, 73]], dx), 3]], rampOf('bronze'))
      s.disc(14 + dx * 0.95, 58, 3.6, 3.6, 'gold', { shade: 1 }).disc(14 + dx * 0.95, 58, 1, 1, 'dark', { shade: 0, ink: false })
      for (let y = 62; y < 73; y++) s.px(16 + x, y, tone('steel', y % 3 ? 1 : 0))
      s.spans([[72, 9 + x, 17 + x], [75, 9 + x, 20 + x], [77, 9 + x, 20 + x]], 'slate', { shade: 2 })
    }
  },
  body: (s) => {
    sculpt(s, [[[[12, 22], [18, 19.4], [25, 20], [29, 23.4], [29.6, 32], [28, 43], [11, 43], [9.6, 32], [10, 24.6]], 8]], rampOf('bronze'), { bumps: [[14, 28, 3, 6, 1]] })
    for (const y of [24, 40]) { for (let x = 11; x < 29; x++) if (s.get(x, y) !== INK) s.px(x, y, tone('gold', 0)).px(x, y + 1, tone('gold', 1)).px(x, y + 2, tone('gold', 2)); for (let x = 13; x < 28; x += 3) s.px(x, y + 1, INK) }
    // Foyer dans le dos, et sa grille
    s.spans([[28, 13, 25], [38, 13, 25]], 'dark', { shade: 0 })
    for (let y = 29; y < 38; y++) for (let x = 14; x < 25; x++) s.px(x, y, x % 3 === 1 ? INK : ['#fff0a0', '#ffc04a', '#f0702a', '#a82c1c'][Math.min(3, Math.floor((37 - y) / 3 + hash(x, y, 6) * 1.4))])
    // Manivelle à remonter
    s.limb([[27, 33], [32, 33]], 1, 'steel', { shade: 0 }).disc(33.4, 31, 2.4, 2.4, 'gold', { shade: 1 }).disc(33.4, 35.4, 2.4, 2.4, 'gold', { shade: 1 })
  },
  head: (s, r) => {
    // Cou à soufflet, tête en bouilloire, mâchoire articulée
    for (let y = 16; y < 21; y++) s.rect(17, y + r, 7, 1, tone('steel', y % 2 ? 0 : 2)).px(16, y + r, INK).px(24, y + r, INK)
    sculpt(s, [[shift([[13.4, 14], [13, 6], [15, 2.4], [20, 1.2], [25, 2.4], [27, 6], [27.2, 13], [25.4, 17], [15.6, 17]], 0, r), 6]], rampOf('bronze'), { bumps: [[16.6, 7, 1.4, 5, 1.4]] })
    for (let x = 14; x < 27; x++) s.px(x, 13 + r, x % 3 ? tone('bronze', 2) : tone('gold', 0))
    s.disc(23.6, 9 + r, 3.4, 3.4, 'gold', { shade: 1 }).disc(23.6, 9 + r, 1.8, 1.8, 'orange', { shade: 0 }).px(23, 8 + r, '#fff6c8')
    s.disc(15.4, 10 + r, 2.4, 2.4, 'steel', { shade: 1 })
    // Moustache en tôle, comme l'original
    s.stamp(20, 13 + r, ['.kkkkkk.', 'klllmmmk', 'kmmkkkmk', '.kk..kk.'], keys('slate'))
    // Un tuyau de poêle en guise de haut-de-forme
    s.spans([[2 + r, 9, 31], [4 + r, 9, 31]], 'slate', { shade: 3 })
    s.spans([[-6 + r, 15, 26], [2 + r, 15, 26]], 'slate', { shade: 3 }).spans([[-8 + r, 13, 28], [-6 + r, 13, 28]], 'gold', { shade: 2 }).spans([[-1 + r, 15, 26], [r, 15, 26]], 'red', { shade: 2 })
  },
}

/** Pelage de girafe : des taches brunes de travers, séparées par des lignes crème. */
const patches = (x: number, y: number): Ramp => {
  let [first, second] = [99, 99]
  const [cx, cy] = [Math.floor(x / 5), Math.floor(y / 5)]
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    const d = Math.hypot(x - (i + 0.2 + hash(i, j, 21) * 0.6) * 5, y - (j + 0.2 + hash(i, j, 22) * 0.6) * 5)
    if (d < first) [first, second] = [d, first]
    else if (d < second) second = d
  }
  return rampOf(second - first > 1 ? 'suede' : 'cream')
}

/** Girafe : une vraie, debout, qui a coincé un tout petit chapeau entre ses cornes. */
const giraffe: Costume = {
  sleeve: 'cream', weave: patches, skin: 'dark', rise: 28, tall: 19,
  legs: (s) => {
    for (const dx of [12.8, 0]) {
      sculpt(s, [[shift([[10.8, 40], [19, 40], [17.6, 52], [16.6, 60], [16, 73], [10.6, 73], [10.4, 61], [9.8, 52]], dx * 0.96), 4]], (x, y) => (y > 62 ? rampOf('cream') : patches(x, y)))
      // Sabots fendus
      const x = Math.round(dx)
      sculpt(s, [[shift([[10, 72], [16.2, 72], [18, 78], [9, 78]], dx), 3]], rampOf('dark'))
      s.rect(14 + x, 74, 1, 5, INK)
    }
  },
  body: (s) => {
    // Queue à toupet
    sculpt(s, [[[[12, 40], [7.4, 43], [4.6, 50], [6, 50.6], [9, 45], [13, 43]], 1.4]], rampOf('cream'))
    sculpt(s, [[[[4.4, 49], [7, 49.6], [6.4, 57], [4, 60], [2.6, 55]], 2]], rampOf('dark'))
    sculpt(s, [[TORSO, 8]], patches, { bumps: BACKBONE })
    // Ceinture de cow-boy
    s.rect(12, 39, 15, 4, tone('dark', 1)).rect(12, 39, 15, 1, tone('dark', 0)).rect(12, 38, 15, 1, INK).rect(12, 43, 15, 1, INK)
    s.stamp(16, 38, ['kkkkk', 'klllk', 'klkmk', 'kmmdk', 'kkkkk'], keys('gold'))
  },
  head: (s, r) => {
    const at = (p: readonly Point[]) => shift(p, 0, r)
    // Crinière, puis le cou
    sculpt(s, [[at([[11.6, 20], [12.6, 10], [14, 0], [14.8, -9], [18, -10], [18, 2], [16, 20]]), 2]], rampOf('ginger'), { fur: [0.7, 0.2] })
    sculpt(s, [[at([[13.4, 23], [15.2, 12], [16.6, 2], [17, -7], [24, -7], [24.6, 2], [25.2, 12], [27, 23]]), 5]], patches)
    // Bandana rouge à la base du cou, noué derrière
    sculpt(s, [[at([[8.4, 16], [13, 17.4], [13, 20], [9.6, 23]]), 1.8]], rampOf('red'))
    sculpt(s, [[at([[12.4, 16.6], [19, 18], [26.4, 16.4], [28, 19.4], [20, 22.6], [12, 20.6]]), 2.6]], rampOf('red'))
    for (const [x, y] of [[15, 19], [19, 20], [23, 19]] as const) s.px(x, y + r, tone('white', 0))
    // Oreille en arrière
    sculpt(s, [[at([[18, -9.4], [13.4, -13], [8.8, -13.4], [10, -10.4], [15.6, -7.4]]), 2]], rampOf('cream'))
    s.rect(12, -11 + r, 4, 1, tone('pink', 1))
    // Tête : front bombé, long museau
    sculpt(s, [[at([[16.6, -7], [17.6, -13], [22, -15.4], [26.6, -13.6], [30.4, -9.6], [35.4, -8], [37.6, -5], [35.8, -2], [30, -1.6], [24, -2.4], [18.6, -3.4]]), 5]], (x, y) => (x > 31 ? rampOf('worn') : x < 23 && y - r > -9 ? patches(x, y) : rampOf('cream')))
    // Naseau, sourire en coin, brin d'herbe
    s.px(35, -6 + r, INK).px(34, -6 + r, tone('dark', 1))
    for (const [x, y] of [[29, -4], [30, -3], [31, -3], [32, -3], [33, -3], [34, -3], [35, -4]] as const) s.px(x, y + r, INK)
    for (const [x, y] of [[36, -3], [37, -2], [38, -2], [39, -3], [40, -4]] as const) s.px(x, y + r, tone('green', x % 2 ? 1 : 0))
    // Grand œil à longs cils
    s.stamp(22, -13 + r, ['k.k.k.', '.kkkkk', 'kwkkwk', 'kwkkkk', '.kkkk.'], { k: INK, w: tone('white', 0) })
    // Cornes à bouts noirs, à travers le bord du chapeau
    for (const [x, lean] of [[17, -1], [26, 1]] as const) {
      sculpt(s, [[at([[x - 1, -14], [x + 1.4, -14], [x + 1.4 + lean, -21], [x - 1 + lean, -21]]), 1.6]], rampOf('cream'))
      s.disc(x + lean, -22 + r, 1.9, 1.9, 'dark')
    }
    const felt = rampOf('felt')
    sculpt(s, [[at([[12, -17.4], [15, -16], [28, -16], [31.4, -17.6], [29.6, -14.4], [21.6, -13.6], [13.6, -14.4]]), 1.8]], felt)
    sculpt(s, [[at([[18.6, -15.4], [18.8, -20.6], [20.4, -22], [21.8, -21], [23.4, -22], [24.6, -20.4], [24.8, -15.4]]), 3]], felt)
    s.rect(19, -17 + r, 6, 1, tone('red', 1))
  },
}

/** Poussière : pistolero de western spaghetti, original. Veste indigo courte, cartouchières croisées, chapeau couleur de sable. */
const drifter: Costume = {
  sleeve: 'indigo', cuff: 'leather', skin: 'tawny', rise: 3,
  legs: (s) => {
    // Pantalon gris à bande rouille, hautes bottes, poussière jusqu'aux genoux
    legs(s, (x, y) => (y > 46 && (x === 12 || x === 27) ? rampOf('rust') : rampOf('slate')))
    shoes(s, 'brown', 59)
    for (const dx of [12.8, 0]) {
      const x = Math.round(dx)
      s.stamp(7 + x, 73, ['.l.', 'lml', '.l.'], keys('steel'))
      for (let j = 64; j < 78; j++) for (let i = 10; i < 19; i++) { const c = s.get(i + x, j); if (c && c !== INK && hash(i + x, j, 14) < (j - 62) / 34) s.px(i + x, j, tone('duster', 0)) }
    }
  },
  body: (s) => {
    const coat = rampOf('indigo')
    // Large ceinture d'étoffe rouille, dont un pan flotte
    sculpt(s, [[[[12.2, 35], [26.6, 35], [27, 43], [12, 43]], 3]], rampOf('rust'))
    for (const y of [38, 41]) for (let x = 13; x < 26; x++) s.px(x, y, tone('rust', 2))
    hang(s, [[12.4, 40], [16.6, 40], [16, 48], [14, 60], [9.6, 60], [11, 48]], 2, rampOf('rust'), [], (x) => 54 + (x % 2))
    // Veste coupée à la taille, délavée aux épaules
    hang(s, [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 29], [26.4, 36], [27, 46], [12, 46], [12.6, 36], [11.2, 28], [10.8, 23.6]], 7, coat, BACKBONE.slice(0, 3), () => 37)
    for (let x = 12; x < 28; x++) for (let y = 21; y < 25; y++) { const c = s.get(x, y); if (c && c !== INK && hash(x, y, 15) > 0.55 + (y - 21) * 0.1) s.px(x, y, tone('duster', 1)) }
    // Deux cartouchières en croix
    for (const way of [1, -1]) for (let i = 0; i < 15; i++) {
      const x = way > 0 ? 12 + i : 26 - i, y = 22 + i
      s.px(x, y - 1, INK).px(x, y, tone('leather', 1)).px(x, y + 1, tone('leather', 2)).px(x, y + 2, INK)
      if (i % 2) s.px(x, y, tone('gold', 0)).px(x, y + 1, tone('gold', 1))
    }
    // Étui bas sur la cuisse
    sculpt(s, [[[[23.6, 43], [28, 42.4], [29.4, 47], [28.4, 54], [25, 54]], 2.2]], rampOf('leather'))
    s.rect(24, 46, 5, 1, tone('steel', 0))
  },
  head: (s, r) => {
    face(s, r, 'tawny', 'dark')
    // Mâchoire mal rasée, bouche serrée sur une allumette, œil réduit à une fente
    const skin = rampOf('tawny'), stubble = tone('dark', 0)
    s.stamp(20, 14 + r, ['cbbbbk', 'ccbbbk', 'cxcxkkk', 'xcxcxk', '.kxkk.'], { b: skin[1], c: skin[2], x: stubble, k: INK })
    s.stamp(21, 10 + r, ['ddddddd', 'kkkkkkk', 'ckwkkbk', 'cbdddbk'], { k: INK, w: tone('white', 0), b: skin[1], c: skin[2], d: skin[4] })
    for (const [x, y] of [[26, 16], [27, 16], [28, 15], [29, 15]] as const) s.px(x, y + r, tone('straw', 0))
    s.px(30, 14 + r, tone('red', 1))
    // Col relevé
    sculpt(s, [[shift([[14, 21.6], [14.4, 16.4], [17, 15.4], [18.6, 18.4], [23, 18.6], [25.4, 20.6], [22, 22.2], [17, 22.4]], 0, r), 2.2]], rampOf('indigo'))
    // Haut chapeau pincé, bord large qui plonge devant, bande en peau de serpent
    const felt = (x: number, y: number): Ramp => (hash(x, y, 16) > 0.93 ? dim(rampOf('tan')) : rampOf('tan'))
    sculpt(s, [[shift([[14, 8], [13.8, 2], [15.4, -1.6], [18.4, -0.4], [21.6, -2.6], [24.8, -0.6], [25.8, 8], [20, 9]], 0, r), 5]], felt, { bumps: [[18.6, 1.4, 1.2, 3, -2.2]] })
    for (let x = 14; x < 26; x++) for (let y = 5; y < 7; y++) s.px(x, y + r, (x + y) % 3 ? tone('snake', 2) : tone('black', 1))
    sculpt(s, [[shift([[4.6, 5.6], [8.4, 7.2], [14, 7], [26, 7], [31.4, 8], [36, 11.4], [32, 11.4], [26, 10], [14, 10], [8, 9.2]], 0, r), 2.2]], felt)
  },
}

/** Couleurs de la lave, du cœur au bord. */
export const LAVA = ['#fff2a8', '#ffc23a', '#ff7a22', '#d23a1a', '#7c1c18'] as const
const flat = (c: string): Ramp => [c, c, c, c, c, c] as unknown as Ramp
/** Tissu noir fendu de lave : des plaques, et le feu dans les fentes, de plus en plus large vers le bas. */
const cracked = (from: number, to: number, base: Material = 'black') => (x: number, y: number): Ramp => {
  const [u, v] = [x / 5.2, y / 6.6]
  let [first, second] = [9, 9]
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const [i, j] = [Math.floor(u) + a, Math.floor(v) + b], d = Math.hypot(i + 0.15 + hash(i, j, 21) * 0.7 - u, j + 0.15 + hash(i, j, 22) * 0.7 - v)
    if (d < first) [first, second] = [d, first]; else if (d < second) second = d
  }
  const heat = Math.max(0, Math.min(1, (y - from) / (to - from))), gap = second - first, wide = 0.03 + heat * 0.15
  return gap < wide * 0.5 ? flat(LAVA[heat > 0.55 ? 0 : 1]) : gap < wide ? flat(LAVA[heat > 0.4 ? 2 : 3]) : gap < wide + 0.07 ? flat(LAVA[4]) : rampOf(base)
}
/** Une langue de feu : pied, hauteur, largeur, et de quel côté elle penche. */
function flame(s: Sheet, x: number, y: number, h: number, w: number, lean: number) {
  for (let j = 0; j < h; j++) {
    const k = j / h, half = (w / 2) * (1 - k) ** 0.8 * (0.75 + 0.25 * Math.sin(j * 1.3 + x)), cx = x + lean * k * k
    for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) s.px(i, y - j, LAVA[Math.abs(i - cx) < half * 0.4 && k < 0.5 ? (k < 0.25 ? 0 : 1) : k > 0.75 ? 3 : 2]!)
  }
}

/** Cavalier de braise : la récompense du bout de la Ligne. Long manteau noir fendu de lave, pas de visage, deux yeux qui brûlent. */
const ember: Costume = {
  sleeve: 'black', cuff: 'dark', skin: 'black', weave: cracked(18, 56), rise: 12,
  legs: (s) => {
    legs(s, cracked(30, 78, 'dark'))
    shoes(s, 'black', 60)
    // Le sol brûle sous ses semelles, éperons rougis
    for (const dx of [12.8, 0]) {
      const x = Math.round(dx)
      for (let i = 9; i < 20; i++) s.px(i + x, 78, LAVA[i % 3 ? 2 : 1]!)
      s.stamp(6 + x, 72, ['..o.', '.oyo', 'oyyo', '.oo.'], { o: LAVA[2], y: LAVA[0] })
    }
  },
  body: (s) => {
    const coat = cracked(24, 74)
    // Manteau jusqu'aux chevilles, ourlet en lambeaux qui se consume
    const hem = (x: number) => 70 - Math.abs(x - 17) * 0.2 + hash(x, 3, 31) * 5 - (x % 5 === 0 ? 4 : 0)
    hang(s, [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.4, 30], [25.4, 37], [27.4, 46], [30, 56], [33, 68], [33, 82], [18, 84], [2, 82], [3.6, 68], [8, 56], [11.6, 45], [13, 37], [11.2, 29], [10.8, 23.6]], 6, coat, [[14.4, 26, 3, 4, 1.1], [22.6, 26, 3.4, 4, 1.2], [18, 31, 1.4, 8, -1.3], [13, 54, 1.2, 10, 1.1], [22, 54, 1.2, 10, -1.3]], hem)
    for (let x = 0; x < s.width; x++) for (let y = 58; y < 78; y++) {
      const c = s.get(x, y)
      if (c === INK && y === Math.round(hem(x))) { s.px(x, y, LAVA[1]!); if (s.get(x, y - 1) !== INK && s.get(x, y - 1)) s.px(x, y - 1, LAVA[2]!); if (hash(x, y, 5) > 0.5 && s.get(x, y - 2)) s.px(x, y - 2, LAVA[3]!) }
    }
    // Fente du dos, noire, un bord rougi
    for (let y = 46; y < 68; y++) s.px(17, y, INK).px(18, y, y > 54 ? INK : LAVA[4]).px(y > 54 ? 19 : 18, y, LAVA[y > 62 ? 2 : 4]!)
    // Ceinture à boucle en fer à cheval
    s.rect(12, 38, 15, 3, tone('dark', 1)).rect(12, 37, 15, 1, INK).rect(12, 41, 15, 1, INK)
    s.stamp(16, 36, ['.kkk.', 'kgkgk', 'kgkgk', 'kgggk', '.kkk.'], { k: INK, g: LAVA[1] })
  },
  head: (s, r) => {
    // L'écharpe de feu qui claque derrière lui
    for (const [from, len, thick, dy] of [[19, 17, 3.4, 0], [22, 13, 2.6, 0.8]] as const) for (let i = 0; i < len; i++) {
      const k = i / len, mid = from + Math.sin(i * 0.62 + dy * 3) * (0.6 + k * 1.6) - k * 3, half = thick * (1 - k) ** 0.7
      for (let y = Math.round(mid - half); y <= Math.round(mid + half); y++) s.px(16 - i, y + r, LAVA[y > mid + half * 0.4 ? 3 : Math.abs(y - mid) < half * 0.45 && k < 0.6 ? 1 : 2]!)
    }
    // Pas de visage : du noir et deux yeux
    sculpt(s, [[shift(NECK, 0, r), 3]], rampOf('black'), { darker: 1 })
    sculpt(s, [[shift(FACE, 0, r), 4]], rampOf('black'), { darker: 2 })
    s.stamp(18, 10 + r, ['o.......', 'royo.oy.', '.ryyoyyr', '..rr.rr.'], { r: LAVA[3], o: LAVA[2], y: LAVA[0] })
    // Col montant, liseré rouge
    sculpt(s, [[shift([[12.6, 22], [12.4, 14], [15, 13], [18.4, 18.4], [23, 18.8], [26, 17], [26.4, 21], [22, 22.6], [17, 23]], 0, r), 2.4]], rampOf('black'))
    for (const [x, y] of [[13, 14], [14, 14], [15, 15], [16, 16], [17, 17], [18, 18]] as const) s.px(x, y + r, LAVA[2]!)
    // Des flammes sortent de la calotte, puis le chapeau, dont le bord se consume
    for (const [x, h, w, lean] of [[15, 11, 5, -5], [24, 9, 4, -4], [19.5, 14, 6, -6]] as const) flame(s, x, 1 + r, h, w, lean)
    const felt = rampOf('black')
    sculpt(s, [[shift([[14, 8], [13.6, 1], [15.4, -2.4], [18.4, -0.8], [21.6, -3], [25, -1.2], [26, 8], [20, 9]], 0, r), 5]], (x, y) => (y - r < 0 && hash(x, y, 12) > 0.7 ? flat(LAVA[3]) : felt), { bumps: [[18.6, 1.4, 1.2, 3, -2.2]] })
    s.rect(14, 5 + r, 12, 2, LAVA[2]).rect(15, 5 + r, 6, 1, LAVA[1])
    for (const x of [17, 21, 24]) s.px(x, 6 + r, INK)
    sculpt(s, [[shift([[3.4, 4.6], [8.4, 7], [14, 7], [26, 7], [32, 7.4], [37.4, 10.6], [32, 11.4], [26, 10], [14, 10], [7, 9.6]], 0, r), 2.2]], felt)
    for (let x = 2; x < 40; x++) for (let y = 14 + r; y > 3 + r; y--) if (s.get(x, y) === INK && (x < 12 || x > 27) && s.get(x, y - 1)) { if (hash(x, 2, 9) > 0.3) s.px(x, y, LAVA[hash(x, 4, 9) > 0.5 ? 1 : 2]!); break }
  },
  finish: (s) => {
    // Des braises montent autour de lui
    for (const [x, y, k] of [[2, 34, 1], [5, 47, 2], [1, 58, 1], [36, 62, 2], [34, 50, 3], [38, 74, 1], [4, 8, 2], [9, 2, 3], [30, 6, 2], [33, 14, 1], [6, 70, 0], [37, 40, 2]] as const) if (!s.get(x, y)) { s.px(x, y, LAVA[k]!); if (k < 2 && !s.get(x + 1, y)) s.px(x + 1, y, LAVA[k + 1]!) }
    return s
  },
}

export const COSTUMES = { undertaker, chicken, redhead, potato, banker, cactus, masked, ghost, ronin, marshal, steam, giraffe, drifter, ember } as const satisfies Record<string, Costume>
export type CostumeId = keyof typeof COSTUMES
