/** Personnages en pied (52 × 74), dessinés comme les bandits : l'allié otage des duels et les habitants (GDD §14.3). */
import { Canvas, INK } from '../sprites/canvas'
import { breathe, nod } from '../sprites/puppet'
import { keys, Sheet, tone, type Material, type Span } from '../sprites/sheet'

type Points = readonly (readonly [number, number])[]
interface FigureArt {
  /** gilet, redingote, long manteau, veste à franges, tablier, combinaison, robe. */
  outfit: 'vest' | 'frock' | 'duster' | 'fringe' | 'apron' | 'coverall' | 'dress'
  cloth: Material
  shirt: Material
  sleeve?: Material
  pants: Material
  boots: Material
  shoes?: boolean
  skin?: Material
  hair: Material
  hairStyle?: 'short' | 'long' | 'braids' | 'bun' | 'bald' | 'singed'
  hat?: { kind: 'cowboy' | 'top' | 'bowler' | 'cap'; felt: Material; band: Material; brim?: number }
  beard?: 'long' | 'full' | 'moustache' | 'handlebar'
  bandana?: { cloth: Material; up?: boolean }
  tie?: Material
  glasses?: boolean
  monocle?: boolean
  woman?: boolean
  /** Bras gauche et droit (vus de face) : épaule, coude, main. */
  arms?: readonly [Points, Points]
  belly?: boolean
  /** Tenue de mythe (GDD §6.8) : liseré d'or. */
  trim?: boolean
}

const AXIS = 51
const DOWN: Points = [[18, 27], [14, 35], [14, 42]]
const DOWN_R: Points = [[33, 27], [37, 35], [37, 42]]
const FRONT: Points = [[18, 27], [14, 34], [20, 37]]
const FRONT_R: Points = [[33, 27], [37, 34], [31, 37]]
const HIP: Points = [[18, 27], [11, 33], [18, 38]]
const TIED: Points = [[18, 27], [16, 34], [17, 40]]
const TIED_R: Points = [[33, 27], [35, 34], [34, 40]]
const UP_R: Points = [[33, 27], [40, 29], [42, 20]]

