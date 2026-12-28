import { INK, type Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/** Portraits des alliés (GDD §6.6), en buste (30 × 32) : un visage commun, des accessoires propres à chacun. */
export interface AllyArt {
  clothes: Material
  hair: Material
  skin?: Material
  style?: 'long' | 'bun' | 'singed' | 'bald'
  hat?: { kind: 'cowboy' | 'top' | 'bowler' | 'cap' | 'topper'; felt: Material; band: Material }
  beard?: 'full' | 'long' | 'moustache' | 'handlebar'
  glasses?: boolean
  monocle?: boolean
  star?: boolean
  apron?: Material
  bandana?: Material
  shirt?: Material
  woman?: boolean
}

const cowboy = (felt: Material, band: Material) => ({ kind: 'cowboy', felt, band }) as const
const top = (felt: Material, band: Material) => ({ kind: 'top', felt, band }) as const

export const ALLY_ART: Record<string, AllyArt> = {
  papyPepite: { clothes: 'suede', shirt: 'red', hair: 'silver', hat: cowboy('worn', 'gold'), beard: 'long' },
  rosieLasso: { clothes: 'blue', shirt: 'white', hair: 'ginger', style: 'long', hat: cowboy('straw', 'red'), woman: true },
  luckyLou: { clothes: 'purple', shirt: 'white', hair: 'black', hat: { kind: 'bowler', felt: 'dark', band: 'red' }, beard: 'moustache' },
  mortimerLapelle: { clothes: 'black', shirt: 'white', skin: 'pale', hair: 'black', hat: top('black', 'grey') },
  dynamiteDan: { clothes: 'red', shirt: 'dark', skin: 'sooty', hair: 'dark', style: 'singed' },
  mabelBricABrac: { clothes: 'green', hair: 'grey', style: 'bun', glasses: true, apron: 'white', woman: true },
  hankSansFrein: { clothes: 'orange', shirt: 'dark', hair: 'brown', hat: { kind: 'cap', felt: 'grey', band: 'black' }, beard: 'full' },
  ebenezerGrosSous: { clothes: 'green', shirt: 'white', hair: 'silver', hat: top('black', 'gold'), beard: 'moustache', monocle: true },
  gedeonBourde: { clothes: 'tan', shirt: 'brown', hair: 'blond', hat: cowboy('brown', 'dark'), star: true },
  baronVapeur: { clothes: 'slate', shirt: 'white', hair: 'ginger', hat: top('red', 'gold'), beard: 'handlebar' },
  dollyPointBarre: { clothes: 'blue', shirt: 'white', hair: 'hair', hat: { kind: 'cap', felt: 'green', band: 'dark' }, glasses: true, woman: true, style: 'long' },
  eusebeBoum: { clothes: 'white', shirt: 'green', skin: 'sooty', hair: 'silver', style: 'singed', glasses: true },
  gretaGravier: { clothes: 'orange', shirt: 'cream', hair: 'blond', style: 'long', hat: cowboy('straw', 'orange'), bandana: undefined, woman: true },
  gunsmith: { clothes: 'slate', hair: 'grey', style: 'bald', glasses: true, beard: 'moustache', apron: 'leather' },
  sharpshooter: { clothes: 'dark', shirt: 'cream', hair: 'black', style: 'long', hat: cowboy('purple', 'gold'), woman: true },
  mayor: { clothes: 'navy', shirt: 'white', hair: 'silver', hat: top('navy', 'white'), beard: 'moustache', star: true },
  bountyHunter: { clothes: 'slate', hair: 'black', hat: cowboy('black', 'orange'), bandana: 'orange' },
}

/** Portraits des alliés mythiques (GDD §6.8), dans la tenue qu'ils portent dans la rue. */
const MYTHIC: Record<string, Partial<AllyArt>> = {
  papyPepite: { clothes: 'brown', hat: cowboy('brown', 'gold') },
  rosieLasso: { clothes: 'cream', shirt: 'red', hat: cowboy('white', 'red') },
  luckyLou: { clothes: 'purple', hat: { kind: 'bowler', felt: 'purple', band: 'gold' } },
  mortimerLapelle: { clothes: 'black', shirt: 'purple', hat: top('black', 'purple') },
  dynamiteDan: { clothes: 'red', shirt: 'black' },
  mabelBricABrac: { clothes: 'purple', style: undefined, hat: cowboy('purple', 'gold') },
  hankSansFrein: { clothes: 'dark', shirt: 'orange', hat: cowboy('black', 'orange') },
  ebenezerGrosSous: { clothes: 'cream', shirt: 'green', hat: top('cream', 'green') },
  gedeonBourde: { clothes: 'tan', shirt: 'navy', hat: cowboy('white', 'gold') },
  baronVapeur: { clothes: 'red', shirt: 'black', hat: top('black', 'red') },
  dollyPointBarre: { clothes: 'navy', shirt: 'cream', hat: cowboy('navy', 'gold') },
  eusebeBoum: { clothes: 'black', shirt: 'green', style: undefined, hat: top('black', 'green') },
  gretaGravier: { clothes: 'dark', shirt: 'orange', hat: cowboy('black', 'gold') },
  gunsmith: { clothes: 'red', apron: 'black', style: undefined, hat: { kind: 'bowler', felt: 'black', band: 'gold' } },
  sharpshooter: { clothes: 'white', shirt: 'purple', hat: cowboy('white', 'purple') },
  mayor: { clothes: 'white', shirt: 'navy', hat: top('white', 'navy') },
  bountyHunter: { clothes: 'red', bandana: 'black', hat: cowboy('black', 'red') },
}

/** `messy` : la mèche vient de lui sauter au nez. */
export function allyCanvas(id: string, tied: boolean, mythic = false, messy = false): Canvas {
  const o: AllyArt = mythic ? { ...ALLY_ART[id], ...MYTHIC[id] } : messy ? { ...ALLY_ART[id], hat: undefined, style: 'singed', skin: 'sooty' } : ALLY_ART[id]
  const skin = o.skin ?? 'skin'
  const s = new Sheet(30, 32)
  if (o.style === 'long') s.spans([[8, 8, 21], [16, 7, 22], [25, 6, 23]], o.hair)
  // Épaules et col
  s.spans([[22, 11, 18], [24, 6, 23], [27, 3, 26], [31, 2, 27]], o.clothes, { shade: 3 })
  if (o.shirt) s.spans([[22, 12, 17], [31, 14, 15]], o.shirt, { shade: 1 })
  // Revers liserés d'or
  if (mythic) for (let y = 23; y < 32; y++) s.px(11 - Math.floor((y - 22) / 5), y, tone('gold', y % 3 ? 1 : 0)).px(18 + Math.floor((y - 22) / 5), y, tone('gold', y % 3 ? 2 : 1))
  if (o.apron) s.spans([[25, 9, 20], [31, 8, 21]], o.apron).limb([[10, 24], [9, 23]], 0.6, o.apron, { shade: 0 }).limb([[19, 24], [20, 23]], 0.6, o.apron, { shade: 0 })
  if (o.shirt === 'white' && !o.woman) s.stamp(12, 23, ['kr.rk.', 'krrrk.', '.k.k..'], { k: INK, r: tone(id === 'mortimerLapelle' ? 'purple' : 'red') })
  if (o.star) s.stamp(20, 25, ['..l..', 'lllmm', '.lmm.', '.m.m.'], keys('gold'))
  s.spans([[19, 12, 17], [22, 12, 17]], skin, { shade: 3 })
  // Visage
  for (const x of [8, 21]) s.rect(x, 13, 1, 3, tone(skin, x === 8 ? 1 : 2)).px(x === 8 ? 7 : 22, 14, INK)
  s.spans([[7, 10, 19], [16, 9, 20], [19, 11, 18], [20, 12, 17]], skin)
  if (o.style !== 'bald') s.spans([[6, 10, 19], [9, 9, 20]], o.hair).stamp(9, 10, ['m..........d', 'm..........d'], keys(o.hair))
  else for (const x of [9, 20]) s.rect(x, 10, 1, 4, tone(o.hair))
  s.stamp(11, 11, ['hh....hh', '........', 'wk....kw', '.k....k.'], { h: tone(o.hair, 2), k: INK, w: '#fff8ea' })
  s.stamp(14, 13, ['l.', 'l.', 'ld', 'dd'], keys(skin)).stamp(13, 18, ['mmmm'], { m: o.woman ? tone('red') : tone(skin, 2) })
  if (o.woman) s.px(10, 16, tone('pink')).px(19, 16, tone('pink')).px(10, 12, INK).px(19, 12, INK)
  if (o.beard === 'full' || o.beard === 'long') {
    s.spans([[16, 9, 20], [19, 10, 19], [o.beard === 'long' ? 26 : 22, 13, 16]], o.hair).stamp(12, 18, ['krrrrk'], { k: INK, r: tone('red', 2) }).stamp(11, 16, ['llmmmmll'], keys(o.hair)).px(14, 15, tone(skin, 2)).px(15, 15, tone(skin, 2))
  }
  if (o.beard === 'moustache') s.stamp(10, 16, ['..llmmmm..', '.lmmkkmmd.', '.k......k.'], keys(o.hair))
  if (o.beard === 'handlebar') s.stamp(6, 14, ['.k..............k.', 'klk............kmk', 'klmkk.llmmmm.kkmdk', '.klmmmmmkkmmmmmdk.', '..kkkkk....kkkkk..'], keys(o.hair))
  if (o.glasses) s.stamp(9, 12, ['.kkkk..kkkk.', 'kwggkkkkwggk', '.kggk..kggk.', '..kk....kk..'], { k: '#5f6672', w: '#ffffff', g: '#a8d4e0' }).px(12, 13, INK).px(18, 13, INK)
  if (o.monocle) s.stamp(16, 12, ['.yyy.', 'yw.gy', 'y.kgy', '.yyy.', '...y.', '...y.'], { y: tone('gold', 0), w: '#ffffff', g: '#a8d4e0', k: INK })
  if (o.bandana) s.spans([[16, 9, 20], [18, 10, 19], [23, 14, 15]], o.bandana).stamp(11, 17, ['l......d', '.ll..dd.', '...ld...'], keys(o.bandana))
  if (o.style === 'bun') s.disc(14.5, 2.5, 3, 2.5, o.hair).stamp(11, 6, ['l.l.d.d', '.l...d.'], keys(o.hair))
  if (o.style === 'singed') for (const [x, y] of [[10, 3], [13, 1], [16, 2], [19, 1], [21, 5]]) s.limb([[x, y], [14 + (x - 14) * 0.6, 7]], 0.6, o.hair, { shade: 0 })
  if (o.hat) {
    const { kind, felt, band } = o.hat
    const crown: readonly [number, number, number] = kind === 'top' ? [0, 9, 20] : kind === 'cowboy' ? [1, 10, 19] : [2, 11, 18]
    s.spans([crown, [crown[0] + 2, 9, 20], [7, 9, 20]], felt, { shade: 3 })
    if (kind === 'cowboy') s.rect(14, 1, 2, 2, tone(felt, 2))
    s.shape((x, y) => y >= 5 && y <= 6 && x >= 9 && x <= 20, band, { shade: 3 })
    if (kind === 'cap') s.shape((x, y) => y >= 7 && y <= 8 && x >= 8 && x <= 24, band)
    else {
      const [l, r] = kind === 'cowboy' ? [1, 28] : [5, 24]
      s.shape((x, y) => (kind === 'cowboy' && y === 6 && (x <= l + 2 || x >= r - 2) && x >= l && x <= r) || (y === 7 && x >= l + 1 && x <= r - 1) || (y === 8 && x >= l + 3 && x <= r - 3), felt, { shade: 3 })
    }
  }
  if (tied) {
    // Bâillon et cordes
    s.spans([[17, 9, 20], [19, 10, 19]], 'white', { shade: 1 })
    for (const y of [26, 29]) s.shape((x, j) => j >= y && j <= y + 1 && x >= 2 && x <= 27, 'rope', { shade: 1 }).stamp(4, y, ['d..d..d..d..d..d..d..d'], keys('rope'))
  }
  return s
}
