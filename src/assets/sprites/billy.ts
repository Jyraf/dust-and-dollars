import { rampOf, sculpt, type Bump, type Point, type Ramp } from './anatomy'
import { Canvas, hash, INK } from './canvas'
import { COSTUMES, HEAD, headKeys, type Costume, type CostumeId } from './costumes'
import { chaps, drifterHat, engraving, gunBelt, hide, longWinchester, MYTHIC_HAT_RISE, neckerchief, poncho, spurBoot, stock } from './mythicArt'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Dusty Billy de trois quarts dos, tourné vers le bandit (42 × 80, plus large à la Winchester ; GDD §14.2).
 * Le milieu du dos est donc décalé vers la gauche (`BACK`), et on devine sa joue à droite.
 * Chaque emplacement a six niveaux, et un septième dessin pour la pièce mythique : une matière, et parfois une forme différente.
 */
/** Rang du dessin d'une pièce mythique, après les niveaux 0 à 5 (GDD §5.10). */
export const MYTHIC_LOOK = 6
export const BILLY_LAYERS = ['pants', 'boots', 'vest', 'belt', 'scarf', 'hat', 'revolver'] as const
export type BillyLayer = (typeof BILLY_LAYERS)[number]

/** Largeur du personnage ; le canon d'une Winchester dépasse à droite. */
export const BILLY_WIDTH = 42
/** Hauteur du personnage ; certains chapeaux dépassent au-dessus. */
export const BILLY_HEIGHT = 80
const BACK = 17

type Coat = Ramp | ((x: number, y: number) => Ramp)
export interface Hat { felt: Material; band: Material; brim: number }
export interface Vest { kind: 'none' | 'vest' | 'jacket' | 'coat' | 'poncho' | 'fringed' | 'serape'; cloth: Material; sleeve: Material; cuff?: Material }
export interface Belt { strap: Material; metal: Material; kind: 'string' | 'plain' | 'bullets' | 'conchos' }
export interface Boots { leather: Material; kind: 'clogs' | 'work' | 'spurs'; metal: Material }
interface Gun { metal: Material; grip: Material; kind: 'small' | 'colt' | 'sawed' | 'rifle' }

export const HATS: readonly (Hat | null)[] = [
  null,
  { felt: 'straw', band: 'worn', brim: 10 },
  { felt: 'worn', band: 'dark', brim: 9 },
  { felt: 'felt', band: 'dark', brim: 13 },
  { felt: 'black', band: 'red', brim: 13 },
  { felt: 'gold', band: 'dark', brim: 13 },
  { felt: 'leather', band: 'dark', brim: 14 },
]
export const SCARVES: readonly (Material | null)[] = [null, 'blue', 'red', 'purple', 'pink', 'gold', 'star']
export const VESTS: readonly Vest[] = [
  { kind: 'none', cloth: 'cream', sleeve: 'cream' },
  { kind: 'vest', cloth: 'brown', sleeve: 'cream' },
  { kind: 'jacket', cloth: 'suede', sleeve: 'suede' },
  { kind: 'coat', cloth: 'duster', sleeve: 'duster', cuff: 'leather' },
  { kind: 'poncho', cloth: 'olive', sleeve: 'cream', cuff: 'leather' },
  { kind: 'fringed', cloth: 'gold', sleeve: 'gold', cuff: 'dark' },
  { kind: 'serape', cloth: 'night', sleeve: 'cream', cuff: 'leather' },
]
export const BELTS: readonly (Belt | null)[] = [
  null,
  { strap: 'rope', metal: 'rope', kind: 'string' },
  { strap: 'leather', metal: 'steel', kind: 'plain' },
  { strap: 'dark', metal: 'gold', kind: 'bullets' },
  { strap: 'dark', metal: 'silver', kind: 'conchos' },
  { strap: 'dark', metal: 'gold', kind: 'conchos' },
  { strap: 'leather', metal: 'silver', kind: 'conchos' },
]
export const PANTS: readonly Material[] = ['rags', 'red', 'denim', 'tan', 'leather', 'snake', 'dark']
export const BOOTS: readonly (Boots | null)[] = [
  null,
  { leather: 'wood', kind: 'clogs', metal: 'wood' },
  { leather: 'brown', kind: 'work', metal: 'steel' },
  { leather: 'leather', kind: 'spurs', metal: 'steel' },
  { leather: 'croc', kind: 'spurs', metal: 'steel' },
  { leather: 'dark', kind: 'spurs', metal: 'gold' },
  { leather: 'leather', kind: 'spurs', metal: 'silver' },
]
/** Billy a une arme dès le départ : le niveau 0 est un pistolet rouillé. */
const GUNS: readonly Gun[] = [
  { metal: 'rust', grip: 'dark', kind: 'small' },
  { metal: 'steel', grip: 'leather', kind: 'colt' },
  { metal: 'gold', grip: 'white', kind: 'colt' },
  { metal: 'steel', grip: 'leather', kind: 'sawed' },
  { metal: 'steel', grip: 'leather', kind: 'rifle' },
  { metal: 'gold', grip: 'dark', kind: 'rifle' },
  { metal: 'silver', grip: 'wood', kind: 'rifle' },
]