const ART: Record<string, FigureArt> = {
  papyPepite: { outfit: 'vest', cloth: 'suede', shirt: 'red', pants: 'worn', boots: 'brown', hair: 'silver', hat: { kind: 'cowboy', felt: 'worn', band: 'gold', brim: 11 }, beard: 'long', arms: [FRONT, FRONT_R] },
  rosieLasso: { outfit: 'vest', cloth: 'suede', shirt: 'blue', pants: 'denim', boots: 'leather', hair: 'ginger', hairStyle: 'braids', hat: { kind: 'cowboy', felt: 'straw', band: 'red', brim: 13 }, bandana: { cloth: 'cream' }, woman: true, arms: [HIP, DOWN_R] },
  luckyLou: { outfit: 'vest', cloth: 'purple', shirt: 'white', pants: 'slate', boots: 'dark', shoes: true, hair: 'black', hat: { kind: 'bowler', felt: 'dark', band: 'red' }, beard: 'moustache', tie: 'red', arms: [DOWN, FRONT_R] },
  mortimerLapelle: { outfit: 'frock', cloth: 'black', shirt: 'white', pants: 'slate', boots: 'dark', shoes: true, skin: 'pale', hair: 'black', hairStyle: 'long', hat: { kind: 'top', felt: 'black', band: 'purple' }, tie: 'purple', arms: [FRONT, FRONT_R] },
  dynamiteDan: { outfit: 'coverall', cloth: 'red', shirt: 'dark', pants: 'red', boots: 'dark', skin: 'sooty', hair: 'black', hairStyle: 'singed', arms: [HIP, UP_R] },
  mabelBricABrac: { outfit: 'dress', cloth: 'green', shirt: 'green', pants: 'green', boots: 'dark', hair: 'grey', hairStyle: 'bun', glasses: true, woman: true, arms: [FRONT, FRONT_R] },
  hankSansFrein: { outfit: 'duster', cloth: 'orange', shirt: 'cream', pants: 'brown', boots: 'leather', hair: 'hair', hat: { kind: 'cowboy', felt: 'grey', band: 'dark', brim: 10 }, beard: 'full', bandana: { cloth: 'blue' }, arms: [DOWN, UP_R] },
  ebenezerGrosSous: { outfit: 'frock', cloth: 'green', shirt: 'gold', pants: 'grey', boots: 'dark', shoes: true, hair: 'silver', hat: { kind: 'top', felt: 'black', band: 'gold' }, beard: 'moustache', monocle: true, tie: 'red', belly: true, arms: [DOWN, DOWN_R] },
  gedeonBourde: { outfit: 'vest', cloth: 'dark', shirt: 'tan', pants: 'denim', boots: 'leather', hair: 'blond', hat: { kind: 'cowboy', felt: 'cream', band: 'dark', brim: 14 }, beard: 'moustache', bandana: { cloth: 'red' }, arms: [HIP, DOWN_R] },
  baronVapeur: { outfit: 'frock', cloth: 'navy', shirt: 'red', pants: 'grey', boots: 'dark', shoes: true, hair: 'ginger', hat: { kind: 'top', felt: 'red', band: 'gold' }, beard: 'handlebar', tie: 'gold', arms: [HIP, DOWN_R] },
  gunsmith: { outfit: 'apron', cloth: 'leather', shirt: 'slate', pants: 'brown', boots: 'dark', hair: 'silver', hairStyle: 'bald', glasses: true, beard: 'moustache', arms: [FRONT, FRONT_R] },
  sharpshooter: { outfit: 'fringe', cloth: 'suede', shirt: 'cream', pants: 'leather', boots: 'dark', hair: 'black', hairStyle: 'long', hat: { kind: 'cowboy', felt: 'purple', band: 'gold', brim: 13 }, woman: true, arms: [HIP, FRONT_R] },
  mayor: { outfit: 'frock', cloth: 'navy', shirt: 'white', pants: 'grey', boots: 'dark', shoes: true, hair: 'silver', hat: { kind: 'top', felt: 'navy', band: 'white' }, beard: 'moustache', belly: true, tie: 'black', arms: [HIP, UP_R] },
  bountyHunter: { outfit: 'duster', cloth: 'slate', shirt: 'black', pants: 'black', boots: 'dark', hair: 'black', hat: { kind: 'cowboy', felt: 'black', band: 'orange', brim: 13 }, bandana: { cloth: 'orange', up: true }, arms: [DOWN, FRONT_R] },
  dollyPointBarre: { outfit: 'vest', cloth: 'blue', shirt: 'white', pants: 'slate', boots: 'dark', hair: 'hair', hairStyle: 'long', glasses: true, hat: { kind: 'bowler', felt: 'green', band: 'dark' }, woman: true, tie: 'red', arms: [FRONT, FRONT_R] },
  eusebeBoum: { outfit: 'duster', cloth: 'white', shirt: 'green', pants: 'slate', boots: 'dark', shoes: true, skin: 'sooty', hair: 'silver', hairStyle: 'singed', arms: [DOWN, UP_R] },
  gretaGravier: { outfit: 'coverall', cloth: 'orange', shirt: 'cream', sleeve: 'cream', pants: 'orange', boots: 'leather', hair: 'blond', hairStyle: 'braids', hat: { kind: 'cowboy', felt: 'straw', band: 'orange', brim: 11 }, woman: true, arms: [HIP, DOWN_R] },
  folkCowboy: { outfit: 'vest', cloth: 'olive', shirt: 'cream', pants: 'brown', boots: 'dark', hair: 'hair', hat: { kind: 'cowboy', felt: 'felt', band: 'dark', brim: 10 } },
  folkFarmer: { outfit: 'coverall', cloth: 'denim', shirt: 'red', sleeve: 'red', pants: 'denim', boots: 'brown', hair: 'ginger', hat: { kind: 'cowboy', felt: 'straw', band: 'worn', brim: 11 }, beard: 'full' },
  folkLady: { outfit: 'dress', cloth: 'pink', shirt: 'pink', pants: 'pink', boots: 'dark', hair: 'blond', hairStyle: 'bun', woman: true },
  folkTraveller: { outfit: 'frock', cloth: 'brown', shirt: 'white', pants: 'slate', boots: 'dark', shoes: true, hair: 'black', hat: { kind: 'bowler', felt: 'dark', band: 'red' }, tie: 'red' },
  folkShopper: { outfit: 'dress', cloth: 'blue', shirt: 'blue', pants: 'blue', boots: 'dark', hair: 'hair', hairStyle: 'bun', woman: true },
}

/** Tenue des alliés mythiques (GDD §6.8) : ce qui change par rapport à leur tenue de tous les jours. */
const cowboy = (felt: Material, band: Material, brim = 14) => ({ kind: 'cowboy', felt, band, brim }) as const
const top = (felt: Material, band: Material) => ({ kind: 'top', felt, band }) as const
const MYTHIC: Record<string, Partial<FigureArt>> = {
  papyPepite: { outfit: 'duster', cloth: 'brown', pants: 'dark', boots: 'leather', hat: cowboy('brown', 'gold') },
  rosieLasso: { outfit: 'fringe', cloth: 'cream', shirt: 'red', sleeve: 'cream', bandana: { cloth: 'red' }, hat: cowboy('white', 'red', 16) },
  luckyLou: { outfit: 'frock', cloth: 'purple', shirt: 'white', pants: 'black', hat: { kind: 'bowler', felt: 'purple', band: 'gold' }, tie: 'gold' },
  mortimerLapelle: { outfit: 'duster', cloth: 'black', shirt: 'purple', pants: 'black', tie: 'white', hat: top('black', 'purple') },
  dynamiteDan: { outfit: 'duster', cloth: 'red', shirt: 'black', pants: 'dark', boots: 'black' },
  mabelBricABrac: { cloth: 'purple', shirt: 'purple', hairStyle: 'short', hat: cowboy('purple', 'gold', 13) },
  hankSansFrein: { cloth: 'dark', shirt: 'cream', pants: 'black', boots: 'leather', bandana: { cloth: 'orange' }, hat: cowboy('black', 'orange', 13) },
  ebenezerGrosSous: { cloth: 'cream', shirt: 'green', pants: 'cream', hat: top('cream', 'green'), tie: 'green' },
  gedeonBourde: { outfit: 'duster', cloth: 'tan', shirt: 'navy', pants: 'dark', bandana: { cloth: 'navy' }, hat: cowboy('white', 'gold', 15) },
  baronVapeur: { cloth: 'red', shirt: 'black', pants: 'black', hat: top('black', 'red') },
  gunsmith: { cloth: 'black', shirt: 'red', pants: 'dark', hat: { kind: 'bowler', felt: 'black', band: 'gold' } },
  sharpshooter: { cloth: 'white', shirt: 'purple', pants: 'black', boots: 'purple', hat: cowboy('white', 'purple', 15) },
  dollyPointBarre: { outfit: 'duster', cloth: 'navy', shirt: 'cream', pants: 'dark', boots: 'leather', tie: 'gold', hat: cowboy('navy', 'gold', 13) },
  eusebeBoum: { cloth: 'black', shirt: 'green', pants: 'black', hairStyle: 'short', glasses: true, hat: top('black', 'green') },
  gretaGravier: { outfit: 'duster', cloth: 'dark', shirt: 'orange', sleeve: 'dark', pants: 'denim', hat: cowboy('black', 'gold', 14) },
  mayor: { cloth: 'white', shirt: 'navy', pants: 'white', tie: 'red', hat: top('white', 'navy') },
  bountyHunter: { cloth: 'red', pants: 'black', bandana: { cloth: 'black', up: true }, hat: cowboy('black', 'red', 14) },
}
for (const [id, look] of Object.entries(MYTHIC)) ART[`${id}.mythic`] = { ...ART[id], ...look, trim: true }

