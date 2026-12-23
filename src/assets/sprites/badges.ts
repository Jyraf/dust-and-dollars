/** Petits logos des succès (GDD §8.1), pour ceux que les autres dessins du jeu ne racontent pas. */
import { banditCanvas } from './bandits'
import { Canvas, INK } from './canvas'
import { iconCanvas } from './billy'
import { Sheet, tone } from './sheet'

/** Buste d'un bandit : le haut de son dessin, recadré sur la tête. */
function head(id: string): Canvas {
  const art = banditCanvas(id), out = new Canvas(30, 28)
  let top = 0
  while (top < art.height && !art.cells.slice(top * art.width, (top + 1) * art.width).some(Boolean)) top++
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const c = art.get(x + Math.round((art.width - out.width) / 2), y + top)
    if (c) out.px(x, y, c)
  }
  return out
}

function mirrored(art: Canvas): Canvas {
  const out = new Canvas(art.width, art.height)
  for (let y = 0; y < art.height; y++) for (let x = 0; x < art.width; x++) { const c = art.get(art.width - 1 - x, y); if (c) out.px(x, y, c) }
  return out
}

/** Une pièce frappée d'un dollar. */
const coin = (s: Sheet, x: number, y: number) => s.disc(x, y, 6.4, 6.4, 'gold').stamp(x - 2, y - 4, ['..k..', '.kkkk', 'k.k..', '.kkk.', '..k.k', 'kkkk.', '..k..'], { k: '#7a4a10' })

const house = (s: Sheet, x: number, w: number, top: number, wall: 'red' | 'wood' | 'purple') => {
  s.shape((a, b) => a >= x && a < x + w && b >= top && b < 25, wall)
  s.shape((a, b) => b >= top - 6 && b < top && Math.abs(a - (x + (w - 1) / 2)) <= (b - top + 7) * (w / 12), 'dark')
  return s.rect(x + Math.floor(w / 2) - 1, 20, 3, 5, INK).rect(x + Math.floor(w / 2) - 1, top + 2, 3, 3, '#ffd968')
}

