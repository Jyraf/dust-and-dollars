import { BANDIT_FIRST_NAMES, BANDIT_NICKNAMES } from '../../content/bandits'
import { Canvas, hash, INK } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/** Bandits (GDD §3.2 ; chefs de gang et ravisseurs dans boss.ts), vus de face (46 × 66), l'arme dirigée vers Billy. */
interface BanditArt {
  hat: { felt: Material; band: Material; brim: number; kind?: 'cap' | 'bowler' | 'flat' | 'tall' | 'none'; feather?: boolean }
  shirt: Material
  /** Manteau long, gilet, salopette ou costume. */
  top: { kind: 'coat' | 'vest' | 'overalls' | 'suit'; cloth: Material }
  sleeve: Material
  cuff?: Material
  pants: Material
  boots: Material
  metal: Material
  gun: Material
  face: { mask?: Material; domino?: boolean; moustache?: Material; soot?: boolean; skin?: Material; hair?: Material; beard?: 'full' | 'long' | 'stubble'; patch?: boolean; glasses?: boolean; scar?: boolean; gap?: boolean; long?: boolean }
  bandolier?: boolean
  cow?: boolean
  tie?: boolean
  /** Tenue de bagnard, sous le gilet. */
  striped?: boolean
  prop?: 'chicken' | 'lasso' | 'wrench' | 'bag'
}

const BANDIT_ART: Record<string, BanditArt> = {
  chickenThief: {
    hat: { felt: 'straw', band: 'worn', brim: 10 }, shirt: 'cream', top: { kind: 'vest', cloth: 'worn' }, sleeve: 'cream',
    pants: 'rags', boots: 'brown', metal: 'rust', gun: 'rust', face: { mask: 'orange' }, prop: 'chicken',
  },
  stagecoachRobber: {
    hat: { felt: 'black', band: 'red', brim: 11 }, shirt: 'red', top: { kind: 'coat', cloth: 'duster' }, sleeve: 'duster', cuff: 'dark',
    pants: 'slate', boots: 'dark', metal: 'steel', gun: 'steel', face: { mask: 'red' }, bandolier: true,
  },
  cattleRustler: {
    hat: { felt: 'felt', band: 'dark', brim: 13 }, shirt: 'suede', top: { kind: 'vest', cloth: 'white' }, sleeve: 'suede', cuff: 'leather',
    pants: 'denim', boots: 'leather', metal: 'steel', gun: 'steel', face: { mask: 'blue' }, cow: true, prop: 'lasso',
  },
  trainRobber: {
    hat: { felt: 'navy', band: 'dark', brim: 9, kind: 'cap' }, shirt: 'red', top: { kind: 'overalls', cloth: 'denim' }, sleeve: 'red', cuff: 'dark',
    pants: 'denim', boots: 'dark', metal: 'gold', gun: 'steel', face: { moustache: 'black', soot: true }, prop: 'wrench',
  },
  bankRobber: {
    hat: { felt: 'black', band: 'grey', brim: 8, kind: 'bowler' }, shirt: 'white', top: { kind: 'suit', cloth: 'black' }, sleeve: 'black', cuff: 'white',
    pants: 'black', boots: 'dark', metal: 'gold', gun: 'steel', face: { domino: true }, tie: true, prop: 'bag',
  },
}

export const BANDIT_SPRITE_IDS = Object.keys(BANDIT_ART)