const drawn = new Map<string, Canvas>()
const cached = (key: string, paint: () => Canvas): Canvas => {
  const known = drawn.get(key) ?? paint()
  drawn.set(key, known)
  return known
}
const baseOf = (id: string): string => id.replace('.mythic', '')
export const figure = (id: string): Canvas => cached(id, () => draw(baseOf(id), ART[id]))
/** Un habitant qui salue, ou qui respire. */
export const FOLK_POSES = ['dip', 'look', 'wave1', 'wave2'] as const
export const folkPose = (id: string, pose: (typeof FOLK_POSES)[number]): Canvas => cached(`${id}:${pose}`, () => (
  pose === 'dip' ? breathe(figure(id), 38) : pose === 'look' ? nod(figure(id), 21, 1) : draw(baseOf(id), { ...ART[id], arms: [DOWN, pose === 'wave1' ? UP_R : [[33, 27], [41, 28], [46, 20]]] })
))
/** L'otage : bras le long du corps, cordes et bâillon, sans ses objets. */
export const tiedFigure = (id: string): Canvas => cached(`${id}:tied`, () => bind(draw(id, { ...ART[id], arms: [TIED, TIED_R] }, true)))
/** Le poteau auquel l'otage est attaché ; dessiné à part, il ne gigote pas. */
export const hostagePost = (): Canvas => cached('post', () => {
  const s = new Sheet(14, 86).spans([[2, 3, 10], [84, 3, 10]], 'wood', { shade: 2 }).spans([[1, 2, 11], [4, 2, 11]], 'wood', { shade: 2 })
  for (const [x, y, h] of [[5, 9, 14], [7, 20, 22], [5, 48, 12], [8, 60, 18]] as const) s.rect(x, y, 1, h, tone('wood', 2))
  return s
})