/** Revolver pointé vers le haut et la droite ; la crosse est en bas à gauche. */
const GUN_UP: Record<'small' | 'colt', readonly string[]> = {
  colt: ['........kk', '.......kllk', '......klmk', '.....klmk', '....klmk', '..kklmk', '.klmmkk', '.kmdmdk', '.kkmdmk', '..kggk', '..kggk'],
  small: ['', '', '', '......kk', '.....kllk', '....klmk', '..kklmk', '.klmmkk', '.kkmdmk', '..kggk', '..kggk'],
}

/** Winchester épaulée, tenue à deux mains et pointée vers le bandit, puis le bras droit par-dessus. */
function rifle(s: Sheet, { metal, grip }: Gun, vest: Vest, skin: Ramp, sleeve: Coat, mythic: boolean) {
  const barrel = rampOf(metal === 'steel' ? 'slate' : metal), wood = rampOf(grip), iron = rampOf(metal)
  sculpt(s, [[[[22.4, 21.6], [25, 20.4], [30, 18.8], [33, 18], [33, 21], [29, 23], [24, 27]], 2.6]], wood, { fur: [0.4, -0.3] }); s.rect(22, 22, 1, 4, iron[2])
  sculpt(s, [[[[38, 15.4], [58, 8.8], [59, 10.6], [39, 17.6]], 1.6]], barrel); sculpt(s, [[[[38, 17], [47.6, 13.8], [48, 16], [39, 19.6]], 2]], wood, { fur: [0.4, -0.3] })
  s.px(46, 14, iron[1]).px(47, 15, iron[3]).px(57, 7, INK).px(57, 8, iron[1])
  if (mythic) longWinchester(s)
  sculpt(s, [[[[30.6, 18.4], [39, 15.4], [40, 18.6], [32, 21.8]], 2.2]], iron); s.px(35, 18, iron[4]).px(36, 18, iron[4]).px(34, 19, iron[5])
  if (mythic) engraving(s)
  // Main gauche sous le fût
  sculpt(s, [[[[39.6, 18.4], [43, 17], [44.4, 18.4], [42.6, 20.8], [40, 21]], 1.8]], skin); s.px(42, 18, skin[4]).px(43, 19, skin[4])
  // Levier d'armement
  s.stamp(33, 21, ['k...k', 'mk..k', '.mkmk', '..kk.'], keys(metal))
  if (vest.kind === 'poncho' || vest.kind === 'serape') sculpt(s, [[[[27, 31.6], [30.6, 24], [34, 25.4], [31.4, 32.4]], 2.6]], sleeve, { bumps: [[30, 29, 2.6, 0.8, -1]] })
  else sculpt(s, [[[[22.6, 22.8], [26.4, 22], [28.8, 25.6], [30.4, 24], [34, 25.4], [32.4, 31], [29.6, 34.6], [26, 33], [23.4, 28.6]], 3.6]], sleeve, { bumps: [[29, 27.4, 1.1, 2.4, -1.7], [26.6, 30.6, 3, 0.9, -1.1]] })
  if (vest.kind === 'fringed') for (let i = 0; i < 4; i++) s.px(25 + i * 2, 33 + (i > 0 ? 2 : 0), tone('gold', 0)).px(25 + i * 2, 34 + (i > 0 ? 2 : 0), tone('gold', 1))
  if (vest.cuff) sculpt(s, [[[[29.6, 26], [31, 23.4], [34.8, 25], [33.6, 28]], 2]], rampOf(vest.cuff))
  sculpt(s, [[[[30.6, 24], [31, 20.8], [33.4, 20.4], [34.6, 22.4], [33.8, 25]], 2]], skin); s.px(33, 22, skin[4]).px(32, 23, skin[4])
}

/** Fusil à canon scié tenu à la hanche, à deux mains : deux gros canons courts, crosse en bois. */
function sawedOff(s: Sheet, { metal, grip }: Gun, vest: Vest, skin: Ramp, sleeve: Coat) {
  const barrel = rampOf('slate'), wood = rampOf(grip), iron = rampOf(metal)
  sculpt(s, [[[[21, 35], [24, 32.4], [31, 28.6], [33.6, 28.4], [33.6, 31.6], [29, 34], [23, 39.4], [21, 38.4]], 2.8]], wood, { fur: [0.4, -0.4] })
  sculpt(s, [[[[36, 27.8], [49, 24.4], [49.8, 27], [37, 31]], 1.5]], barrel)
  sculpt(s, [[[[35.4, 25.2], [48.4, 21.6], [49.4, 24.2], [36.4, 28]], 1.5]], barrel)
  // Bouches des deux canons, coupées net
  s.stamp(48, 21, ['mk.', 'lkk', 'mkk', 'kk.', '.mk', '.lkk', '.mkk', '..k.'], keys(metal))
  sculpt(s, [[[[36, 29.4], [43.4, 27.6], [44, 30], [37, 32.4]], 2]], wood, { fur: [0.4, -0.3] })
  sculpt(s, [[[[31, 27], [36.4, 25], [38, 30.4], [33, 32.6]], 2.4]], iron)
  // Chiens et détentes
  s.stamp(31, 24, ['kk.', 'kmk', '.kk'], keys(metal)).px(35, 28, iron[4]).px(34, 29, iron[5]).stamp(33, 32, ['k..k', '.kk.'], { k: INK })
  // Main gauche sous le fût
  sculpt(s, [[[[38.4, 30.6], [42, 29.4], [43.6, 31], [41.6, 33.6], [39, 33.6]], 1.9]], skin); s.px(41, 31, skin[4]).px(42, 32, skin[4])
  // Bras droit replié, coude en arrière
  if (vest.kind === 'poncho') sculpt(s, [[[[25, 34.6], [29, 30.4], [32, 32.4], [28.6, 37]], 2.4]], sleeve)
  else sculpt(s, [[[[22.4, 23], [26, 22], [28.4, 25.4], [27.6, 30.6], [31.4, 31], [31, 34.6], [26.6, 36.4], [22.6, 34.4], [21.8, 28.6]], 3.6]], sleeve, { bumps: [[25.4, 30.6, 3, 0.9, -1.3], [27.4, 32.6, 1.2, 2, -1]] })
  if (vest.kind === 'fringed') for (let i = 0; i < 4; i++) s.px(23 + i * 2, 36, tone('gold', 0)).px(23 + i * 2, 37, tone('gold', 1))
  if (vest.cuff) sculpt(s, [[[[28.4, 30.4], [31, 30.4], [31.4, 34.4], [28.8, 35]], 2]], rampOf(vest.cuff))
  sculpt(s, [[[[30.6, 30.6], [33.4, 29.8], [35, 31.6], [34, 34], [31, 34.4]], 2]], skin); s.px(33, 31, skin[4]).px(33, 33, skin[4])
}