/** Garde-robe de chaque type : de quoi varier sans perdre ce qui le fait reconnaître. */
const WARDROBE: Record<string, { felt: Material[]; band: Material[]; shirt: Material[]; cloth: Material[]; pants: Material[]; mask: Material[]; kinds: (BanditArt['hat']['kind'])[] }> = {
  chickenThief: { felt: ['straw', 'worn', 'rags', 'felt'], band: ['worn', 'red', 'dark'], shirt: ['cream', 'denim', 'red', 'olive'], cloth: ['worn', 'dark', 'rags', 'suede'], pants: ['rags', 'denim', 'brown'], mask: ['orange', 'red', 'green', 'cream'], kinds: [undefined, undefined, 'flat', 'tall'] },
  stagecoachRobber: { felt: ['black', 'dark', 'felt', 'slate'], band: ['red', 'steel', 'leather'], shirt: ['red', 'cream', 'navy', 'purple'], cloth: ['duster', 'dark', 'slate', 'worn', 'olive'], pants: ['slate', 'denim', 'black'], mask: ['red', 'black', 'blue', 'purple'], kinds: [undefined, undefined, 'flat', 'tall'] },
  cattleRustler: { felt: ['felt', 'cream', 'dark', 'worn'], band: ['dark', 'red', 'snake'], shirt: ['suede', 'red', 'denim', 'olive'], cloth: ['white', 'white', 'suede'], pants: ['denim', 'leather', 'brown'], mask: ['blue', 'red', 'orange', 'white'], kinds: [undefined, undefined, 'tall'] },
  trainRobber: { felt: ['navy', 'dark', 'slate', 'rags'], band: ['dark', 'black'], shirt: ['red', 'cream', 'orange', 'olive'], cloth: ['denim', 'navy', 'rags', 'brown'], pants: ['denim'], mask: ['red', 'cream', 'blue'], kinds: ['cap', 'cap', 'cap', 'bowler'] },
  bankRobber: { felt: ['black', 'grey', 'dark', 'navy'], band: ['grey', 'red', 'gold'], shirt: ['white', 'cream', 'blue'], cloth: ['black', 'navy', 'grey', 'purple', 'dark'], pants: ['black'], mask: ['black'], kinds: ['bowler', 'bowler', 'flat', 'tall'] },
}
const WOMEN: readonly string[] = ['Ma', 'Dolores', 'Bonnie', 'Cassidy']

/** Carrure : colonnes et lignes ajoutées (ou retirées, pour les petits). */
interface Build { wide: number; tall: number }

/** L'allure d'un bandit vient de son nom : le même nom a toujours la même tête, et son surnom se voit. */
function variant(id: string, first: number, nick: number): { art: BanditArt; build: Build } {
  const base = BANDIT_ART[id], w = WARDROBE[id], nickname: string = BANDIT_NICKNAMES[nick] ?? ''
  const roll = (n: number) => hash(first + 1, nick + 1, n), pick = <T,>(list: readonly T[], n: number): T => list[Math.floor(roll(n) * list.length)]
  const woman = WOMEN.includes(BANDIT_FIRST_NAMES[first] ?? ''), cloth = pick(w.cloth, 1), suit = base.top.kind === 'suit' || base.top.kind === 'coat'
  let shirt = pick(w.shirt, 2)
  if (shirt === cloth) shirt = w.shirt[(w.shirt.indexOf(shirt) + 1) % w.shirt.length]
  const hair = pick<Material>(['hair', 'hair', 'black', 'ginger', 'blond', 'silver'], 3)
  // Visage couvert d'un foulard, ou découvert : barbe, moustache, mal rasé
  const bare = roll(4), masked = !!base.face.mask && bare < 0.5
  const face: BanditArt['face'] = {
    soot: base.face.soot, domino: base.face.domino, hair, long: woman || roll(5) > 0.8,
    skin: base.face.soot ? 'sooty' : pick<Material>(['skin', 'skin', 'skin', 'tawny', 'tawny', 'ebony'], 6), scar: roll(7) > 0.8,
    ...(masked ? { mask: pick(w.mask, 8) } : woman ? {} : bare < 0.64 ? { beard: 'full' } : bare < 0.74 ? { beard: 'long' } : bare < 0.88 ? { moustache: hair } : { beard: 'stubble' }),
  }
  const hat: BanditArt['hat'] = { felt: pick(w.felt, 9), band: pick(w.band, 10), kind: pick(w.kinds, 11), brim: base.hat.brim + Math.floor(roll(12) * 3) - 1, feather: roll(13) > 0.88 }
  const build: Build = { wide: roll(14) > 0.72 ? 4 : roll(14) > 0.6 ? 2 : 0, tall: Math.floor(roll(15) * 5) * 2 - 4 }
  const art: BanditArt = {
    ...base, hat, face, shirt, top: { kind: base.top.kind, cloth }, sleeve: suit ? cloth : shirt, pants: base.top.kind === 'overalls' || base.top.kind === 'suit' ? cloth : pick(w.pants, 16),
    boots: pick<Material>(['dark', 'brown', 'leather', 'black'], 17), bandolier: base.bandolier ?? (base.top.kind === 'vest' && !base.cow && roll(18) > 0.7),
  }
  const uncover = (extra: BanditArt['face']) => { art.face = { ...face, mask: undefined, beard: undefined, moustache: undefined, ...extra } }
  if (nickname === 'Sans-Chapeau') hat.kind = 'none'
  if (nickname === 'Mauvais-Œil') face.patch = true
  if (nickname === 'le Bigleux') face.glasses = true
  if (nickname === 'Plume-de-Poulet') hat.feather = true
  if (nickname === 'la Moustache') uncover({ moustache: hair })
  if (nickname === 'le Mal-Rasé') uncover({ beard: 'stubble' })
  if (nickname === 'Trois-Dents') uncover({ gap: true })
  if (nickname === 'Dalton-Pas-Dalton') { art.shirt = 'stripes'; art.striped = true; if (!suit) art.sleeve = 'stripes' }
  if (nickname === 'le Morveux') Object.assign(build, { tall: -8, wide: 0 })
  if (nickname === 'Pied-Plat') Object.assign(build, { tall: -4, wide: 6 })
  if (nickname === 'la Sardine') Object.assign(build, { tall: 6, wide: 0 })
  if (hat.kind === 'none' && base.hat.kind === 'cap') hat.brim = 9
  return { art, build }
}