function draw(id: string, o: FigureArt, tied = false): Sheet {
  const s = new Sheet(52, 74)
  const { outfit, cloth, hair, skin = 'skin' } = o
  const sleeve = o.sleeve ?? (outfit === 'frock' || outfit === 'duster' || outfit === 'fringe' || outfit === 'coverall' ? cloth : o.shirt)
  const [left, right] = o.arms ?? [DOWN, DOWN_R]
  const w = o.belly ? 2 : 0

  // Derrière le corps : cheveux longs, pans du manteau, objets portés dans le dos
  if (o.hairStyle === 'long') s.spans(o.woman ? [[12, 19, 32], [24, 17, 34], [32, 18, 33]] : [[12, 19, 32], [23, 19, 32]], hair)
  if (outfit === 'duster') s.spans([[25, 18, 33], [62, 13, 38]], cloth).spans([[38, 20, 31], [62, 17, 34]], 'black', { ink: false })
  if (outfit === 'frock') s.spans([[36, 19, 32], [56, 17, 34]], cloth).spans([[40, 21, 30], [56, 21, 30]], 'black', { ink: false })
  if (id === 'sharpshooter' && !tied) rifle(s, 38, 2)
  if (id === 'gunsmith' && !tied) rifle(s, 41, 6)

  // Jambes ou robe
  if (outfit === 'dress') {
    s.both(AXIS, [[67, 19, 24], [70, 18, 24]], o.boots)
    s.spans([[36, 21, 30], [40, 18, 33], [54, 14, 37], [68, 12, 39]], cloth, { shade: 3 })
    for (const [x, d] of [[18, -4], [23, -2], [29, 2], [33, 4]]) for (let y = 44; y < 68; y++) s.px(Math.round(x + (d * (y - 44)) / 24), y, tone(cloth, 2)).px(Math.round(x - 1 + (d * (y - 44)) / 24), y, tone(cloth, y % 7 ? 1 : 0))
    s.shape((x, y) => (y === 66 || y === 67) && x >= 12 && x <= 39, cloth, { shade: 1, ink: false })
  } else {
    s.both(AXIS, [[43, 19, 25], [52, 19, 24], [65, 18, 22]], o.pants)
    s.spans([[37, 21 - w, 30 + w], [42, 19 - w / 2, 32 + w / 2], [44, 19, 32]], o.pants, { shade: 2 }).rect(25, 44, 2, 3, INK)
    // Plis du genou
    for (const x of [19, 29]) s.stamp(x, 54, ['.dd', 'd..'], keys(o.pants))
    if (o.shoes) s.both(AXIS, [[66, 18, 22], [68, 16, 22], [70, 15, 22]], o.boots)
    else {
      s.both(AXIS, [[56, 17, 23], [59, 18, 22], [66, 18, 22], [68, 16, 22], [70, 14, 22]], o.boots)
      for (const x of [17, 28]) s.stamp(x, 56, ['lll.ll.'], keys(o.boots))
    }
    s.stamp(14, 71, ['kkkkkkkkk......kkkkkkkkk'], { k: INK })
  }

  // Buste
  s.spans([[22, 21, 30], [25, 18, 33], [32, 19 - w, 32 + w], [38, 21 - w * 1.5, 30 + w * 1.5]], o.shirt, { shade: 3 })
  for (let y = 26; y < 38; y += 3) s.px(26, y, tone(o.shirt, 2))
  if (outfit !== 'dress' && outfit !== 'apron' && outfit !== 'coverall') {
    s.spans([[38, 20 - w, 31 + w], [40, 20 - w, 31 + w]], 'dark', { shade: 1 }).stamp(23, 37, ['kkkkkk', 'kllmmk', 'kl..mk', 'klmmmk', 'kkkkkk'], keys('gold', { '.': tone('dark', 2) }))
  }
  if (outfit === 'vest') {
    s.both(AXIS, [[23, 20, 22], [25, 19, 22], [34, 19, 23], [39, 20, 24], [41, 22, 23]], cloth)
    for (const y of [28, 31, 34]) s.px(23, y, tone('gold', 0))
    s.stamp(20, 33, ['ddd'], keys(cloth)).stamp(29, 33, ['ddd'], keys(cloth))
  } else if (outfit === 'frock' || outfit === 'duster') {
    const long: readonly Span[] = outfit === 'frock' ? [[23, 20, 22], [25, 17, 22], [33, 18 - w, 23 - w], [38, 18 - w, 22 - w], [48, 16, 21], [57, 15, 19]] : [[23, 20, 22], [25, 17, 22], [36, 18, 22], [48, 15, 20], [64, 11, 17]]
    s.both(AXIS, long, cloth)
    if (o.trim) edge(s, long)
    s.stamp(19, 23, ['.ll.', '..ll', '..ll', '..l.', '.ll.', '.l..', 'l...'], keys(cloth)).stamp(29, 23, ['.dd.', 'dd..', 'dd..', '.d..', '.dd.', '..d.', '...d'], keys(cloth))
    if (outfit === 'frock') for (const y of [31, 34, 37]) s.px(22 - w, y, tone('gold', 0)).px(29 + w, y, tone('gold', 1))
  } else if (outfit === 'fringe') {
    s.both(AXIS, [[23, 20, 22], [25, 17, 23], [36, 19, 23], [44, 18, 23]], cloth)
    for (let x = 18; x < 34; x++) if (x < 24 || x > 27) s.rect(x, 45, 1, x % 2 ? 3 : 1, tone(cloth, x % 2 ? 1 : 2))
    for (let x = 18; x < 34; x++) if (x < 23 || x > 28) s.px(x, 29, tone(cloth, 0)).px(x, 30, x % 2 ? tone(cloth, 2) : tone(cloth, 1)).px(x, 31, x % 2 ? tone(cloth, 2) : tone(cloth, 1))
  } else if (outfit === 'apron') {
    s.spans([[27, 21, 30], [36, 20, 31], [40, 18, 33], [58, 17, 34]], cloth).stamp(21, 44, ['dddddddddd', 'd...dd...d', 'd...dd...d', 'dddddddddd'], keys(cloth))
    for (const x of [21, 30]) s.rect(x, 22, 1, 5, tone(cloth, x < 26 ? 0 : 2))
  } else if (outfit === 'coverall') {
    s.spans([[25, 18, 33], [38, 20, 31], [43, 19, 32]], cloth, { shade: 3 }).spans([[22, 23, 28], [27, 25, 26]], o.shirt, { shade: 1 })
    for (let y = 29; y < 42; y += 3) s.px(25, y, tone('gold', 0))
    s.spans([[38, 20, 31], [39, 20, 31]], 'dark', { shade: 1 })
  } else {
    s.spans([[23, 21, 30], [25, 18, 33], [35, 21, 30]], cloth, { shade: 3 })
    s.stamp(22, 22, ['wwwwwwww', '.wwwwww.', '..wwww..'], { w: tone('white', 0) })
    if (id === 'mabelBricABrac') {
      s.spans([[27, 21, 30], [36, 21, 30], [40, 19, 32], [60, 16, 35]], 'white').stamp(19, 46, ['dddddd..dddddd', 'd....d..d....d', 'd....d..d....d', '.dddd....dddd.'], keys('white'))
      s.rect(20, 36, 12, 2, tone('red')).rect(20, 37, 12, 1, tone('red', 2))
    }
  }
  if (id === 'papyPepite') s.stamp(18, 47, ['lmkm', 'mmmk', 'kmkd'], keys('orange'))
  if (id === 'rosieLasso') {
    // Jambières de cuir
    s.both(AXIS, [[42, 18, 23], [48, 17, 23], [64, 16, 21]], 'suede')
    for (let y = 46; y < 64; y += 2) s.px(16 - Math.round((y - 46) / 12), y, tone('suede', 2)).px(35 + Math.round((y - 46) / 12), y, tone('suede', 2))
  }
  if (id === 'mayor') for (let i = 0; i < 15; i++) s.rect(18 + i, 24 + i, 1, 2, tone('red')).rect(18 + i, 26 + i, 1, 1, tone('white', 0)).rect(18 + i, 27 + i, 1, 1, tone('blue'))
  if (id === 'ebenezerGrosSous' || id === 'baronVapeur') s.stamp(21, 32, ['y........y', '.yy....yy.', '...yyyy...'], { y: tone('gold', 0) })
  if (id === 'dynamiteDan') for (let i = 0; i < 6; i++) s.rect(18 + i * 2.5, 26 + i * 2, 2, 5, tone('paper', 0)).rect(18 + i * 2.5, 26 + i * 2, 1, 5, INK)
  if (id === 'gedeonBourde' || id === 'mayor') s.stamp(28, 25, ['...l...', '..klk..', 'llllmmm', '.lllmm.', '.lm.md.', '.m...d.'], keys('gold'))
  if (outfit === 'duster' || id === 'gedeonBourde' || id === 'sharpshooter') s.spans([[41, 32, 35], [50, 33, 35]], 'dark', { shade: 1 }).stamp(33, 37, ['kkk', 'kwk', 'kdk'], { k: INK, w: tone('steel', 0), d: tone('wood') })

  // Bras
  for (const [arm, side] of [[left, 0], [right, 1]] as const) {
    const [hx, hy] = arm[2]
    const [ex, ey] = arm[1]
    s.limb(arm, 2.3, sleeve)
    const [dx, dy] = [Math.sign(hx - ex) * (Math.abs(hx - ex) > 3 ? 2 : 0), Math.abs(hx - ex) > 3 ? 1 : hy > ey ? 3 : -3]
    s.disc(hx + dx, hy + dy, 1.9, 1.9, skin, { shade: 1 })
    if (o.outfit === 'frock' || o.outfit === 'dress') s.rect(hx - 1 + dx / 2, hy + Math.sign(dy) * 1, 3, 1, tone('white', 0))
    if (id === 'luckyLou') s.rect(side ? 34 : 15, 31, 3, 1, tone('red', 0))
    if (outfit === 'fringe') for (let i = 0; i < 4; i++) s.rect(side ? 36 : 12 + i, side ? 30 + i * 2 : 34, 1, 2, tone(cloth, 2))
  }

  if (o.trim && (outfit === 'dress' || outfit === 'apron')) for (let x = outfit === 'dress' ? 13 : 18; x <= (outfit === 'dress' ? 38 : 33); x++) s.px(x, outfit === 'dress' ? 65 : 56, tone('gold', x % 3 ? 1 : 0))
  head(s, o)
  if (!tied) props(s, id)
  return s
}