const up = (p: readonly Point[], dx: number, dy = 0): Point[] => p.map(([x, y]) => [x + dx, y + dy])
const dimmer = (r: Ramp, n = 1): Ramp => r.map((_, i) => r[Math.min(5, i + n)]!) as unknown as Ramp
/** Étoffe : grain léger, et un accroc plus sombre de temps en temps. */
const woven = (material: Material) => { const r = rampOf(material), d = dimmer(r); return (x: number, y: number): Ramp => (hash(x, y, 7) > 0.93 ? d : r) }
/** Paille tressée. */
const straw = (x: number, y: number): Ramp => { const r = rampOf('straw'); return (x + (y % 2) * 2) % 4 === 0 ? dimmer(r) : r }

const TORSO: Point[] = [[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 29], [25.8, 35.6], [26.4, 42.4], [12.4, 42.4], [13, 35], [11.4, 28.4], [10.8, 23.6]]
/** Omoplates, creux du dos, plis à la taille. */
const BACKBONE: Bump[] = [[14.4, 26, 3, 4, 1], [22.4, 26, 3.4, 4, 1.1], [BACK + 1, 31, 1.5, 8, -1.3], [14, 37, 4, 1, -1], [23, 35.4, 4, 1, -1], [21, 39, 5, 0.9, -0.8]]
const LEFT_LEG: Point[] = [[12, 41], [19.8, 41], [19, 51], [17.2, 59.6], [16.6, 67], [15.8, 75], [10.4, 75], [10, 67], [11, 59], [11, 50]]
const RIGHT_LEG: Point[] = [[17.6, 41], [27, 41], [28.4, 49], [29, 58.6], [29, 67], [28.6, 75], [23.2, 75], [22.8, 67], [22.4, 59], [19.4, 50]]
/** Fesses, plis de l'aine, du genou et du bas de jambe. */
const CREASES: Bump[] = [[15, 45.4, 3.4, 3, 1], [23, 45.4, 3.6, 3, 1], [16, 50, 4, 0.9, -1.1], [23, 50.4, 4, 0.9, -1.1], [14, 58, 4, 0.9, -1.2], [14, 60.6, 3, 1, 1], [26, 57.4, 4, 0.9, -1.2], [26, 60.4, 3, 1, 1], [13, 66, 3, 0.8, -0.9], [26, 67, 3, 0.8, -0.9]]
/** Botte ou pied, pointé vers la droite. */
const FOOT: Point[] = [[10.2, 71], [15.6, 71], [16, 73.6], [19, 75.4], [20, 77.4], [19, 78], [10, 78], [9.4, 75]]