/** Élargit le ventre et rallonge (ou raccourcit) les jambes, en répétant des colonnes et des lignes. */
function reshape(from: Canvas, { wide, tall }: Build): Canvas {
  const cols = Array.from({ length: from.width }, (_, x) => x).flatMap((x) => (x === 18 || x === 23 ? new Array<number>(1 + wide / 2).fill(x) : [x]))
  const rows = Array.from({ length: from.height }, (_, y) => y).flatMap((y) => (tall > 0 && y >= 42 && y < 42 + tall ? [y, y] : tall < 0 && y >= 41 && y < 41 - tall ? [] : [y]))
  const to = new Canvas(cols.length, rows.length)
  rows.forEach((y, j) => cols.forEach((x, i) => to.px(i, j, from.get(x, y))))
  return to
}

/** Un bandit précis, d'après son type et son nom (indices du prénom et du surnom) ; `bare` : son chapeau s'est envolé. */
export function banditFor(id: string, first: number, nick: number, bare = false): Canvas {
  const { art, build } = variant(id, first, nick)
  if (bare) art.hat = { ...art.hat, kind: 'none', feather: false }
  return reshape(draw(art), build)
}

export const banditCanvas = (id: string): Canvas => draw(BANDIT_ART[id])

function draw(o: BanditArt): Canvas {
  const flesh = o.face.skin ?? 'skin', hair = o.face.hair ?? 'hair'
  const { cloth, kind } = o.top
  const AXIS = 41
  const s = new Sheet(46, 66)
  if (kind === 'coat') s.spans([[18, 14, 27], [54, 10, 31]], cloth).spans([[28, 16, 25], [54, 13, 28]], 'black', { ink: false })

  // Jambes et bottes
  s.both(AXIS, [[36, 15, 20], [44, 15, 19], [55, 13, 17]], o.pants)
  s.spans([[32, 16, 25], [36, 15, 26], [38, 15, 26]], o.pants, { shade: 1 }).rect(20, 38, 2, 2, INK)
  s.both(AXIS, [[50, 12, 18], [53, 13, 17], [59, 13, 16], [60, 12, 16], [62, 10, 16]], o.boots)
  for (const x of [12, 23]) s.stamp(x, 50, ['lll.ll.'], keys(o.boots))
  s.stamp(9, 63, ['kkkkkkkk........kkkkkkkk'], { k: INK }).px(17, 60, tone(o.metal, 0)).px(24, 60, tone(o.metal, 0))

  // Chemise, ceinture
  s.spans([[16, 16, 25], [19, 13, 28], [30, 16, 25], [32, 16, 25]], o.shirt, { shade: 3 })
  for (let y = 20; y < 31; y += 2) s.px(21, y, tone(o.shirt, 2))
  if (o.tie) s.stamp(20, 18, ['kk', 'rr', 'rr', 'rd', 'rr', 'rd', 'rr', 'rd', 'dd'], { k: INK, r: tone('red'), d: tone('red', 2) })
  if (kind !== 'overalls') {
    s.spans([[32, 15, 26], [34, 15, 26]], 'dark', { shade: 1 }).stamp(18, 31, ['kkkkkk', 'kmmmmk', 'mkkkkm', 'kmmmmk', 'kkkkkk'], keys(o.metal))
    s.spans([[35, 12, 15], [44, 12, 14]], 'dark', { shade: 1 })
  }
  if (kind === 'coat') {
    s.both(AXIS, [[17, 15, 18], [19, 12, 18], [31, 14, 17], [42, 12, 16], [55, 8, 13], [56, 9, 12]], cloth)
    s.stamp(15, 18, ['ll..', '.ll.', '..ll', '..ll', '..l.', '.l..', '.l..'], keys(cloth)).stamp(23, 18, ['..dd', '.dd.', 'dd..', 'dd..', '.d..', '..d.', '..d.'], keys(cloth))
    for (let y = 34; y < 54; y++) s.px(14 - Math.round((y - 34) * 0.18), y, tone(cloth, 2)).px(27 + Math.round((y - 34) * 0.18), y, tone(cloth, 0))
  } else if (kind === 'overalls') {
    s.spans([[23, 16, 25], [34, 15, 26]], cloth, { shade: 2 }).rect(16, 17, 2, 7, tone(cloth, 0)).rect(24, 17, 2, 7, tone(cloth, 2))
    s.px(17, 24, tone(o.metal, 0)).px(24, 24, tone(o.metal, 0)).stamp(18, 26, ['dddddd', 'd....d', 'd....d', 'dddddd'], keys(cloth)).stamp(14, 40, ['k..', '.k.'], { k: INK })
  } else {
    const suit = kind === 'suit'
    s.both(AXIS, suit ? [[17, 15, 18], [19, 13, 18], [27, 15, 19], [38, 13, 19]] : [[17, 15, 18], [19, 14, 18], [30, 15, 19], [33, 17, 18]], cloth, o.cow ? { tint: (x, y) => ([[15, 20], [17, 27], [24, 23], [26, 29]].some(([cx, cy]) => Math.hypot(x - cx, (y - cy) * 0.8) < 1.8) ? 'dark' : cloth) } : undefined)
    if (suit) s.stamp(16, 18, ['ll.', '.ll', '..l', '..l'], keys('grey')).stamp(23, 18, ['.dd', 'dd.', 'd..', 'd..'], keys('grey')).px(19, 29, tone('gold', 0)).px(19, 32, tone('gold', 0)).stamp(24, 23, ['ww'], { w: tone('white', 0) })
    else for (const y of [22, 25, 28]) s.px(18, y, tone(o.metal, 0)).px(23, y, tone(o.metal, 1))
  }
  if (o.bandolier) {
    for (let i = 0; i < 12; i++) {
      const [x, y] = [15 + i, 18 + Math.round(i * 1.05)]
      s.px(x, y, i % 2 ? tone('gold', 0) : tone('dark', 0)).px(x, y + 1, i % 2 ? tone('gold', 1) : tone('dark', 1)).px(x, y + 2, INK)
    }
  }

  // Bras libre
  s.limb([[32, 38], [31, 40]], 1.6, flesh, { shade: 1 }).px(31, 42, INK)
  if (o.prop === 'bag') s.disc(35, 48, 6, 6.5, 'cream').spans([[40, 33, 36], [42, 32, 37]], 'cream', { shade: 1 }).rect(32, 42, 7, 1, tone('rope', 2)).stamp(33, 45, ['.ggg.', 'gg.g.', '.ggg.', '.g.gg', '.ggg.'], { g: tone('green', 2) })
  if (o.prop === 'lasso') s.shape((x, y) => { const d = Math.hypot((x - 34) / 5.5, (y - 46) / 6.5); return d <= 1 && d >= 0.6 }, 'rope', { shade: 1 }).stamp(31, 39, ['mdmd'], keys('rope'))
  if (o.prop === 'wrench') s.limb([[32, 40], [38, 30]], 1.1, 'steel', { shade: 1 }).stamp(35, 23, ['.kk..kk.', 'kllkkmmk', 'kllkkmmk', 'klllmmmk', '.klmmdk.', '..kmdk..'], keys('steel'))
  s.limb([[28, 21], [33, 29], [32, 35]], 2.1, o.sleeve)
  if (o.prop === 'chicken') {
    s.disc(35, 33, 6, 4.5, 'white').limb([[31, 32], [30, 26]], 1.6, 'white', { shade: 1 }).stamp(37, 26, ['..kk', '.klk', 'klmk', 'kmk.'], keys('white'))
    s.stamp(28, 22, ['.rr.', '.rrr', '....', '....', 'yk..', '.r..'], { r: tone('red', 0), y: tone('gold', 0), k: INK }).stamp(33, 32, ['dd.dd', '.ddd.'], keys('white')).stamp(33, 38, ['y..y', 'y..y'], { y: tone('gold') })
    s.limb([[30, 35], [35, 36]], 1.8, o.sleeve, { shade: 1 })
  }
  if (o.cuff) s.limb([[31, 35], [33, 35]], 1.4, o.cuff, { shade: 1 })

  // Bras armé
  s.limb([[13, 21], [9, 29], [8, 33]], 2.1, o.sleeve)
  s.stamp(1, 37, ['.....kkkk', '....kdmdmk', '...kkmdmk', '..klmkkk', '.klmk', 'klmk', 'kkmk', '.kk'], keys(o.gun))
  s.limb([[8, 36], [7, 37]], 1.7, flesh, { shade: 1 })
  if (o.cuff) s.limb([[7, 33], [9, 33]], 1.4, o.cuff, { shade: 1 })

  // Rayures de bagnard, sur la chemise et les manches
  if (o.striped) for (let y = 18; y < 40; y++) for (let x = 0; x < 46; x++) if (y % 3 === 0 && [0, 1, 2].some((i) => tone('stripes', i as 0) === s.get(x, y))) s.px(x, y, tone('black', 1))

  // Tête
  const skin: Material = o.face.soot ? 'sooty' : flesh
  if (o.face.long) s.both(AXIS, [[8, 15, 18], [16, 14, 17], [21, 14, 16]], hair, { shade: 1 })
  s.spans([[13, 19, 22], [17, 19, 22]], skin).spans([[8, 17, 24], [12, 17, 24], [15, 19, 22]], skin)
  for (const x of [16, 25]) s.rect(x, 9, 1, 3, tone(hair, o.face.hair ? 1 : 2))
  s.stamp(17, 9, ['dddddddd', '.kk..kk.', '.wk..kw.'], keys(skin, { w: '#fff6e0' })).px(20, 11, tone(skin, 0)).px(20, 12, tone(skin, 0)).px(21, 12, tone(skin, 2))
  if (o.face.beard === 'stubble') for (let y = 13; y < 17; y++) for (let x = 17; x < 25; x++) if ((x + y) % 2 && s.get(x, y) !== INK) s.px(x, y, tone(skin, 2))
  if (o.face.beard === 'full' || o.face.beard === 'long') s.spans(o.face.beard === 'long' ? [[13, 17, 24], [17, 17, 24], [23, 19, 22], [25, 20, 21]] : [[13, 17, 24], [16, 17, 24], [18, 19, 22]], hair, { shade: 2 }).stamp(18, 12, ['.mmmm.', 'mkkkkm'], keys(hair))
  else if (!o.face.mask && !o.face.moustache && !o.face.domino) s.rect(19, 14, 4, 1, INK)
  if (o.face.gap) s.stamp(18, 13, ['kkkkkk', 'kwkkwk', '.kwkk.'], { k: INK, w: '#fff6e0' })
  if (o.face.scar) s.stamp(23, 10, ['p.', '.p', '.p', 'p.'], { p: '#f4c2a4' })
  if (o.face.patch) s.stamp(17, 9, ['k.......', '.k.kkkk.', '..kkkkk.', '....kkk.'], { k: '#1c181e' })
  if (o.face.glasses) s.stamp(16, 9, ['kkkkkkkkkk', 'kwbkkkkwbk', 'kbwk..kbwk', '.kk....kk.'], { k: INK, w: '#f4fbff', b: '#9cc4d8' })
  if (o.face.domino) s.stamp(16, 9, ['kkkkkkkkkk', 'kkwkkkkwkk', 'kkkk..kkkk'], { k: '#1c181e', w: '#fff6e0' }).rect(19, 14, 4, 1, tone(skin, 2))
  if (o.face.mask) {
    s.spans([[13, 17, 24], [15, 17, 24], [18, 19, 22], [21, 20, 21]], o.face.mask).stamp(18, 14, ['l....d', '.l..d.', '..ld..', '..l...'], keys(o.face.mask))
  }
  if (o.face.moustache) s.stamp(16, 13, ['..mmmmmm..', '.mmlmmlmm.', 'kmk.kk.kmk', '.k......k.'], keys(o.face.moustache))

  // Chapeau
  const { felt, band, brim } = o.hat
  const [l, r] = [21 - brim, 20 + brim]
  if (o.hat.kind === 'none') return s.spans([[3, 19, 22], [5, 17, 24], [8, 16, 25]], hair, { shade: 2 }).stamp(17, 3, ['.k..k.k.', 'klkkl.lk'], keys(hair)).stamp(17, 8, ['mm.mm.mm'], keys(hair))
  if (o.hat.kind === 'cap') {
    s.spans([[2, 18, 23], [4, 16, 25], [6, 16, 25]], felt, { shade: 3 }).stamp(18, 3, ['..dd..', '.d..d.'], keys(felt))
    s.shape((x, y) => (y === 7 && x >= 16 && x <= 25) || (y === 8 && x >= 13 && x <= 24), band).stamp(19, 5, ['yyyy', '.yy.'], { y: tone('gold', 0) })
    return s
  }
  const round = o.hat.kind === 'bowler'
  const flat = o.hat.kind === 'flat'
  s.spans(round ? [[1, 19, 22], [2, 17, 24], [6, 17, 24]] : flat ? [[3, 17, 24], [6, 17, 24]] : o.hat.kind === 'tall' ? [[0, 18, 23], [2, 16, 25], [6, 17, 24]] : [[1, 18, 23], [3, 17, 24], [6, 17, 24]], felt)
  if (!round && !flat) s.stamp(20, 1, ['dd', 'd.'], keys(felt))
  s.shape((x, y) => (y === 5 || y === 6) && x >= 17 && x <= 24, band)
  s.shape((x, y) => (!round && !flat && brim > 10 && y === 6 && ((x >= l && x <= l + 2) || (x >= r - 2 && x <= r))) || (y === 7 && x >= l + 1 && x <= r - 1) || (y === 8 && x >= l + 4 && x <= r - 4), felt, { shade: 3 })
  if (o.hat.feather) s.stamp(24, 0, ['...kk', '..kwk', '.kwdk', 'kwdk.', 'kdk..'], { k: INK, w: '#fff8ea', d: tone('red', 0) })
  if (felt === 'straw') s.px(19, 3, INK).px(22, 2, INK).px(13, 9, tone('straw')).px(29, 6, tone('straw')).px(26, 9, tone('straw', 2))
  return s
}