/** Liseré d'or le long des deux pans, puis au bas du manteau. */
function edge(s: Sheet, rows: readonly Span[]): void {
  const gold = (x: number, y: number) => s.px(x, y, tone('gold', y % 3 ? 1 : 0)).px(AXIS - x, y, tone('gold', y % 3 ? 2 : 1))
  rows.slice(1).forEach(([y1, l1, r1], i) => {
    const [y0, l0, r0] = rows[i]!
    for (let y = Math.max(27, y0); y <= y1; y++) gold(Math.round(r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)), y)
    if (i === rows.length - 2) for (let x = Math.round(l0 + (l1 - l0)); x <= r1; x++) gold(x, y1)
  })
}

function bind(s: Sheet): Canvas {
  const rope = (y: number, l: number, r: number) => {
    s.shape((x, j) => (j === y || j === y + 1) && x >= l && x <= r, 'rope', { shade: 1 })
    for (let x = l + 1; x < r; x += 3) s.px(x, y, tone('rope', 2)).px(x + 1, y + 1, tone('rope', 2))
  }
  rope(28, 14, 37); rope(31, 14, 37); rope(36, 14, 37); rope(54, 17, 34); rope(57, 17, 34)
  // Nœud et bâillon
  s.stamp(23, 30, ['.kk.kk.', 'klmkmdk', '.kmmmk.', 'klkkkmk', 'kmk.kdk', '.k...k.'], keys('rope'))
  return s.spans([[17, 21, 30], [20, 21, 30]], 'white', { shade: 1 }).stamp(23, 18, ['..d..', '.d.d.'], keys('white')).stamp(31, 17, ['kkk.', 'lmmk', 'kkmk', '.kk.'], keys('white'))
}

