import { INK, type Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Dusty Billy vu de dos (42 × 80), l'arme levée vers le fond de la rue (GDD §14.2).
 * Chaque emplacement a six niveaux : une matière, et parfois une forme différente.
 */
export const BILLY_LAYERS = ['pants', 'boots', 'vest', 'belt', 'scarf', 'hat', 'revolver'] as const
export type BillyLayer = (typeof BILLY_LAYERS)[number]

interface Hat { felt: Material; band: Material; brim: number }
interface Vest { kind: 'none' | 'vest' | 'jacket' | 'coat' | 'poncho' | 'fringed'; cloth: Material; sleeve: Material; cuff?: Material }
interface Belt { strap: Material; metal: Material; kind: 'string' | 'plain' | 'bullets' | 'conchos' }
interface Boots { leather: Material; kind: 'clogs' | 'work' | 'spurs'; metal: Material }
interface Gun { metal: Material; grip: Material; kind: 'toy' | 'small' | 'colt' }

const HATS: readonly (Hat | null)[] = [
  null,
  { felt: 'straw', band: 'worn', brim: 10 },
  { felt: 'worn', band: 'dark', brim: 9 },
  { felt: 'felt', band: 'dark', brim: 13 },
  { felt: 'black', band: 'red', brim: 13 },
  { felt: 'gold', band: 'dark', brim: 13 },
]
const SCARVES: readonly (Material | null)[] = [null, 'blue', 'red', 'purple', 'pink', 'gold']
const VESTS: readonly Vest[] = [
  { kind: 'none', cloth: 'cream', sleeve: 'cream' },
  { kind: 'vest', cloth: 'brown', sleeve: 'cream' },
  { kind: 'jacket', cloth: 'suede', sleeve: 'suede' },
  { kind: 'coat', cloth: 'duster', sleeve: 'duster', cuff: 'leather' },
  { kind: 'poncho', cloth: 'olive', sleeve: 'cream', cuff: 'leather' },
  { kind: 'fringed', cloth: 'gold', sleeve: 'gold', cuff: 'dark' },
]
const BELTS: readonly (Belt | null)[] = [
  null,
  { strap: 'rope', metal: 'rope', kind: 'string' },
  { strap: 'leather', metal: 'steel', kind: 'plain' },
  { strap: 'dark', metal: 'gold', kind: 'bullets' },
  { strap: 'dark', metal: 'silver', kind: 'conchos' },
  { strap: 'dark', metal: 'gold', kind: 'conchos' },
]
const PANTS: readonly Material[] = ['rags', 'red', 'denim', 'tan', 'leather', 'snake']
const BOOTS: readonly (Boots | null)[] = [
  null,
  { leather: 'wood', kind: 'clogs', metal: 'wood' },
  { leather: 'brown', kind: 'work', metal: 'steel' },
  { leather: 'leather', kind: 'spurs', metal: 'steel' },
  { leather: 'croc', kind: 'spurs', metal: 'steel' },
  { leather: 'dark', kind: 'spurs', metal: 'gold' },
]
const GUNS: readonly (Gun | null)[] = [
  null,
  { metal: 'red', grip: 'wood', kind: 'toy' },
  { metal: 'rust', grip: 'dark', kind: 'small' },
  { metal: 'steel', grip: 'leather', kind: 'colt' },
  { metal: 'steel', grip: 'white', kind: 'colt' },
  { metal: 'gold', grip: 'white', kind: 'colt' },
]

/** Revolver pointé vers le haut et la droite ; la crosse est en bas à gauche. */
const GUN_UP = {
  colt: ['........kk', '.......kllk', '......klmk', '.....klmk', '....klmk', '..kklmk', '.klmmkk', '.kmdmdk', '.kkmdmk', '..kggk', '..kggk'],
  small: ['', '', '', '......kk', '.....kllk', '....klmk', '..kklmk', '.klmmkk', '.kkmdmk', '..kggk', '..kggk'],
  toy: ['', '.......kkk', '......kwwk', '.....kkwk', '....klmk', '..kklmk', '.klmmkk', '.kmmmk', '.kkmdk', '..kggk', '..kggk'],
}

export function billyCanvas(levels: Partial<Record<BillyLayer, number>>): Canvas {
  const at = (layer: BillyLayer) => levels[layer] ?? 0
  const hat = HATS[at('hat')]
  const scarf = SCARVES[at('scarf')]
  const vest = VESTS[at('vest')]
  const belt = BELTS[at('belt')]
  const pants = PANTS[at('pants')]
  const boots = BOOTS[at('boots')]
  const gun = GUNS[at('revolver')]
  const AXIS = 38
  const long = vest.kind === 'coat'
  const s = new Sheet(42, 80)

  // Bras armé, derrière le corps
  if (gun) s.stamp(32, 8, GUN_UP[gun.kind], keys(gun.metal, { g: tone(gun.grip), w: tone('wood', 0) }))
  s.limb([[35, 21], [35, 20]], 1.8, 'skin', { shade: 1 })
  s.limb([[26, 24], [32, 29], [34, 25]], 2.2, vest.sleeve)
  if (vest.cuff) s.limb([[33, 24], [36, 23]], 1.4, vest.cuff, { shade: 1 })

  // Jambes longues, légèrement écartées
  s.both(AXIS, [[46, 12, 18], [54, 12, 17], [66, 10, 15]], pants)
  s.spans([[38, 13, 25], [42, 12, 26], [47, 12, 26]], pants, { shade: 3 })
  s.rect(19, 46, 1, 3, INK).px(19, 45, tone(pants, 2))
  const level = at('pants')
  if (level === 1) s.stamp(16, 42, ['ddddddd', 'dw...wd', 'd.....d', '.ddddd.'], keys(pants, { w: tone('white', 1) }))
  else if (!long && vest.kind !== 'poncho') for (const x of [13, 21]) s.stamp(x, 43, ['dddd', 'd..d', '.dd.'], keys(pants))
  if (level === 3) for (let y = 43; y < 62; y++) s.px(12 - Math.round((y - 43) * 0.08), y, tone('gold', 0)).px(26 + Math.round((y - 43) * 0.08), y, tone('gold', 1))
  if (level >= 4) {
    // Chaps : franges au bord, écailles pour la peau de crotale
    for (let y = 45; y < 64; y += 2) s.px(10 - Math.round((y - 45) * 0.06), y, tone(pants, 1)).px(28 + Math.round((y - 45) * 0.06), y, tone(pants, 2))
    if (level === 5) for (let y = 48; y < 62; y++) for (const x of [13, 15, 23, 25]) if ((x + y) % 3 === 0) s.px(x, y, tone('dark', 0))
  }
  for (const [x, y] of [[14, 57], [15, 58], [24, 57], [23, 58]]) s.px(x, y, tone(pants, 2))

  if (boots && boots.kind !== 'clogs') {
    const top = boots.kind === 'work' ? 66 : 61
    s.both(AXIS, [[top, 10, 16], [top + 3, 10, 15], [71, 10, 14], [75, 9, 14], [77, 8, 14]], boots.leather)
    for (const x of [10, 22]) s.stamp(x, top, ['l.ll.ll', '..dd...'], keys(boots.leather))
    for (const x of [9, 23]) s.stamp(x, 73, ['kkkkkk', '......', '......', '......', 'kkkkkk'], keys(boots.leather))
    if (boots.kind === 'spurs') for (const x of [9, 23]) s.stamp(x, 74, ['..lm..', '.l.m..'], keys(boots.metal))
    if (at('boots') === 4) for (let y = 65; y < 73; y += 2) s.px(12, y, tone('croc', 0)).px(13, y + 1, tone('croc', 2)).px(25, y, tone('croc', 0)).px(26, y + 1, tone('croc', 2))
  } else {
    s.both(AXIS, [[64, 11, 14], [75, 10, 13], [77, 8, 13]], 'skin')
    s.both(AXIS, [[58, 11, 16], [66, 10, 15]], pants)
    for (const x of [10, 23]) s.stamp(x, 67, ['m.mm.', '...m.'], keys(pants))
    if (boots) s.both(AXIS, [[73, 9, 14], [76, 8, 14], [77, 8, 14]], boots.leather)
  }

  // Buste en V
  if (!long) s.spans([[19, 15, 23], [21, 11, 27], [25, 11, 27], [33, 13, 25], [38, 13, 25]], 'cream', { shade: 3 })
  if (vest.kind === 'none') {
    // Bretelles croisées
    for (let i = 0; i < 19; i++) for (const w of [0, 1] as const) {
      const dx = Math.round(i * 0.5)
      s.px(14 + dx + w, 20 + i, tone('leather', w === 0 ? 1 : 2)).px(24 - dx - w, 20 + i, tone('leather', w === 0 ? 1 : 2))
    }
  }
  if (vest.kind === 'vest') {
    s.spans([[19, 15, 23], [21, 13, 25], [38, 13, 25]], vest.cloth, { shade: 3 })
    s.rect(19, 21, 1, 11, tone(vest.cloth, 2)).stamp(15, 33, ['dddllldd', '...ll...'], keys(vest.cloth))
    s.stamp(14, 23, ['kkkkk', 'kbbbk', 'kbbbk', 'kkkkk'], { k: tone('dark', 1), b: tone('blue', 1) }).stamp(21, 28, ['rrrr', 'rrrr', 'rrrr'], { r: tone('orange', 1) })
  }
  if (vest.kind === 'jacket' || vest.kind === 'fringed') {
    s.spans([[19, 15, 23], [21, 11, 27], [25, 11, 27], [34, 13, 25], [40, 12, 26]], vest.cloth, { shade: 3 })
    s.rect(12, 26, 14, 1, tone(vest.cloth, 2)).rect(19, 27, 1, 12, tone(vest.cloth, 2))
    if (vest.kind === 'fringed') {
      for (let x = 13; x < 26; x += 2) s.rect(x, 27, 1, 3, tone('gold', 0)).rect(x, 41, 1, 3, tone('gold', x % 4 === 1 ? 1 : 2))
      s.stamp(16, 21, ['..r.r..', 'r.rrr.r', '..rrr..', '...r...'], { r: tone('red', 1) })
    }
  }

  // Ceinture et étui
  if (belt && !long) {
    const y = vest.kind === 'jacket' || vest.kind === 'fringed' ? 37 : 39
    if (belt.kind === 'string') s.rect(12, y + 1, 15, 1, tone('rope', 1)).stamp(22, y + 1, ['l.l', 'l.l', '..l'], keys('rope'))
    else s.spans([[y, 13, 26], [y + 2, 12, 27]], belt.strap, { shade: 1 })
    if (belt.kind === 'bullets') for (let x = 14; x < 26; x += 2) s.px(x, y, tone('gold', 0)).px(x, y + 1, tone('gold', 1))
    if (belt.kind === 'conchos') for (const x of [14, 18, 22]) s.stamp(x, y, ['lm', 'md'], keys(belt.metal))
    if (belt.kind !== 'string') s.spans([[y + 2, 25, 28], [y + 13, 26, 28]], 'dark', { shade: 1 }).px(27, y + 6, tone(belt.metal, 0))
  }

  if (long) {
    s.spans([[19, 15, 23], [21, 11, 27], [25, 11, 27], [36, 13, 25], [50, 11, 27], [65, 7, 31], [66, 9, 29]], vest.cloth, { shade: 3 })
    for (let y = 43; y < 67; y++) s.rect(19, y, y > 57 ? 2 : 1, 1, INK) // fente
    const fold = (x: number, y0: number, y1: number, shade: 0 | 2) => {
      for (let y = y0; y < y1; y++) s.px(x + Math.round((y - y0) * (x < 19 ? -0.14 : 0.14)), y, tone(vest.cloth, shade))
    }
    for (const [x, y] of [[14, 44], [17, 50], [22, 48], [25, 46]]) fold(x, y, 65, 2)
    fold(15, 46, 62, 0)
    fold(23, 50, 63, 0)
    s.stamp(13, 37, ['ddddllllldddd', '....ddddd....'], keys(vest.cloth)).rect(12, 27, 15, 1, tone(vest.cloth, 2))
    if (belt && belt.kind !== 'string') s.stamp(17, 37, ['lmmd', 'mddd'], keys(belt.metal))
  }

  // Bras gauche, le long du corps
  s.limb([[7, 43], [7, 45]], 1.6, 'skin', { shade: 1 }).px(6, 47, INK).px(8, 47, INK)
  s.limb([[11, 24], [8, 32], [7, 40]], 2.2, vest.sleeve)
  if (vest.kind === 'fringed') for (let y = 28; y < 39; y += 2) s.px(4 + (y < 33 ? 1 : 0), y, tone('gold', 0))
  if (vest.cuff) s.limb([[6, 40], [8, 40]], 1.5, vest.cuff, { shade: 1 })

  if (vest.kind === 'poncho') {
    const cloth = (x: number, y: number) => ponchoCloth(x - 19, y)
    s.spans([[18, 16, 22], [20, 12, 26], [22, 9, 29], [28, 7, 31], [36, 6, 32], [38, 9, 29], [46, 18, 20], [47, 19, 19]], 'olive', { tint: cloth })
    for (const [x, y0, y1] of [[12, 27, 38], [15, 30, 41], [19, 24, 45], [23, 30, 41], [26, 27, 38]]) for (let y = y0; y < y1; y++) if (y % 5) s.px(x, y, tone(cloth(x, y), 2))
  }

  // Tête, foulard, chapeau
  s.spans([[13, 17, 21], [19, 17, 21]], 'skin')
  if (scarf) {
    s.spans([[17, 15, 23], [19, 14, 24]], scarf, { shade: 3 }).stamp(16, 18, ['..kkk..', '.klmdk.', '..kmk..', '.klkdk.', '.kmkdk.', '..k.k..'], keys(scarf))
    if (at('scarf') === 1) for (const [x, y] of [[15, 18], [17, 17], [21, 17], [23, 18]]) s.px(x, y, tone('white', 0))
    if (at('scarf') === 4) for (const x of [15, 17, 22]) s.px(x, 18, tone('red', 1))
  }
  s.shape((x, y) => (x === 14 || x === 24) && (y === 11 || y === 12), 'skin')
  s.spans([[7, 17, 21], [8, 16, 22], [9, 15, 23], [12, 15, 23], [13, 16, 22], [15, 17, 21]], 'hair').stamp(17, 11, ['l..l.', '.l..d', '..l..'], keys('hair'))
  if (hat) {
    const [l, r] = [19 - hat.brim, 19 + hat.brim]
    s.spans([[1, 16, 22], [3, 15, 23], [7, 15, 23]], hat.felt, { shade: 3 })
    if (at('hat') === 2) s.stamp(15, 1, ['...kk...', '..dddk..', '...dd...'], keys(hat.felt))
    else s.rect(19, 1, 1, 2, tone(hat.felt, 2)).px(18, 2, tone(hat.felt, 2)).px(19, 0, undefined)
    s.shape((x, y) => (y === 6 || y === 7) && x >= 15 && x <= 23, hat.band, { shade: 3 })
    const curled = hat.brim > 11
    s.shape((x, y) => (curled && y === 7 && ((x >= l && x <= l + 2) || (x >= r - 2 && x <= r))) || (y === 8 && x >= l + 1 && x <= r - 1) || (y === 9 && x >= l + 4 && x <= r - 4), hat.felt, { shade: 3 })
    if (at('hat') === 1) s.px(17, 3, INK).px(18, 4, INK).px(21, 4, tone('straw', 0)).px(11, 7, tone('straw', 1)).px(28, 10, tone('straw', 1)).px(14, 10, tone('straw', 2))
  }
  return s
}

/** Rayures du poncho, en V. `dx` : distance au milieu du dos. */
function ponchoCloth(dx: number, y: number): Material {
  const b = y + Math.round(Math.abs(dx) * 0.6)
  if (b >= 44 || b === 25 || b === 26) return 'leather'
  if (b === 42 || b === 43 || b === 29 || b === 36) return 'cream'
  if (b < 30 || b > 35) return 'olive'
  const step = (dx + 78) % 6
  return step === 0 || Math.abs(step - 3) === Math.abs(b - 32.5) - 0.5 ? 'cream' : 'red'
}

/** Icône de la boutique : la pièce seule, avec la même matière que sur Billy (28 × 24). */
export function iconCanvas(layer: BillyLayer, level: number): Canvas {
  const s = new Sheet(28, 24)
  switch (layer) {
    case 'hat': {
      const hat = HATS[level] ?? HATS[1]!
      s.spans([[4, 10, 17], [6, 9, 18], [14, 8, 19]], hat.felt, { shade: 3 }).rect(13, 4, 2, 2, tone(hat.felt, 2))
      s.shape((x, y) => y >= 12 && y <= 14 && x >= 8 && x <= 19, hat.band, { shade: 3 })
      s.shape((x, y) => (hat.brim > 11 && (y === 13 || y === 14) && (x < 5 || x > 22) && x > 0 && x < 27) || (y >= 15 && y <= 16 && x > 1 && x < 26) || (y === 17 && x > 4 && x < 23), hat.felt, { shade: 3 })
      if (level === 1) s.px(11, 7, INK).px(12, 8, INK).px(16, 9, INK).px(3, 14, tone('straw')).px(23, 18, tone('straw'))
      return s
    }
    case 'scarf': {
      const cloth = SCARVES[level] ?? 'blue'
      s.spans([[5, 2, 25], [8, 3, 24], [18, 13, 14]], cloth, { shade: 3 }).stamp(4, 8, ['.dd.............dd.', '...ddd.......ddd...', '......ddddddd......'], keys(cloth))
      if (level === 1) for (let y = 6; y < 17; y += 3) for (let x = 5 + (y % 2) * 2; x < 23; x += 4) if (s.get(x, y) === tone(cloth, 1)) s.px(x, y, tone('white', 0))
      if (level === 4) s.stamp(11, 10, ['.r.r.', 'rrrrr', '.rrr.', '..r..'], { r: tone('red') })
      if (level === 5) s.stamp(11, 10, ['..w..', 'wwwww', '.www.', '.w.w.'], { w: tone('white', 0) })
      return s
    }
    case 'vest': {
      const { cloth, kind, sleeve } = VESTS[level] ?? VESTS[1]
      if (kind === 'poncho') return s.spans([[3, 11, 16], [6, 6, 21], [9, 2, 25], [13, 2, 25], [22, 13, 14]], 'olive', { tint: (x, y) => ponchoCloth((x - 13.5) * 1.3, y * 1.25 + 17.5 | 0) })
      if (kind !== 'vest') s.limb([[6, 5], [3, 15]], 2.4, sleeve).limb([[21, 5], [24, 15]], 2.4, sleeve)
      const bottom = kind === 'coat' ? 22 : 18
      s.spans([[2, 9, 18], [4, 6, 21], [bottom, kind === 'coat' ? 5 : 7, kind === 'coat' ? 22 : 20]], cloth, { shade: 3 })
      s.spans([[2, 11, 16], [10, 13, 14]], 'cream', { shade: 1 }).rect(13, 11, 1, bottom - 10, INK)
      for (let y = 12; y < 18; y += 3) s.px(15, y, tone(kind === 'fringed' ? 'red' : 'gold', 0))
      if (kind === 'fringed') for (let x = 7; x < 21; x += 2) s.rect(x, 19, 1, 3, tone('gold', 1))
      if (kind === 'vest') s.rect(8, 12, 3, 3, tone('blue'))
      return s
    }
    case 'belt': {
      const belt = BELTS[level] ?? BELTS[1]!
      if (belt.kind === 'string') return s.limb([[3, 11], [9, 13], [18, 12], [24, 10]], 0.9, 'rope', { shade: 1 }).stamp(11, 9, ['.k..k.', 'klkklk', '.kllk.', '.kmmk.', 'kmkkmk', '.k..k.'], keys('rope'))
      s.spans([[9, 1, 26], [14, 1, 26]], belt.strap, { shade: 1 })
      if (belt.kind === 'bullets') for (const x of [3, 5, 7, 20, 22, 24]) s.rect(x, 8, 1, 2, tone('gold', 0)).rect(x, 10, 1, 3, tone('gold', 1))
      if (belt.kind === 'conchos') for (const x of [3, 21]) s.stamp(x, 10, ['.lm.', 'lmmd', '.md.'], keys(belt.metal))
      const metal: Material = belt.kind === 'bullets' ? 'steel' : belt.metal
      return s.stamp(9, 6, ['.kkkkkkkk.', 'kllllllmmk', 'klkkkkkkmk', 'klk....kmk', 'klkmmmmmmk', 'klkmmmmmmk', 'klk....kdk', 'klkkkkkkdk', 'kmmmdddddk', '.kkkkkkkk.'], keys(metal))
    }
    case 'revolver': {
      const gun = GUNS[level] ?? GUNS[1]!
      s.limb([[8, 12], [5, 19]], 2.2, gun.grip, { shade: 1 })
      const end = gun.kind === 'small' ? 19 : 25
      s.spans([[6, 9, end], [8, 9, end]], gun.metal, { shade: 1 }).spans([[6, 7, 14], [11, 7, 14]], gun.metal, { shade: 1 })
      s.rect(9, 7, 1, 4, tone(gun.metal, 2)).rect(12, 7, 1, 4, tone(gun.metal, 2)).stamp(9, 12, ['k....k', 'k.k..k', '.kkkk.'], { k: INK }).stamp(5, 5, ['kk.', 'kmk', '.kk'], keys(gun.metal))
      if (gun.kind === 'toy') s.spans([[6, 24, 26], [8, 24, 26]], 'wood', { shade: 1 })
      else s.px(end - 1, 4, INK).px(end - 1, 5, tone(gun.metal, 1))
      return s
    }
    case 'pants': {
      const cloth = PANTS[level] ?? 'red'
      s.both(27, [[7, 6, 13], [21, 4, 10]], cloth).spans([[2, 6, 21], [9, 6, 21]], cloth, { shade: 3 }).rect(13, 9, 2, 3, INK)
      if (level >= 2) s.spans([[2, 6, 21], [3, 6, 21]], 'dark', { shade: 1 }).px(13, 2, tone('gold', 0)).px(14, 3, tone('gold', 1))
      if (level === 1) s.rect(13, 3, 1, 6, tone('red', 2)).px(14, 4, tone('white')).px(14, 7, tone('white'))
      if (level === 3) for (let y = 5; y < 21; y++) s.px(6 - Math.round((y - 5) * 0.12), y, tone('gold', 0)).px(21 + Math.round((y - 5) * 0.12), y, tone('gold', 1))
      if (level >= 4) for (let y = 6; y < 21; y += 2) s.px(4 - Math.round((y - 6) * 0.12), y, tone(cloth, 1)).px(23 + Math.round((y - 6) * 0.12), y, tone(cloth, 2))
      if (level === 5) for (let y = 7; y < 20; y++) for (const x of [8, 10, 17, 19]) if ((x + y) % 3 === 0) s.px(x, y, tone('dark', 0))
      return s
    }
    case 'boots': {
      const boots = BOOTS[level] ?? BOOTS[1]!
      if (boots.kind === 'clogs') return s.spans([[9, 6, 13], [12, 5, 18], [16, 4, 24], [19, 5, 24]], 'wood', { shade: 2 }).spans([[8, 7, 12], [9, 7, 12]], 'dark', { shade: 1 }).rect(12, 14, 8, 1, tone('wood', 2))
      const top = boots.kind === 'work' ? 7 : 2
      s.spans([[top, 6, 15], [12, 7, 14], [15, 7, 16], [17, 6, 23], [19, 6, 24]], boots.leather, { shade: 2 }).rect(6, 20, 5, 2, INK).rect(12, 20, 13, 1, INK)
      if (boots.kind === 'work') for (let y = 9; y < 16; y += 2) s.rect(13, y, 3, 1, tone('cream', 0))
      else s.stamp(8, 4, ['l.l.l', '.l.l.', '..l..', '.l.l.'], keys(boots.leather)).stamp(1, 14, ['.l.l.', '..lmm', '.l.l.'], keys(boots.metal))
      if (level === 4) for (let y = 5; y < 18; y += 2) for (const x of [9, 12]) s.px(x + (y % 4 === 1 ? 1 : 0), y, tone('croc', 2))
      return s
    }
  }
}
