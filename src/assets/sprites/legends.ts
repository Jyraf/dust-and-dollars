import { coatBack, hat, head, legs } from './boss'
import type { Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Légendes de la Ligne du Pacifique (GDD §9.11). Le Sourd n'a aucun signal : tout se lit sur ses mains.
 * Quatre poses très différentes : au repos, main au chapeau, cornet à l'oreille, et l'arme sortie.
 */
type Pose = 'rest' | 'hat' | 'ear' | 'draw' | 'bare'

/** Poncho à rayures : large aux épaules, ourlet à franges. */
function poncho(s: Sheet) {
  const stripes: Material[] = ['rust', 'rust', 'cream', 'red', 'cream', 'rust', 'rust', 'slate', 'rust']
  s.spans([[25, 25, 46], [29, 15, 56], [40, 10, 61], [54, 8, 63], [60, 12, 59]], 'rust', {
    shade: 4,
    // Les rayures suivent le tombé du tissu : plus basses au milieu.
    tint: (x, y) => stripes[Math.floor((y - 24 - Math.round(3 - Math.abs(x - 35.5) / 9)) / 4)] ?? 'rust',
  })
  for (const [x, y0] of [[21, 34], [28, 40], [43, 40], [50, 34]] as const) for (let y = y0; y < 58; y++) s.px(x + (x < 35 ? -1 : 1) * Math.floor((y - y0) / 9), y, tone('rust', 2))
  for (let x = 12; x < 60; x += 3) s.stamp(x, 60, ['km', 'km', '.k'], keys('cream'))
}

/** Bras gauche ou droit : la manche, claire pour se lire même la nuit sur un petit écran, sort du poncho, puis la main. */
export const sleeve = (s: Sheet, from: readonly [number, number], elbow: readonly [number, number], to: readonly [number, number]) => s.limb([from, elbow, to], 3.8, 'white', { shade: 1 })
const hand = (s: Sheet, x: number, y: number) => s.disc(x, y, 3, 3.4, 'tawny', { shade: 1 }).stamp(x - 2, y + 1, ['d.d.d'], keys('tawny'))

/** Cornet acoustique en laiton : le pavillon s'ouvre vers le haut. */
const HORN = ['kkkkkkkkkk', 'kddddddddk', 'kllmmmmmdk', '.kllmmmdk.', '..klmmdk..', '..klmmk...', '...klmk...', '...klmk...', '....kmk...', '....kmk...', '.....kk...']

/** Son revolver, long et nickelé, canon vers la gauche. */
export const GUN = ['.kkkkkkkkkkkkkk...', 'kllllllllllllmkk.', 'kmmmmmmkllmdkmmk.', '.kkkkkkkmmddkmdk.', '.......kkkkkkwwk.', '..........kwwwk..', '..........kwwk...', '...........kk....']

/** Chapeau, et la plume de vautour passée dans le ruban. */
function deafHat(s: Sheet) {
  hat(s, 'worn', 'dark', { brim: 25, curl: 2, worn: true })
  s.limb([[42, 8], [48, 0]], 1.1, 'black', { shade: 1 }).px(48, 0, tone('white', 0)).px(47, 1, tone('white', 0))
}

/** Gros plan sur son regard, façon western (GDD §9.11) ; les yeux se plissent sur la deuxième image. */
function deafEyes(squint: boolean): Canvas {
  const s = new Sheet(96, 24)
  s.shape(() => true, 'tawny', { ink: false, shade: 0 })
  // L'ombre du chapeau, puis les cheveux de chaque côté
  for (let y = 0; y < 24; y++) for (let x = 0; x < 96; x++) {
    if (y < 7 || (y < 9 && (x + y) % 2)) s.px(x, y, tone('tawny', 2))
    if (y < 4) s.px(x, y, y === 3 ? '#2a1614' : tone('worn', y ? 2 : 1))
  }
  for (const side of [0, 1]) {
    const at = (x: number) => (side ? 95 - x : x)
    for (let y = 4; y < 24; y++) for (let x = 0; x < 11 + (y % 5 === 0 ? 1 : 0); x++) s.px(at(x), y, x > 9 ? '#2a1614' : tone('silver', x % 4 === 3 ? 2 : x % 4 === 1 ? 0 : 1))
    // Sourcils en broussaille, plus bas vers le nez
    for (let x = 19; x < 43; x++) { const y = 7 + Math.floor((x - 19) / 8) + (squint ? 1 : 0); for (let k = 0; k < 4; k++) s.px(at(x), y + k, k === 3 ? '#2a1614' : tone('silver', k === 0 ? 0 : (x + k) % 3 ? 1 : 2)); if (x % 4 === 0) s.px(at(x), y - 1, tone('silver', 0)) }
    // L'œil : une fente, et l'éclat
    const open = squint ? 1 : 3
    for (let x = 23; x < 40; x++) for (let k = 0; k < open + 2; k++) {
      const edge = k === 0 || k === open + 1 || x < 24 || x > 38, pupil = x > 29 && x < 35
      s.px(at(x), 13 + k, edge ? '#2a1614' : pupil ? (x === (side ? 33 : 31) && k === 1 ? '#fffbe6' : '#38507a') : '#f4ecd8')
    }
    // Pattes-d'oie et poches
    for (const [x, y] of [[18, 13], [17, 12], [16, 11], [18, 16], [17, 17], [16, 18], [18, 15], [25, 20], [26, 21], [27, 21], [28, 22], [29, 22], [30, 22], [31, 22], [32, 22], [33, 21], [34, 21], [35, 20]] as const) s.px(at(x), y, tone('tawny', 2))
    for (let y = 11; y < 24; y++) s.px(at(43 - (y > 19 ? y - 19 : 0)), y, tone('tawny', 2))
    for (let y = 12; y < 23; y++) if (!side) s.px(46, y, tone('tawny', 0)).px(47, y, tone('tawny', 0))
  }
  return s
}

function deaf(pose: Pose): Canvas {
  const s = new Sheet(72, 92)
  coatBack(s, 'dark', 'black')
  legs(s, 'worn', 'dark', 'steel')
  // Étui sur la cuisse, du côté qui dégaine : vide quand l'arme est sortie
  s.spans([[58, 17, 24], [70, 18, 23]], 'leather', { shade: 2 })
  if (pose !== 'draw') s.stamp(17, 52, ['.kkkk.', 'kwwddk', 'kwwddk', 'kwdddk', '.kkkk.'], keys('wood', { w: tone('wood', 0) }))
  if (pose !== 'draw') sleeve(s, [14, 44], [10, 52], [10, 60])
  if (pose === 'rest' || pose === 'draw' || pose === 'bare') sleeve(s, [57, 44], [61, 52], [61, 60])
  poncho(s)
  // Le bras jaillit devant le poncho, revolver pointé vers Billy
  if (pose === 'draw') sleeve(s, [24, 36], [9, 38], [16, 48])
  if (pose === 'rest' || pose === 'draw' || pose === 'bare') hand(s, 61, 64)
  if (pose !== 'draw') hand(s, 10, 64)
  else {
    s.stamp(0, 45, GUN, keys('white', { w: tone('wood', 1) }))
    hand(s, 17, 51)
  }
  // Cornet à la ceinture tant qu'il ne s'en sert pas
  if (pose !== 'ear') s.stamp(44, 52, HORN, keys('gold'))

  head(s, 'tawny', 'silver')
  // Rides, longue moustache blanche et barbe de trois jours
  s.stamp(30, 19, ['d..........d', '.d........d.'], keys('tawny'))
  s.stamp(27, 20, ['.....kkkkkkkk.....', '..kkklllmmlllkkk..', '.klllmmkkkkmmlllk.', '.kllk........kllk.', '.klk..........klk.', '.kk............kk.'], keys('silver'))
  s.both(71, [[14, 24, 27], [22, 23, 26], [29, 22, 25]], 'silver', { shade: 1 })
  s.spans([[26, 27, 44], [29, 25, 46]], 'red', { shade: 3 })
  if (pose === 'bare') s.spans([[7, 32, 39], [9, 28, 43], [15, 26, 45]], 'tawny', { shade: 2 }).stamp(30, 9, ['ll', 'l'], keys('tawny'))
  else deafHat(s)

  if (pose === 'hat') {
    sleeve(s, [57, 40], [67, 30], [60, 16])
    hand(s, 59, 12)
  }
  if (pose === 'ear') {
    s.stamp(46, 5, HORN, keys('gold'))
    sleeve(s, [57, 40], [66, 32], [57, 22])
    hand(s, 54, 18)
  }
  return s
}

export const LEGEND_ART: Record<string, () => Canvas> = {
  'legend.canyon': () => deaf('rest'),
  'legend.canyon.hat': () => deaf('hat'),
  'legend.canyon.ear': () => deaf('ear'),
  'legend.canyon.draw': () => deaf('draw'),
  'legend.canyon.bare': () => deaf('bare'),
  'legend.canyon.hatOnly': () => {
    const s = new Sheet(72, 24)
    deafHat(s)
    return s
  },
  'legend.canyon.eyes': () => deafEyes(false),
  'legend.canyon.squint': () => deafEyes(true),
}