function head(s: Sheet, o: FigureArt): void {
  const { hair, skin = 'skin', hairStyle = 'short' } = o
  s.spans([[19, 23, 28], [23, 23, 28]], skin, { shade: 2 })
  s.spans([[10, 21, 30], [17, 21, 30], [20, 22, 29], [21, 24, 27]], skin)
  // Oreilles et cheveux
  s.px(20, 15, tone(skin)).px(31, 15, tone(skin, 2)).px(19, 15, INK).px(32, 15, INK)
  if (hairStyle !== 'bald') s.spans([[7, 23, 28], [9, 20, 31], [11, 20, 31]], hair).stamp(20, 12, ['mm........dd', 'm..........d', 'm..........d'], keys(hair))
  else s.spans([[7, 23, 28], [9, 21, 30], [11, 21, 30]], skin).rect(20, 11, 1, 5, tone(hair)).rect(31, 11, 1, 5, tone(hair, 2)).px(23, 9, '#ffe2bd')
  if (o.woman && hairStyle !== 'bun') s.stamp(20, 11, ['mmm......mmd', 'mm........md', 'm..........d', 'm..........d', 'm..........d'], keys(hair))
  // Regard, nez, bouche
  s.stamp(22, 13, ['hh....hh', 'wk....kw', '.k....k.'], { h: tone(hair, hair === 'silver' ? 2 : 1), k: INK, w: '#fff8ea' })
  s.stamp(25, 14, ['l.', 'l.', 'ld', 'dd'], keys(skin)).rect(24, 19, 4, 1, o.woman ? tone('red') : tone(skin, 2))
  if (o.woman) s.px(21, 13, INK).px(30, 13, INK).rect(22, 17, 2, 1, tone('pink')).rect(28, 17, 2, 1, tone('pink'))
  if (o.beard === 'long' || o.beard === 'full') {
    s.spans([[16, 20, 21], [17, 20, 31], [21, 21, 30], [o.beard === 'long' ? 33 : 25, 24, 27]], hair).stamp(22, 17, ['.llmmmm.', 'l..kk..m'], keys(hair)).stamp(24, 19, ['rrrr'], { r: tone('red', 2) })
    for (let y = 22; y < (o.beard === 'long' ? 31 : 24); y += 2) s.px(23 + (y % 3), y, tone(hair, 0)).px(27 - (y % 2), y + 1, tone(hair, 2))
  }
  if (o.beard === 'moustache') s.stamp(21, 17, ['..kkkkkk..', '.klmmmmdk.', 'klmmkkmmdk', '.kk....kk.'], keys(hair))
  if (o.beard === 'handlebar') s.stamp(15, 13, ['..kk..............kk..', '.klmk............kmdk.', 'klkmk............kmkdk', '.k.klmk.kkkkkk.kmdk.k.', '....klmmlmmmmmmmdk....', '.....kkmmmkkmmmkk.....', '.......kkk..kkk.......'], keys(hair))
  if (o.glasses) s.stamp(20, 13, ['kkkkk..kkkkk', '.kwgkkkkwgk.', '.kgek..kegk.', '.kkkk..kkkk.'], { k: '#4a4650', w: '#ffffff', g: '#a8d4e0', e: INK })
  if (o.monocle) s.stamp(26, 12, ['.yyy.', 'ywgky', 'ygggy', '.yyy.', '....y', '....y', '....y'], { y: tone('gold', 0), w: '#ffffff', g: '#a8d4e0', k: INK })
  if (o.skin === 'pale') s.px(22, 16, tone('grey')).px(23, 16, tone('grey')).px(28, 16, tone('grey')).px(29, 16, tone('grey')).px(22, 18, tone('pale', 2)).px(29, 18, tone('pale', 2))
  if (o.tie) s.stamp(22, 22, ['kk....kk', 'klmkkmdk', 'kmmmmmdk', 'kk.kk.kk'], keys(o.tie))
  if (o.bandana?.up) s.spans([[16, 21, 30], [19, 21, 30], [25, 25, 26]], o.bandana.cloth).stamp(22, 17, ['l......d', '.l....d.', '..l..d..'], keys(o.bandana.cloth))
  else if (o.bandana) s.spans([[21, 22, 29], [23, 21, 30], [27, 25, 26]], o.bandana.cloth).stamp(23, 23, ['l...d', '.l.d.'], keys(o.bandana.cloth))
  if (hairStyle === 'bun') s.disc(25.5, 4, 3.6, 3, hair).stamp(21, 8, ['.l.l..d.d.', 'l..l..d..d', 'l..l..d..d'], keys(hair))
  if (hairStyle === 'singed') {
    for (const [x, y] of [[17, 5], [20, 2], [24, 1], [28, 2], [32, 3], [34, 8]] as const) s.limb([[x, y], [25.5 + (x - 25.5) * 0.6, 9]], 1, hair, { shade: 0 })
    s.stamp(20, 10, ['kkkkkkkkkkkk', 'kyygkmmkyygk', 'kygakmmkygak', '.kkk....kkk.'], { k: INK, y: '#ffe9a8', g: tone('amber', 0), a: tone('amber'), m: tone('leather') })
    s.rect(22, 18, 2, 1, tone('sooty', 2)).rect(28, 16, 2, 2, tone('sooty', 2))
  }
  if (hairStyle === 'braids') for (const x of [19, 32]) {
    s.limb([[x, 16], [x, 30]], 1.4, hair, { shade: 1 })
    for (let y = 18; y < 29; y += 3) s.rect(x - 1, y, 3, 1, tone(hair, 2))
    s.rect(x - 1, 29, 3, 2, tone('red', 0))
  }
  if (!o.hat) return
  const { kind, felt, band, brim = kind === 'top' ? 9 : 8 } = o.hat
  const crown: readonly Span[] = kind === 'top' ? [[0, 20, 31], [2, 20, 31], [9, 21, 30]] : kind === 'cowboy' ? [[2, 22, 29], [4, 21, 30], [9, 20, 31]] : [[3, 23, 28], [4, 21, 30], [9, 20, 31]]
  s.spans(crown, felt, { shade: 3 })
  if (kind === 'cowboy') s.stamp(24, 2, ['.dd.', '.dd.', '..d.'], keys(felt)).px(23, 5, tone(felt, 0)).px(23, 6, tone(felt, 0))
  if (kind === 'top') s.rect(23, 1, 1, 6, tone(felt, 0))
  s.shape((x, y) => (y === 7 || y === 8) && x >= 20 && x <= 31, band, { shade: 3 })
  const [l, r] = [26 - brim, 25 + brim]
  s.shape((x, y) => (kind === 'cowboy' && y === 9 && ((x >= l && x <= l + 2) || (x >= r - 2 && x <= r))) || (y === 10 && x >= l + 1 && x <= r - 1) || (y === 11 && x >= l + 4 && x <= r - 4), felt, { shade: 3 })
}