export const BADGE_ART: Record<string, () => Canvas> = {
  'badge.skull': () => {
    const s = new Sheet(26, 26).disc(12.5, 10.5, 10, 9, 'cream')
    s.shape((x, y) => x >= 7 && x <= 18 && y >= 17 && y <= 22, 'cream')
    for (const x of [8.5, 16.5]) for (let b = 8; b < 14; b++) for (let a = 0; a < 26; a++) if (Math.hypot(a - x, b - 11) < 2.9) s.px(a, b, INK)
    s.rect(12, 14, 2, 3, INK)
    for (const x of [10, 13, 16]) s.rect(x - 1, 19, 1, 4, INK)
    return s
  },
  'badge.target': () => {
    const s = new Sheet(26, 26).disc(12.5, 12.5, 11.5, 11.5, 'red', { tint: (x, y) => { const d = Math.hypot(x - 12.5, y - 12.5); return d > 8.6 ? 'red' : d > 5.6 ? 'cream' : d > 2.6 ? 'red' : 'cream' }, shade: 1 })
    return s.stamp(10, 10, ['.k.k.', 'k.k.k', '.kkk.', 'k.k.k', '.k.k.'], { k: INK })
  },
  'badge.coins': () => { const s = new Sheet(26, 26); coin(s, 8, 9); coin(s, 18, 11); return coin(s, 12, 18) },
  'badge.bag': () => {
    const s = new Sheet(26, 26)
    s.spans([[1, 8, 17], [5, 10, 15]], 'tan').spans([[7, 9, 16], [13, 4, 21], [20, 2, 23], [24, 5, 20]], 'tan').rect(9, 6, 8, 2, tone('red'))
    return s.stamp(10, 11, ['...k...', '..kkkk.', '.k.k...', '.k.k...', '..kkk..', '...k.k.', '...k.k.', '.kkkk..', '...k...'], { k: '#5a3a10' })
  },
  'badge.chest': () => {
    const s = new Sheet(28, 26)
    s.shape((x, y) => x >= 5 && x <= 22 && y >= 9 && y <= 13 && Math.sin(x * 1.7) * 1.6 + 10.5 <= y, 'gold')
    s.shape((x, y) => x >= 3 && x <= 24 && y >= 1 && y <= 7 && (y > 2 || (x > 4 && x < 23)), 'leather')
    s.shape((x, y) => x >= 3 && x <= 24 && y >= 14 && y <= 23, 'leather')
    for (const x of [6, 20]) s.rect(x, 2, 2, 6, tone('gold')).rect(x, 14, 2, 10, tone('gold'))
    return s.rect(12, 13, 4, 5, tone('gold', 0)).rect(13, 15, 2, 2, INK)
  },
  'badge.duel': () => {
    const gun = iconCanvas('revolver', 1)
    return new Canvas(34, 34).paste(6, -3, mirrored(gun)).paste(0, 13, gun)
  },
  'badge.tooSoon': () => new Canvas(34, 26).paste(-2, 2, iconCanvas('revolver', 1)).stamp(26, 3, ['.kkkk.', 'krrrrk', 'krrrrk', 'krrrrk', 'krrrrk', 'krrrrk', '.krrk.', '.krrk.', '.krrk.', '..kk..', '.krrk.', 'krrrrk', 'krrrrk', '.kkkk.'], { k: INK, r: tone('red', 0) }),
  'badge.houses': () => { const s = new Sheet(30, 26); house(s, 1, 9, 12, 'purple'); house(s, 20, 9, 13, 'red'); return house(s, 9, 12, 9, 'wood') },
  'badge.sign': () => {
    const s = new Sheet(26, 26).shape((x, y) => x >= 12 && x <= 14 && y >= 1 && y <= 24, 'dark', { shade: 1 })
    s.shape((x, y) => y >= 3 && y <= 9 && x >= 3 && x <= 23 - Math.abs(y - 6), 'wood')
    s.shape((x, y) => y >= 12 && y <= 18 && x <= 22 && x >= 2 + Math.abs(y - 15), 'wood')
    for (const [x, y, w] of [[6, 6, 4], [11, 6, 7], [7, 15, 6], [14, 15, 4]] as const) s.rect(x, y, w, 1, INK)
    return s
  },
  'badge.feather': () => new Sheet(26, 26).shape((x, y) => { const a = (x - y + 25) / 2 / 25, b = (x + y - 25) / 1.4; return a > 0.22 && a < 0.98 && Math.abs(b) < 5.4 * Math.sin((a - 0.2) * 3.9) }, 'white').limb([[3, 23], [21, 5]], 0.4, 'grey', { ink: false }),
  'badge.bug': () => {
    const s = new Sheet(26, 26)
    for (const y of [10, 15, 20]) s.rect(2, y, 22, 1, INK).px(1, y + (y < 15 ? -1 : 1), INK).px(24, y + (y < 15 ? -1 : 1), INK)
    s.disc(12.5, 6, 4, 3.6, 'slate').disc(12.5, 15, 7.5, 8.4, 'red').rect(12, 8, 1, 15, INK)
    for (const [x, y] of [[8, 12], [16, 12], [7, 17], [16, 17]]) s.rect(x!, y!, 2, 2, INK)
    return s.px(9, 1, INK).px(10, 2, INK).px(16, 1, INK).px(15, 2, INK)
  },
  'badge.sleep': () => new Sheet(26, 26)
    .shape((x, y) => Math.hypot(x - 10, y - 14) <= 9.4 && Math.hypot(x - 15, y - 11) > 8, 'gold')
    .stamp(12, 9, ['wwwwww', '....w.', '...w..', '..w...', '.w....', 'wwwwww'], { w: '#8fc4e8' })
    .stamp(19, 1, ['wwwww', '...w.', '..w..', '.w...', 'wwwww'], { w: '#8fc4e8' }),
}
for (const id of ['chickenThief', 'stagecoachRobber', 'cattleRustler', 'trainRobber', 'bankRobber']) BADGE_ART[`badge.${id}`] = () => head(id)