/** `costume` remplace toute la tenue ; seule l'arme suit encore l'équipement. */
export function billyCanvas(levels: Partial<Record<BillyLayer, number>>, costume?: CostumeId, spin = 0): Canvas {
  const worn: Costume | undefined = costume && COSTUMES[costume]
  const at = (layer: BillyLayer) => levels[layer] ?? 0
  const hat = HATS[at('hat')], scarf = SCARVES[at('scarf')], vest: Vest = worn ? { kind: 'none', cloth: worn.sleeve, sleeve: worn.sleeve, cuff: worn.cuff } : VESTS[at('vest')] ?? VESTS[0]!, belt = BELTS[at('belt')], pants = PANTS[at('pants')] ?? 'rags', boots = BOOTS[at('boots')], gun = GUNS[at('revolver')] ?? GUNS[0]!
  const hip = gun.kind === 'sawed', armed = hip || gun.kind === 'rifle', long = vest.kind === 'coat', open = vest.kind === 'none' || vest.kind === 'vest'
  const s = new Sheet(hip ? 53 : armed ? (at('revolver') === MYTHIC_LOOK ? 70 : 62) : spin ? BILLY_WIDTH + 8 : BILLY_WIDTH, 80)
  const skin = rampOf(worn?.skin ?? 'skin'), sleeve: Coat = worn?.weave ?? woven(vest.sleeve), front: Coat = worn?.weave ?? rampOf(vest.sleeve)
  const cuff = (p: Point[]) => { if (vest.cuff) sculpt(s, [[p, 2]], rampOf(vest.cuff)) }

  /** Bras gauche : le long du corps, ou tendu vers l'avant (seule l'épaule dépasse). */
  const leftArm = () => {
    if (armed) sculpt(s, [[[[10.8, 23], [13.4, 21], [15.6, 23.6], [14.6, 28], [11.6, 28.4]], 3]], sleeve)
    else {
      sculpt(s, [[[[6.8, 40], [10.8, 40], [11, 44], [10, 47.6], [8, 48.4], [6.6, 45]], 2.4]], skin); s.px(8, 47, skin[5]).px(9, 46, skin[4]).px(10, 44, skin[4])
      sculpt(s, [[[[10.6, 22.6], [13.6, 21.4], [15.4, 24], [14, 31], [12, 36.6], [11.2, 41.4], [6.2, 41.4], [6.6, 35], [8, 28]], 3.6]], sleeve, { bumps: [[10.4, 31.6, 3, 0.9, -1.3], [10, 34, 3, 1, 0.9], [9, 38, 3, 0.8, -0.9]] })
      if (vest.kind === 'fringed') for (let y = 27; y < 40; y += 2) { const x = y < 30 ? 7 : y < 34 ? 6 : 5; s.px(x, y, tone('gold', 0)).px(x - 1, y + 1, tone('gold', 1)) }
      cuff([[6, 38.4], [11.6, 38.4], [11.4, 42], [6, 42]])
    }
  }

  // Bras du fond : le revolver levé, ou la main sous le canon
  if (hip) {
    sculpt(s, [[[[25, 22], [28.6, 23.4], [33, 28], [39, 28.6], [40, 32.4], [32, 33.4], [26, 29]], 3.2]], sleeve, { darker: 1, bumps: [[32, 29.6, 1, 3, -1.2]] })
    cuff([[36, 28.4], [39.4, 28.4], [39.8, 33], [36.4, 33]])
  } else if (armed) {
    sculpt(s, [[[[25, 22.6], [33, 23.4], [39, 19.4], [41.4, 22], [35, 27.6], [26, 28.6]], 3]], sleeve, { darker: 1, bumps: [[33, 25, 1, 3, -1.2]] })
    cuff([[36.4, 21], [39, 19.4], [41.4, 22.2], [38.6, 24.6]])
  } else {
    const art = GUN_UP[gun.kind as 'small' | 'colt'], ink = keys(gun.metal, { g: tone(gun.grip) })
    // Il fait tourner son revolver autour du doigt, un quart de tour à la fois
    if (spin) art.forEach((row, j) => [...row].forEach((ch, i) => {
      let [x, y] = [32 + i - 36, 8 + j - 17]
      for (let n = 0; n < spin; n++) [x, y] = [-y, x]
      if (ink[ch]) s.px(36 + x, 17 + y, ink[ch])
    }))
    else s.stamp(32, 8, art, ink)
    sculpt(s, [[[[33.2, 24], [33, 20], [34.6, 18], [37, 18.4], [37.4, 21], [36.6, 24.4]], 2.4]], skin)
    s.px(35, 19, skin[4]).px(36, 20, skin[4]).px(35, 21, skin[3])
    // La crosse dépasse du poing
    s.stamp(31, 18, ['.kk', 'kab', 'kbb', '.kk'], { k: INK, a: tone(gun.grip, 0), b: tone(gun.grip, 1) })
    sculpt(s, [[[[24, 22], [28.4, 22.8], [32, 26], [33.4, 23], [37, 23.4], [36.6, 29], [33.6, 32.4], [29.4, 31.4], [25, 28.6]], 3.4]], sleeve, { bumps: [[32.4, 27.4, 1.2, 2.4, -1.6], [29, 29, 3, 0.9, -1], [35, 27, 2.4, 0.8, -0.9]] })
    cuff([[32.8, 25.6], [32.8, 22.4], [37.4, 22.4], [37.6, 25.6]])
  }

  if (worn) {
    worn.legs(s)
    worn.body(s)
    leftArm()
    const out = worn.rise ? new Sheet(s.width, 80 + worn.rise) : s
    if (worn.rise) s.cells.forEach((c, n) => c && out.px(n % s.width, Math.floor(n / s.width) + worn.rise, c))
    // L'arme tenue à deux mains passe devant tout le reste : dessinée à part, puis posée
    worn.head(out, worn.rise)
    if (armed) {
      const over = new Sheet(s.width, 80)
      if (hip) sawedOff(over, gun, vest, skin, front)
      else rifle(over, gun, vest, skin, front, at('revolver') === MYTHIC_LOOK)
      over.cells.forEach((c, n) => c && out.px(n % s.width, Math.floor(n / s.width) + worn.rise, c))
    }
    return worn.finish?.(out) ?? out
  }

  // Jambes, pantalon et motifs
  const level = at('pants'), fabric = woven(pants)
  const cloth = (x: number, y: number): Ramp => {
    if (level === 5 && (x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 && y % 2 === 0) return dimmer(rampOf(pants), 2)
    return fabric(x, y)
  }
  const bare = !boots || boots.kind === 'clogs'
  if (bare) for (const dx of [0, 12.8]) sculpt(s, [[up([[10.6, 60], [16, 60], [15.6, 72], [10.4, 72]], dx), 3], [up(FOOT, dx), 3]], skin, { bumps: [[13 + dx, 66, 1.4, 4, 0.9]] })
  const cut = (p: readonly Point[]): Point[] => (bare ? p.map(([x, y]) => [x, y > 60 ? 60 + (y - 60) * 0.55 : y]) : [...p])
  sculpt(s, [[cut(RIGHT_LEG), 5], [cut(LEFT_LEG), 5], [[[12.4, 38], [26.2, 38], [27, 44], [26.6, 47.6], [19.6, 48.4], [12, 47.6], [11.6, 43]], 6]], cloth, { bumps: CREASES })
  const seam = rampOf(pants)[5]
  for (let y = 41; y < 50; y++) s.px(BACK + 1, y, y > 46 ? INK : seam)
  if (bare) for (const [x, y] of [[11, 68], [14, 69], [24, 69], [27, 68]] as const) s.px(x, y, seam).px(x, y - 1, INK)
  if (level === 1) s.stamp(14, 42, ['ddddddd', 'dw...wd', 'd.....d', '.ddddd.'], keys(pants, { w: tone('white', 1) }))
  else if (!long && vest.kind !== 'poncho' && vest.kind !== 'serape') for (const x of [12, 20]) s.stamp(x, 43, ['d...d', 'd...d', '.ddd.'], { d: rampOf(pants)[4] })
  if (level === 0) for (const [x, y] of [[14, 55], [15, 55], [14, 56], [25, 62], [26, 62]] as const) s.px(x, y, skin[2]).px(x, y + 1, seam)
  if (level === 3) for (let y = 43; y < 72; y++) { const x = 26 + Math.round((y - 43) * 0.08); if (s.get(x, y) && s.get(x, y) !== INK) s.px(x, y, tone('gold', y % 3 ? 1 : 0)) }
  // Chaps : franges sur les côtés
  if (level === MYTHIC_LOOK) chaps(s)
  else if (level >= 4) for (let y = 45; y < 66; y += 2) s.px(10 - (y > 58 ? 1 : 0), y, tone(pants, 1)).px(9 - (y > 58 ? 1 : 0), y + 1, tone(pants, 2)).px(29, y, tone(pants, 1)).px(30, y + 1, tone(pants, 2))

  // Bottes
  if (boots) for (const dx of [12.8, 0]) {
    const leather = rampOf(boots.leather), top = boots.kind === 'work' ? 66 : 61
    const hide = (x: number, y: number): Ramp => (at('boots') === 4 && (x + (y >> 1)) % 3 === 0 && y % 2 === 0 ? dimmer(leather, 2) : leather)
    if (boots.kind === 'clogs') { sculpt(s, [[up([[9.6, 73.6], [15.4, 73], [18.4, 73.6], [21, 76], [20.4, 78], [9.4, 78]], dx), 3]], woven('wood')); continue }
    sculpt(s, [[up([[9.4, top], [13, top + 1.4], [16.8, top - 0.4], [16.6, 68], [15.8, 73], [10.2, 73], [9.8, 68]], dx), 4], [up(FOOT, dx), 3]], hide, { bumps: [[13 + dx, 70.6, 3.4, 0.8, -1.3], [13.4 + dx, 72.6, 3.4, 0.7, -1.1], [13 + dx, 66, 1.4, 4, 0.8]] })
    const X = Math.round(dx)
    s.rect(10 + X, 78, 4, 1, INK).rect(15 + X, 78, 5, 1, INK).rect(10 + X, 77, 4, 1, leather[5])
    for (let x = 11; x < 16; x += 2) s.px(x + X, top + 2, leather[1])
    if (at('boots') === MYTHIC_LOOK) spurBoot(s, dx)
    else if (boots.kind === 'spurs') { s.stamp(13 + X, top + 4, ['l.l', '.l.', 'l.l'], { l: leather[0] }); s.rect(9 + X, 74, 5, 1, leather[5]).stamp(6 + X, 73, ['.l.', 'lml', '.l.'], keys(boots.metal)) }
  }

  // Buste
  if (!long) sculpt(s, [[TORSO, 8]], woven('cream'), { bumps: BACKBONE })
  if (vest.kind === 'none') for (let i = 0; i < 20; i++) for (const w of [0, 1] as const) {
    const dx = Math.round(i * 0.5), strap = rampOf('leather')
    s.px(12 + dx + w, 20 + i, strap[w === 0 ? 1 : 3]).px(23 - dx - w, 20 + i, strap[w === 0 ? 4 : 2])
  }
  if (vest.kind === 'none') s.rect(BACK - 1, 28, 3, 3, tone('leather', 2)).px(BACK, 29, tone('gold', 0))
  if (vest.kind === 'vest') {
    sculpt(s, [[[[13.6, 21], [18, 19], [24, 20], [26, 23], [25.4, 29], [25.4, 35], [26.6, 41.4], [12.4, 41.4], [13, 34], [13.2, 28]], 8]], woven(vest.cloth), { bumps: BACKBONE })
    s.stamp(13, 34, ['dddllddddd', '...ll.....'], { d: rampOf(vest.cloth)[5], l: tone('steel', 0) })
    // Pièces cousues
    s.stamp(18, 23, ['kkkkkk', 'kabbbk', 'kbbcbk', 'kbbbck', 'kkkkkk'], { k: rampOf(vest.cloth)[5], a: tone('blue', 0), b: tone('blue', 1), c: tone('blue', 2) })
    s.stamp(20, 29, ['orrr', 'rrrd', 'rrdd'], { o: tone('orange', 0), r: tone('orange', 1), d: tone('orange', 2) }).px(19, 30, '#f7e8c4').px(24, 30, '#f7e8c4').px(21, 28, '#f7e8c4')
  }
  if (vest.kind === 'jacket' || vest.kind === 'fringed') {
    const ramp = rampOf(vest.cloth)
    sculpt(s, [[[...TORSO.slice(0, 6), [27.4, 43], [11.8, 43], ...TORSO.slice(8)], 8]], woven(vest.cloth), { bumps: BACKBONE })
    // Empiècement et coutures
    for (let x = 12; x < 27; x++) s.px(x, 26 + (Math.abs(x - BACK) < 2 ? 1 : 0), ramp[5]).px(x, 25 + (Math.abs(x - BACK) < 2 ? 1 : 0), ramp[1])
    for (let y = 28; y < 42; y++) s.px(BACK, y, ramp[4]).px(24, y, ramp[4])
    if (vest.kind === 'fringed') {
      for (let x = 12; x < 27; x++) s.rect(x, 27 + (Math.abs(x - BACK) < 2 ? 1 : 0), 1, x % 2 ? 4 : 2, ramp[x % 2 ? 1 : 4]).rect(x, 42, 1, x % 2 ? 4 : 2, ramp[x % 2 ? 1 : 4])
      s.stamp(14, 20, ['..r.r..', 'r.rrr.r', '.rrdrr.', '..rdr..', '...d...'], { r: tone('red', 0), d: tone('red', 1) })
    }
  }


  // Ceinture et étui
  if (belt && !long) {
    const y = vest.kind === 'jacket' || vest.kind === 'fringed' ? 37 : 39
    if (at('belt') === MYTHIC_LOOK) gunBelt(s, y)
    else if (belt.kind === 'string') { for (let x = 12; x < 27; x++) s.px(x, y + 1, tone('rope', x % 3 ? 1 : 0)).px(x, y + 2, tone('rope', 2)); s.stamp(22, y + 2, ['l.l', 'm.m', '..d'], keys('rope')) }
    else {
      sculpt(s, [[[[12.4, y], [19, y + 0.6], [26.4, y], [27, y + 3], [19, y + 3.4], [12, y + 3]], 2]], rampOf(belt.strap))
      if (belt.kind === 'bullets') for (let x = 13; x < 26; x += 2) s.px(x, y, tone('gold', 0)).px(x, y + 1, tone('gold', 1)).px(x, y + 2, tone('gold', 2))
      if (belt.kind === 'conchos') for (const x of [13, 17, 21]) s.stamp(x, y, ['lm.', 'mdd'], keys(belt.metal))
      sculpt(s, [[[[24.8, y + 2.6], [29, y + 2.6], [29.6, y + 9], [28, y + 15], [26, y + 15], [25, y + 9]], 2.4]], rampOf('dark'))
      s.stamp(26, y + 1, ['.gg', 'ggk'], { g: tone('leather', 0), k: INK }).px(27, y + 6, tone(belt.metal, 0)).px(28, y + 7, tone(belt.metal, 1)).px(27, y + 12, tone(belt.metal, 1))
    }
  }

  if (long) {
    const ramp = rampOf(vest.cloth)
    sculpt(s, [[[[12.6, 21.4], [18, 19], [24.6, 20], [28, 23], [27.6, 30], [26, 37], [28.4, 47], [31, 58], [33, 66], [28, 68], [19, 66.6], [12, 68.4], [6, 66], [8.4, 55], [11.4, 44], [12.4, 36], [11.2, 28], [10.8, 23.6]], 9]], woven(vest.cloth), { bumps: [...BACKBONE.slice(0, 3), [13, 56, 1.1, 12, -1.5], [10.6, 58, 1.2, 10, 1], [21.4, 57, 1.1, 11, -1.4], [24, 56, 1.4, 11, 1.1], [27, 58, 1.1, 9, -1.4], [15, 40, 4, 0.9, -1], [23, 40.4, 4, 0.9, -1]] })
    for (let y = 46; y < 67; y++) s.rect(BACK, y, y > 58 ? 2 : 1, 1, INK) // fente
    for (let x = 12; x < 27; x++) s.px(x, 27, ramp[4]).px(x, 26, ramp[1])
    for (let y = 28; y < 37; y++) s.px(BACK, y, ramp[4])
    sculpt(s, [[[[12.6, 36.6], [26, 36.6], [26.4, 39.4], [12.2, 39.4]], 2]], ramp)
    s.px(14, 38, tone('gold', 1)).px(24, 38, tone('gold', 1))
    if (belt && belt.kind !== 'string') s.stamp(15, 37, ['llmd', 'mkkd', 'mddd'], keys(belt.metal))
    for (let x = 8; x < 32; x += 3) if (s.get(x, 65)) s.px(x, 65, ramp[4])
  }

  leftArm()
  if (vest.kind === 'serape') poncho(s)

  if (vest.kind === 'poncho') {
    sculpt(s, [[[[13, 20.4], [18, 18.6], [24.4, 19.6], [28.4, 23], [31, 31], [31.4, 37.6], [27, 41], [18, 48], [9.6, 41.6], [6, 38], [7, 30], [10, 23]], 10]], (x, y) => rampOf(ponchoCloth(x - BACK, y)), { bumps: [[12, 33, 1.1, 8, -1.4], [15, 36, 1.2, 8, 1], [21, 36, 1.1, 8, -1.3], [25.6, 33, 1.2, 8, 1], [28, 33, 1, 7, -1.3], [14.4, 25, 3, 3, 0.9], [22.6, 25, 3, 3, 0.9]] })
    // Franges du bas
    for (let x = 7; x < 31; x++) if (x % 2) for (let y = 48; y > 34; y--) if (s.get(x, y) === INK && s.get(x, y - 1) !== INK) { s.px(x, y, tone('cream', 1)).px(x, y + 1, tone('cream', 2)); break }
  }

  // Nuque, visage tourné vers la droite, oreille et cheveux
  sculpt(s, [[[[18, 14], [22.6, 14], [22.8, 20], [17, 20]], 3]], skin, { darker: 1 })
  if (!open || scarf) sculpt(s, [[[[13.6, 20.6], [16.4, 18], [22.4, 18], [25, 20.4], [22, 22], [16.6, 22]], 2.4]], scarf ? woven(scarf) : rampOf(vest.kind === 'poncho' || vest.kind === 'serape' ? 'leather' : vest.cloth))
  else sculpt(s, [[[[14.6, 20.4], [16.4, 18.6], [22.4, 18.6], [24, 20.4], [19, 21.6]], 1.6]], rampOf('cream'))
  if (scarf && at('scarf') === MYTHIC_LOOK) neckerchief(s)
  else if (scarf) {
    const r = rampOf(scarf)
    s.stamp(14, 19, ['.kkkk..', 'kablbk.', '.kbck..', 'kbkkck.', 'kbk.kck', 'kck..kk', '.k.....'], { k: INK, a: r[0], b: r[1], c: r[3], l: r[2] })
    if (at('scarf') === 1) for (const [x, y] of [[20, 19], [22, 20], [24, 20]] as const) s.px(x, y, tone('white', 0))
    if (at('scarf') === 4) for (const [x, y] of [[20, 20], [23, 20]] as const) s.px(x, y, tone('red', 1))
  }
  sculpt(s, [[[[18, 8], [24, 8.4], [25, 11], [27, 13.4], [25.6, 14.6], [25.6, 16.4], [23, 18.4], [19, 17.4]], 4]], skin, { bumps: [[23, 13.4, 1.6, 1.4, 0.8]] })
  // Tête au pixel : coupe courte en bataille, nuque dégagée, oreille, œil, nez et moustache
  // Sous un chapeau, le haut des cheveux disparaît
  s.stamp(13, hat ? 8 : 2, hat ? HEAD.slice(6) : HEAD, headKeys(skin, 'hair'))

  if (hat && at('hat') !== MYTHIC_LOOK) {
    const [l, r] = [19 - hat.brim, 20 + hat.brim], felt = at('hat') === 1 ? straw : woven(hat.felt), curl = hat.brim > 11 ? 1.6 : 0
    // Ombre du bord sur la nuque et le visage
    for (let x = 14; x < 27; x++) { const c = s.get(x, 10); if (c && c !== INK) s.px(x, 10, x > 21 ? skin[3] : tone('hair', 2)) }
    sculpt(s, [[[[l, 7.4 - curl], [l + 3, 7.6], [12, 7], [27, 7], [r - 3, 7.4], [r, 6.8 - curl], [r - 1.6, 9], [26, 10.2], [18, 10.6], [l + 5, 9.8], [l + 1, 8.8]], 2.4]], felt)
    sculpt(s, [[[[14.6, 8], [15, 3], [16.4, 0.8], [18.6, 1.6], [21.4, 0.4], [24, 1.8], [24.8, 5], [25, 8], [20, 9]], 5]], felt, { bumps: [[19, 1.6, 1.3, 2.6, -2], [23, 4, 1, 2.4, -1]] })
    const band = rampOf(hat.band)
    for (let x = 15; x < 25; x++) s.px(x, 6, band[x < 17 ? 1 : x < 21 ? 2 : 4]).px(x, 7, band[x < 17 ? 2 : x < 21 ? 3 : 5])
    if (at('hat') === 5) s.px(23, 6, tone('red', 0)).px(23, 7, tone('red', 1))
    if (at('hat') === 4) for (const x of [16, 19, 22]) s.px(x, 7, tone('silver', 0))
    if (at('hat') === 1) s.px(17, 3, INK).px(18, 4, INK).px(11, 6, tone('straw', 1)).px(29, 10, tone('straw', 1)).px(13, 11, tone('straw', 2))
    if (at('hat') === 2) s.stamp(18, 2, ['ddd', 'dld', 'ddd'], { d: tone(hat.felt, 2), l: tone('orange', 1) })
  }
  if (hip) sawedOff(s, gun, vest, skin, front)
  else if (armed) rifle(s, gun, vest, skin, front, at('revolver') === MYTHIC_LOOK)
  if (at('hat') !== MYTHIC_LOOK) return s
  // Ce chapeau-là dépasse : toile plus haute, les pieds restent au sol
  const tall = new Sheet(s.width, 80 + MYTHIC_HAT_RISE)
  s.cells.forEach((c, n) => c && tall.px(n % s.width, Math.floor(n / s.width) + MYTHIC_HAT_RISE, c))
  drifterHat(tall, MYTHIC_HAT_RISE)
  return tall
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

/** Les pièces mythiques ont leur vraie silhouette dans la boutique : la pièce portée, découpée au plus près. */
function mythicIcon(layer: BillyLayer): Canvas {
  const s = new Sheet(72, 96)
  if (layer === 'hat') drifterHat(s, 16)
  else if (layer === 'scarf') neckerchief(s)
  else if (layer === 'vest') poncho(s)
  else if (layer === 'belt') gunBelt(s, 20)
  else if (layer === 'pants') { sculpt(s, [[RIGHT_LEG, 5], [LEFT_LEG, 5], [[[12.4, 38], [26.2, 38], [27, 44], [26.6, 47.6], [19.6, 48.4], [12, 47.6], [11.6, 43]], 6]], woven('dark'), { bumps: CREASES }); chaps(s) }
  else if (layer === 'boots') { sculpt(s, [[[[9.4, 61], [13, 62.4], [16.8, 60.6], [16.6, 68], [15.8, 73], [10.2, 73], [9.8, 68]], 4], [FOOT, 3]], hide); spurBoot(s, 0) }
  else {
    sculpt(s, [[[[22.4, 21.6], [25, 20.4], [30, 18.8], [33, 18], [33, 21], [29, 23], [24, 27]], 2.6]], stock); longWinchester(s)
    sculpt(s, [[[[30.6, 18.4], [39, 15.4], [40, 18.6], [32, 21.8]], 2.2]], rampOf('silver')); engraving(s); s.stamp(33, 21, ['k...k', 'mk..k', '.mkmk', '..kk.'], keys('silver'))
  }
  let [x0, y0, x1, y1] = [72, 96, 0, 0]
  s.cells.forEach((c, n) => { if (c) { const x = n % 72, y = Math.floor(n / 72); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } })
  const out = new Canvas(x1 - x0 + 1, y1 - y0 + 1)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.px(x - x0, y - y0, s.get(x, y))
  return out
}

/** Icône de la boutique : la pièce seule, avec la même matière que sur Billy (28 × 24). */
export function iconCanvas(layer: BillyLayer, level: number): Canvas {
  if (level === MYTHIC_LOOK) return mythicIcon(layer)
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
      const gun = GUNS[level] ?? GUNS[0]!
      if (gun.kind === 'rifle') {
        const barrel: Material = gun.metal === 'steel' ? 'slate' : gun.metal
        s.limb([[9, 15], [3, 20]], 2.2, gun.grip).limb([[1.4, 18.6], [3, 22]], 0.7, gun.metal, { shade: 1 })
        s.limb([[14, 11.6], [26, 3]], 1.1, barrel, { shade: 1 }).limb([[14, 12.2], [18, 9.2]], 1.5, gun.grip, { shade: 1 })
        s.limb([[9, 15], [14, 11.4]], 1.8, gun.metal)
        return s.stamp(10, 16, ['..kkk', 'k...k', 'mk..k', '.mmk.', '..k..'], keys(gun.metal)).px(26, 0, INK).px(25, 1, tone(gun.metal, 0))
      }
      if (gun.kind === 'sawed') {
        s.limb([[9, 14], [3, 19]], 2.4, gun.grip)
        s.limb([[13, 13], [24, 7.6]], 1.4, 'slate', { shade: 1 }).limb([[12, 10.4], [23, 5]], 1.4, 'slate').limb([[14, 14.4], [19, 12]], 1.4, gun.grip, { shade: 1 })
        s.limb([[9, 13.4], [12.6, 11.6]], 2.4, gun.metal)
        return s.stamp(7, 8, ['kk.', 'kmk', '.kk'], keys(gun.metal)).stamp(9, 17, ['k..k', 'k..k', '.kk.'], { k: INK }).px(24, 4, INK).px(25, 7, INK)
      }
      s.limb([[8, 12], [5, 19]], 2.2, gun.grip, { shade: 1 })
      const end = gun.kind === 'small' ? 19 : 25
      s.spans([[6, 9, end], [8, 9, end]], gun.metal, { shade: 1 }).spans([[6, 7, 14], [11, 7, 14]], gun.metal, { shade: 1 })
      s.rect(9, 7, 1, 4, tone(gun.metal, 2)).rect(12, 7, 1, 4, tone(gun.metal, 2)).stamp(9, 12, ['k....k', 'k.k..k', '.kkkk.'], { k: INK }).stamp(5, 5, ['kk.', 'kmk', '.kk'], keys(gun.metal))
      s.px(end - 1, 4, INK).px(end - 1, 5, tone(gun.metal, 1))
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