/** Carabine tenue verticalement, le canon en l'air. */
function rifle(s: Sheet, x: number, y: number): void {
  s.limb([[x, y + 1], [x, y + 28]], 1, 'steel', { shade: 1 }).limb([[x + 0.5, y + 12], [x + 0.5, y + 28]], 1.4, 'wood', { shade: 1 }).limb([[x, y + 32], [x + 1, y + 44]], 2.2, 'leather').rect(x - 1, y + 28, 3, 4, tone('steel', 0)).px(x + 2, y + 31, INK).px(x + 3, y + 33, INK)
}

/** Ce que chacun a dans les mains. */
function props(s: Sheet, id: string): void {
  const hand = (x: number, y: number, skin: Material = 'skin') => s.disc(x, y, 1.9, 1.9, skin, { shade: 1 })
  switch (id) {
    case 'papyPepite':
      // Batée pleine de pépites, pioche au pied
      s.limb([[44, 36], [44, 70]], 1, 'wood', { shade: 1 }).stamp(35, 32, ['....kkkkkkkkkk.....', '.kkkllllllllllkkk..', 'kmmmmmkkkkkkkmmmmk.', 'kkkkkk.......kkkkkk'].map((r) => r.slice(0, 17)), keys('steel'))
      s.spans([[37, 16, 35], [39, 17, 34], [42, 21, 30]], 'steel').rect(18, 37, 16, 1, tone('steel', 2)).stamp(20, 35, ['...yy..y....', '.yywyyywyy..', 'yywyyoyyyyoy'], { y: tone('gold', 0), w: '#fff6c8', o: tone('gold', 1) })
      hand(16, 39); hand(35, 39)
      break
    case 'rosieLasso':
      for (const [rx, ry] of [[6.5, 9], [4.5, 7]] as const) s.shape((x, y) => { const d = Math.hypot((x - 40) / rx, (y - 53) / ry); return d <= 1 && d >= 0.72 }, 'rope', { shade: 1 })
      s.stamp(38, 44, ['mdmd', 'dmdm'], keys('rope')); hand(38, 45)
      break
    case 'luckyLou':
      // Sa seule partition
      s.spans([[29, 20, 33], [43, 19, 32]], 'paper', { shade: 1 })
      for (const y of [32, 35, 38, 41]) s.rect(21, y, 10, 1, tone('paper', 2)).stamp(22 + (y % 4), y - 2, ['.k..k', '.k..k', 'kk.kk'], { k: INK })
      hand(33, 38)
      break
    case 'mortimerLapelle':
      // Mètre ruban, déjà tendu
      s.shape((x, y) => x >= 19 && x <= 32 && Math.abs(y - (39 + Math.round(3 * (1 - ((x - 25.5) / 6.5) ** 2)))) <= 1, 'gold', { shade: 0 })
      for (let x = 20; x < 33; x += 2) s.px(x, 39 + Math.round(3 * (1 - ((x - 25.5) / 6.5) ** 2)), INK)
      s.limb([[17, 41], [16, 54]], 0.9, 'gold', { shade: 0 }); hand(18, 39, 'pale'); hand(33, 39, 'pale')
      break
    case 'dynamiteDan':
      s.stamp(37, 5, ['..kkkkkkk..', '.klmklmkdk.', '.klmklmkdk.', '.klmklmkdk.', 'kyyyyyyyyyk', '.klmklmkdk.', '.klmklmkdk.', '.klmklmkdk.', '..kkkkkkk..'], keys('red', { y: tone('rope', 0) }))
      s.stamp(41, 0, ['.o.y.o', '..ywy.', '.oywyo', '..kyo.', '..k...'], { k: INK, y: '#ffe07a', w: '#ffffff', o: '#ff8a2a' }); hand(42, 16, 'sooty')
      break
    case 'mabelBricABrac':
      // Panier garni
      s.stamp(17, 28, ['...kkk.....kk.....', '..krrrk...kggk....', '..krrrk.kkkggkkkk.', '..krrdk.kbbkgkyyk.', '..krrdk.kbbkgkyyk.', '..krrdk.kbdkgkydk.'], { k: INK, r: tone('red', 0), d: tone('red', 2), g: tone('glass', 1), b: tone('blue', 0), y: tone('gold', 0) })
      s.spans([[34, 16, 35], [41, 18, 33]], 'rope')
      for (let y = 35; y < 41; y++) for (let x = 18 + (y % 2) * 2; x < 33; x += 4) s.rect(x, y, 2, 1, tone('rope', 2))
      hand(16, 38); hand(35, 38)
      break
    case 'hankSansFrein':
      // Fouet de cocher
      s.limb([[42, 26], [42, 6]], 0.8, 'leather', { shade: 0 }).limb([[42, 6], [46, 1], [50, 6], [49, 18], [46, 24]], 0.5, 'wood', { shade: 0 }); hand(42, 17)
      s.stamp(20, 5, ['kkkkkkkkkkkk', 'kggwkmmkggwk', 'kgggkmmkgggk', '.kkk....kkk.'], { k: INK, g: '#8fc4d4', w: '#ffffff', m: tone('leather') })
      break
    case 'ebenezerGrosSous':
      s.disc(38, 56, 7, 7.5, 'cream').spans([[46, 36, 40], [48, 35, 41]], 'cream', { shade: 1 }).rect(35, 49, 7, 1, tone('rope', 2)).stamp(35, 52, ['..g...', '.gggg.', 'g.g...', '.ggg..', '..g.g.', 'gggg..', '..g...'], { g: tone('green', 2) }); hand(37, 45)
      s.limb([[13, 47], [13, 70]], 0.8, 'dark', { shade: 0 }).disc(13, 45, 2, 1.8, 'gold', { shade: 1 })
      break
    case 'gedeonBourde':
      // Trousseau de clés
      s.shape((x, y) => { const d = Math.hypot(x - 38, y - 50); return d <= 4.6 && d >= 3 }, 'steel', { shade: 1 })
      for (const [x, y] of [[34, 54], [38, 55], [42, 54]] as const) s.stamp(x - 1, y, ['kmk', 'kmk', 'kmk', 'kmmk', 'kmk', 'kmmk', '.kk'], keys('gold')); hand(37, 45)
      break
    case 'baronVapeur':
      s.limb([[38, 46], [38, 70]], 0.9, 'dark', { shade: 0 }).disc(38, 45, 2.4, 2, 'gold', { shade: 1 })
      break
    case 'dollyPointBarre':
      // Bande de morse qui n'en finit pas
      s.stamp(19, 34, ['.kkkkkkkkkkkk.', 'kllllllllllllk', 'klkklklkkklklk', 'kllllllllllllk', '.kkkkkkkkkkkk.'], keys('paper'))
      s.limb([[32, 37], [35, 44], [31, 51], [35, 58], [32, 64]], 1.1, 'paper', { shade: 0 })
      for (const [x, y] of [[34, 42], [34, 46], [32, 49], [32, 53], [34, 56], [34, 60]] as const) s.px(x, y, INK)
      hand(18, 37); hand(33, 37)
      break
    case 'eusebeBoum':
      // Fiole, à ne pas secouer
      s.stamp(37, 1, ['...kkk...', '...kwk...', '...kwk...', '..kwggk..', '.kwggggk.', 'kwgllgggk', 'kggggglgk', 'kgglggggk', '.kkkkkkk.'], { k: INK, w: '#ffffff', g: tone('green', 0), l: '#e4f0a0' })
      hand(42, 11, 'sooty')
      break
    case 'gretaGravier':
      // Pelle
      s.limb([[38, 30], [38, 58]], 1, 'wood', { shade: 1 }).spans([[57, 34, 42], [66, 34, 42], [71, 37, 39]], 'steel').rect(36, 27, 5, 2, tone('wood')); hand(38, 45)
      break
    case 'gunsmith':
      s.stamp(17, 33, ['.........kkkkkkkkkk', '.kkkkkkkkkllllllllk', 'kddmmlmmkkmmmmmmmmk', 'kdmkkmmmkkkkkkkkkkk', 'kdmk.kkk', 'kwwk', 'kwdk', '.kk'], keys('steel', { w: tone('wood') })); hand(20, 38); hand(33, 38)
      break
    case 'sharpshooter':
      hand(37, 36)
      break
    case 'mayor':
      s.stamp(40, 13, ['k.kk.', 'lklkk', 'llllk', 'kllmk', '.kkk.'], keys('white'))
      break
    case 'bountyHunter':
      s.spans([[27, 21, 33], [42, 21, 33]], 'paper', { shade: 1 }).rect(23, 28, 9, 2, tone('red')).stamp(24, 32, ['..kkk..', '.kkkkk.', '..sss..', '..sss..', '.ddddd.'], { k: INK, s: tone('skin', 0), d: tone('slate') }).rect(23, 39, 9, 1, tone('dark')); hand(34, 38)
      break
  }
}
