import { hash, INK, type Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/** Le train attaqué (GDD §9.10), de profil, tourné vers la droite : deux wagons, le tender et la locomotive. */
export const TRAIN = { width: 364, height: 78 } as const
/** Portes des deux wagons, d'où sort le butin : milieu, en pixels du dessin. */
export const DOORS = [[47, 44], [145, 44]] as const
/** Dessus des toits, où se tiennent les bandits. */
export const ROOF_Y = 15

const GROUND = TRAIN.height - 1

function wheel(s: Sheet, x: number, r: number, hub: Material = 'gold') {
  const y = GROUND - r
  s.disc(x, y, r, r, 'dark', { shade: 1 }).disc(x, y, r - 1.6, r - 1.6, 'red', { shade: 1, ink: false })
  for (let a = 0; a < 8; a++) for (let i = 2; i < r - 2; i++) s.px(Math.round(x + Math.cos((a * Math.PI) / 4) * i), Math.round(y + Math.sin((a * Math.PI) / 4) * i), a % 2 ? tone('dark', 2) : tone('dark', 1))
  s.disc(x, y, Math.max(1.4, r * 0.24), Math.max(1.4, r * 0.24), hub, { shade: 1 })
}

/** Châssis et bogies, sous une caisse qui va de `x` à `x + w`. */
function bogies(s: Sheet, x: number, w: number) {
  s.spans([[62, x, x + w], [65, x, x + w]], 'slate', { shade: 1 })
  for (const c of [x + 15, x + w - 15]) {
    for (const dx of [-8, 8]) wheel(s, c + dx, 6.4, 'steel')
    s.spans([[66, c - 11, c + 11], [70, c - 7, c + 7]], 'slate', { shade: 1 })
    for (const dx of [-8, 0, 8]) s.px(c + dx, 68, tone('steel', 0))
  }
}

/** Wagon de marchandises, porte grande ouverte sur les sacs. */
function boxcar(s: Sheet, x: number, body: Material, trim: Material, plank: number) {
  const w = 90
  bogies(s, x, w)
  s.spans([[21, x + 1, x + w - 1], [61, x + 1, x + w - 1]], body, { shade: 3 })
  // Planches, un peu irrégulières
  for (let i = x + 1 + plank; i < x + w - 2; i += plank) for (let y = 22; y < 61; y++) s.px(i, y, tone(body, 2)).px(i + 1, y, hash(i, y, 2) > 0.3 ? tone(body, 0) : tone(body, 1))
  for (let n = 0; n < 60; n++) s.px(x + 3 + Math.floor(hash(n, x) * (w - 8)), 23 + Math.floor(hash(n, x, 3) * 36), tone(body, 2))
  for (const y of [22, 58]) s.rect(x + 2, y, w - 3, 2, tone(trim, 1)).rect(x + 2, y, w - 3, 1, tone(trim, 0)).rect(x + 2, y + 2, w - 3, 1, INK)
  for (let i = x + 4; i < x + w - 3; i += 7) s.px(i, 23, tone('steel', 0)).px(i, 59, tone('steel', 0))
  // Ouverture sombre, lingots et sacs
  s.rect(x + 27, 25, 37, 34, INK).rect(x + 28, 26, 35, 32, '#1c0f10')
  for (let j = 26; j < 58; j += 2) for (let i = x + 28 + (j % 4 ? 1 : 0); i < x + 63; i += 4) s.px(i, j, '#33201c')
  for (const [bx, by] of [[29, 45], [42, 46], [51, 44], [36, 41], [46, 40]] as const) s.paste(x + bx, by, bag())
  // Porte coulissante, poussée sur le côté, et son rail
  s.spans([[25, x + 65, x + 84], [58, x + 65, x + 84]], trim, { shade: 2 })
  for (let i = 0; i < 17; i++) s.px(x + 66 + i, 27 + Math.round(i * 1.75), tone(trim, 2)).px(x + 66 + i, 28 + Math.round(i * 1.75), tone(trim, 0)).px(x + 83 - i, 27 + Math.round(i * 1.75), tone(trim, 2))
  s.rect(x + 24, 23, 62, 2, tone('steel', 1)).rect(x + 24, 23, 62, 1, tone('steel', 0)).rect(x + 24, 25, 62, 1, INK)
  // Impacts de balles
  for (const [i, j] of [[8, 34], [15, 48], [19, 30], [11, 41]] as const) s.stamp(x + i, j, ['.k.', 'kKk', '.k.'], { k: tone(body, 2), K: INK })
  // Toit bombé, passerelle
  s.spans([[15, x + 6, x + w - 6], [17, x + 2, x + w - 2], [20, x - 1, x + w + 1]], 'slate', { shade: 2 }).rect(x + 8, 14, w - 16, 1, tone('wood', 1)).rect(x + 8, 15, w - 16, 1, tone('wood', 2))
  // Attelage
  s.rect(x + w + 1, 60, 8, 3, tone('dark', 1)).rect(x + w + 1, 63, 8, 1, INK).rect(x + w + 1, 59, 8, 1, INK)
}

function tender(s: Sheet, x: number) {
  bogies(s, x, 46)
  // Charbon, puis la caisse
  s.shape((i, j) => i > x + 2 && i < x + 44 && j <= 36 && j > 31 - Math.sin(((i - x) / 46) * Math.PI) * 7 - hash(i >> 2, 1) * 3, 'black', { shade: 2 })
  for (let n = 0; n < 30; n++) s.px(x + 5 + Math.floor(hash(n, 7) * 36), 27 + Math.floor(hash(n, 8) * 8), tone('black', 0))
  s.spans([[34, x, x + 46], [61, x, x + 46]], 'green', { shade: 3 })
  s.rect(x + 4, 39, 38, 18, tone('gold', 1)).rect(x + 5, 40, 36, 16, tone('green', 1)).rect(x + 5, 40, 36, 1, tone('green', 2))
  // « D & D »
  s.stamp(x + 16, 45, ['ll...ll...ll.', 'l.l.l.....l.l', 'l.l..l.l..l.l', 'l.l.l.l...l.l', 'll...l.l..ll.'], keys('gold'))
  for (let i = x + 3; i < x + 45; i += 6) s.px(i, 36, tone('gold', 0)).px(i, 59, tone('gold', 0))
  s.rect(x + 47, 60, 8, 3, tone('dark', 1)).rect(x + 47, 63, 8, 1, INK).rect(x + 47, 59, 8, 1, INK)
}

function locomotive(s: Sheet, x: number) {
  // Châssis, chasse-buffles
  s.spans([[56, x + 2, x + 92], [60, x + 2, x + 92]], 'red', { shade: 1 })
  s.spans([[60, x + 88, x + 95], [GROUND, x + 86, x + 108]], 'red', { shade: 2 })
  for (let k = 0; k < 6; k++) for (let i = 0; i < 16; i++) s.px(Math.round(x + 88 + k * 1.2 + (i / 16) * k * 2.6), 61 + i, tone('red', k % 2 ? 0 : 2))
  // Chaudière
  s.spans([[31, x + 34, x + 88], [33, x + 33, x + 90], [51, x + 33, x + 90], [55, x + 34, x + 88]], 'slate', { shade: 1 })
  s.rect(x + 34, 33, 55, 2, tone('steel', 1)).rect(x + 34, 35, 55, 2, tone('slate', 0)).rect(x + 34, 48, 55, 6, tone('slate', 2))
  for (const b of [44, 57, 70, 83]) s.rect(x + b, 31, 3, 25, tone('gold', 1)).rect(x + b, 31, 1, 25, tone('gold', 0)).rect(x + b + 2, 44, 1, 12, tone('gold', 2))
  s.limb([[x + 36, 42], [x + 88, 42]], 0.8, 'gold', { shade: 0 })
  // Porte avant
  s.spans([[32, x + 88, x + 92], [54, x + 88, x + 92]], 'dark', { shade: 1 })
  // Dômes, cloche, cheminée en entonnoir, phare
  s.spans([[23, x + 51, x + 55], [25, x + 49, x + 57], [30, x + 48, x + 58]], 'gold', { shade: 2 })
  s.limb([[x + 64, 30], [x + 64, 23], [x + 69, 23], [x + 69, 30]], 0.6, 'dark', { shade: 0 }).spans([[24, x + 65, x + 68], [28, x + 64, x + 69]], 'gold', { shade: 1 })
  s.spans([[17, x + 77, x + 83], [30, x + 77, x + 83]], 'slate', { shade: 2 }).spans([[3, x + 72, x + 88], [6, x + 72, x + 88], [16, x + 77, x + 83]], 'slate', { shade: 3 }).spans([[2, x + 71, x + 89], [4, x + 71, x + 89]], 'gold', { shade: 1 })
  s.spans([[22, x + 88, x + 97], [31, x + 88, x + 97]], 'red', { shade: 1 }).disc(x + 97, 26.5, 2.2, 4, 'gold', { shade: 0 }).rect(x + 97, 24, 1, 5, '#fffbe0')
  // Cabine
  s.spans([[20, x + 3, x + 32], [58, x + 3, x + 32]], 'red', { shade: 3 }).spans([[15, x - 1, x + 37], [18, x - 2, x + 38]], 'dark', { shade: 1 })
  s.rect(x + 8, 24, 19, 16, INK).rect(x + 9, 25, 17, 14, '#ffd98a').rect(x + 9, 25, 17, 3, '#fff0b8').rect(x + 17, 25, 1, 14, INK)
  s.rect(x + 6, 44, 24, 11, tone('gold', 1)).rect(x + 7, 45, 22, 9, tone('red', 1)).stamp(x + 14, 47, ['.ll.ll.', '..l..l.', '..l.l..', '..l.l..', '.lll.l.'], keys('gold'))
  // Mécanicien, mains en l'air
  s.stamp(x + 10, 26, ['.kkkk..', 'kbbbbk.', '.kssk..', '.kssk..', 'kbbbbk.', 'kbbbbk.', 'kbbbbk.'], { k: INK, b: tone('denim', 1), s: tone('skin', 0) }).stamp(x + 8, 27, ['s.......', 's......s', 'bb....bb', '.bb..bb.'], { s: tone('skin', 0), b: tone('denim', 1) })
  // Roues motrices et bielle, petites roues à l'avant
  for (const c of [15, 42]) wheel(s, x + c, 12.4)
  for (const c of [66, 81]) wheel(s, x + c, 7)
  s.limb([[x + 15, 69], [x + 42, 69], [x + 70, 60]], 1.4, 'steel', { shade: 1 }).spans([[56, x + 64, x + 80], [63, x + 64, x + 80]], 'gold', { shade: 2 })
}

/** Un sac de butin (13 × 14). */
export function bag(): Canvas {
  return new Sheet(13, 14).stamp(0, 0, [
    '....kkkkk....',
    '...kldldmk...',
    '....kmmmk....',
    '....krrrk....',
    '...kllmmmk...',
    '..kllmmkmdk..',
    '.kllmmkkkmdk.',
    '.klmmkmkmmdk.',
    'kllmmmkkkmmdk',
    'klmmmmmkmkmdk',
    'klmmmmkkkmmdk',
    'kmmmmmmkmmddk',
    '.kdmmmmmdddk.',
    '..kkkkkkkkk..',
  ], keys('tan', { r: tone('red', 1) }))
}

export const HEIST_ART: Record<string, () => Canvas> = {
  'event.trainHeist': () => {
    const s = new Sheet(TRAIN.width, TRAIN.height)
    boxcar(s, 2, 'rust', 'bronze', 6)
    boxcar(s, 100, 'navy', 'slate', 9)
    tender(s, 198)
    locomotive(s, 236 + 16)
    return s
  },
  'fx.loot': bag,
}
