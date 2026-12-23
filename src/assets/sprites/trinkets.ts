/** Accessoires (28 × 28) et malle (34 × 30), fermée et ouverte (GDD §5.9). */
import { INK, type Canvas } from './canvas'
import { Sheet, tone, type Material } from './sheet'

const icon = () => new Sheet(28, 28)

function chest(open: boolean): Canvas {
  const s = new Sheet(34, 30)
  if (open) {
    // Couvercle relevé, puis le trésor qui dépasse
    s.spans([[2, 5, 28], [4, 3, 30], [11, 3, 30]], 'leather', { shade: 2 }).spans([[6, 6, 27], [11, 6, 27]], 'dark', { shade: 1, ink: false })
    for (const x of [7, 24]) s.rect(x, 2, 2, 10, tone('gold'))
    s.shape((x, y) => y >= 10 && y <= 16 && x >= 5 && x <= 28 && y >= 13 - 2.6 * Math.abs(Math.sin(x * 0.75)), 'gold', { shade: 1 })
    for (const [x, y] of [[9, 12], [15, 11], [21, 12], [25, 13]] as const) s.px(x, y, tone('white', 0)).px(x + 1, y, tone('gold', 0))
  } else {
    s.spans([[4, 7, 26], [6, 4, 29], [8, 3, 30], [14, 3, 30]], 'leather', { shade: 2 })
    for (const x of [7, 24]) s.rect(x, 5, 2, 10, tone('gold')).rect(x, 5, 1, 10, tone('gold', 0))
    for (const y of [8, 11]) for (let x = 5; x < 29; x += 1) if (x % 7 !== 0 && s.get(x, y) === tone('leather')) s.px(x, y, tone('leather', 2))
  }
  s.spans([[16, 3, 30], [27, 3, 30]], 'leather', { shade: 2 })
  for (const y of [20, 24]) for (let x = 4; x < 29; x++) if (x % 9 !== 0) s.px(x, y, tone('leather', 2))
  for (const x of [7, 24]) s.rect(x, 16, 2, 12, tone('gold')).rect(x, 16, 1, 12, tone('gold', 0)).px(x, 18, INK).px(x, 26, INK)
  s.rect(3, 16, 28, 1, tone('gold', 2))
  return s.spans([[14, 14, 19], [20, 14, 19]], 'gold', { shade: 1 }).rect(16, 16, 2, 2, INK).rect(16, 18, 1, 2, INK)
}

const pip = (s: Sheet, x: number, y: number) => s.rect(x, y, 2, 2, INK)

export const TRINKET_ART: Record<string, () => Canvas> = {
  'ui.chest': () => chest(false),
  'ui.chestOpen': () => chest(true),
  'trinket.toothpick': () => {
    const s = icon().limb([[4, 23], [20, 7]], 1.3, 'straw', { shade: 1 })
    // Bout mâchouillé, effiloché
    s.limb([[20, 7], [24, 5]], 0.5, 'straw', { shade: 0 }).limb([[20, 7], [22, 2]], 0.5, 'straw', { shade: 0 }).limb([[20, 7], [25, 9]], 0.5, 'straw', { shade: 0 })
    for (const [x, y] of [[15, 12], [17, 11], [13, 15]] as const) s.px(x, y, tone('straw', 2))
    return s
  },
  'trinket.horseshoe': () => {
    const s = icon().shape((x, y) => {
      const [dx, dy] = [(x - 13.5) * (y > 14 ? 1.12 - (x > 14 ? 0.16 : 0) : 1), y - 13]
      const d = Math.hypot(dx, dy * 0.92)
      return d <= 11 && d >= 6 && !(y > 15 && Math.abs(x - 13) < 5)
    }, 'steel', { shade: 2 })
    for (const [x, y] of [[4, 13], [6, 7], [11, 4], [16, 4], [21, 7], [22, 13], [6, 19], [21, 19]] as const) s.px(x, y, INK).px(x, y + 1, INK)
    return s.px(9, 4, tone('rust')).px(10, 5, tone('rust')).px(20, 11, tone('rust')).px(21, 10, tone('rust', 2))
  },
  'trinket.canteen': () => {
    const s = icon().limb([[6, 8], [9, 2], [18, 2], [21, 8]], 0.7, 'leather', { shade: 0 })
    s.spans([[4, 11, 15], [7, 11, 15]], 'steel', { shade: 1 }).disc(13, 16, 9.5, 8.8, 'olive', { shade: 3 }).disc(13, 16, 5.5, 5, 'tan', { shade: 1 })
    // Le trou, et ce qui en sort
    s.rect(17, 19, 2, 2, INK)
    for (const [x, y] of [[20, 21], [22, 23], [22, 24], [24, 26]] as const) s.px(x, y, tone('blue', 0)).px(x, y + 1, tone('blue'))
    return s
  },
  'trinket.harmonica': () => {
    const s = icon().shape((x, y) => x >= 2 && x <= 24 && y >= 10 && y <= 19, 'steel', { shade: 2 }).rect(3, 13, 21, 4, tone('red', 2)).rect(3, 13, 21, 1, INK)
    for (let x = 4; x < 24; x += 3) s.rect(x, 14, 2, 2, INK)
    s.rect(5, 11, 14, 1, tone('steel', 0)).rect(9, 18, 9, 1, tone('steel', 2))
    // Deux notes qui font mal aux oreilles
    return s.stamp(5, 1, ['..kk', '..k.', '..k.', 'kkk.', 'kk..'], { k: INK }).stamp(16, 2, ['.kkkk', '.k..k', '.k..k', 'kk.kk', 'kk.kk'], { k: INK })
  },
  'trinket.pocketWatch': () => {
    const s = icon()
    for (let i = 0; i < 9; i++) s.px(15 + i, 5 - Math.round(Math.sin(i * 0.45) * 3), tone('gold', i % 2 ? 0 : 2)).px(15 + i, 6 - Math.round(Math.sin(i * 0.45) * 3), tone('gold', 1))
    s.spans([[4, 11, 14], [6, 11, 14]], 'gold', { shade: 1 }).disc(12.5, 16, 9.5, 9.5, 'gold', { shade: 2 }).disc(12.5, 16, 6.8, 6.8, 'paper', { shade: 1 })
    for (const [x, y] of [[12, 11], [12, 21], [7, 16], [18, 16]] as const) s.px(x, y, INK)
    // Midi pile, et une fêlure
    return s.rect(12, 12, 2, 5, INK).px(16, 12, tone('grey')).px(15, 14, tone('grey')).px(16, 15, tone('grey')).px(17, 18, tone('grey')).px(16, 17, tone('grey'))
  },
  'trinket.lantern': () => {
    const s = icon().shape((x, y) => { const d = Math.hypot(x - 13.5, y - 8); return y <= 8 && d <= 7.4 && d >= 6 }, 'steel', { shade: 0 })
    s.spans([[5, 11, 16], [8, 8, 19]], 'red', { shade: 2 }).spans([[10, 9, 18], [15, 7, 20], [21, 9, 18]], 'amber', { shade: 1 })
    s.spans([[12, 13, 14], [17, 11, 16], [20, 12, 15]], 'gold', { shade: 0, ink: false }).rect(13, 15, 2, 4, tone('white', 0))
    return s.spans([[23, 7, 20], [26, 6, 21]], 'red', { shade: 2 }).rect(10, 10, 1, 12, INK).rect(17, 10, 1, 12, INK)
  },
  'trinket.pillow': () => {
    const s = icon().shape((x, y) => {
      const [dx, dy] = [Math.abs(x - 13), Math.abs(y - 15)]
      return dx <= 11 - (1 - dy / 7) * 1.6 && dy <= 7 - (1 - dx / 11) * -1 && !(dx > 10.4 && dy > 7)
    }, 'cream', { tint: (x) => (x % 6 < 2 ? 'red' : 'cream'), shade: 2 })
    for (const [x, y] of [[2, 7], [24, 7], [2, 23], [24, 23]] as const) s.disc(x + 0.5, y, 1.4, 1.4, 'gold', { shade: 0 })
    return s.stamp(17, 0, ['wwww', '..w.', '.w..', 'wwww'], { w: tone('blue') }).stamp(22, 3, ['www', '.w.', 'www'], { w: tone('blue') })
  },
  'trinket.goldTooth': () => {
    const s = icon().shape((x, y) => {
      const dx = Math.abs(x - 13)
      if (y < 4 || y > 24) return false
      if (y <= 14) return dx <= 8.5 - Math.max(0, 6 - y) * 1.2 && !(y < 6 && dx < 2)
      return dx <= 8 - (y - 14) * 0.35 && dx >= (y - 14) * 0.42
    }, 'gold', { shade: 3 })
    s.rect(8, 8, 2, 4, tone('white', 0)).px(10, 7, tone('white', 0)).px(8, 13, tone('white', 0))
    return s.stamp(20, 1, ['..w..', '..w..', 'wwwww', '..w..', '..w..'], { w: '#fff6c4' })
  },
  'trinket.dice': () => {
    const s = icon()
    const die = (x: number, y: number, face: Material) => { s.shape((a, b) => a >= x && a < x + 13 && b >= y && b < y + 13 && !((a === x || a === x + 12) && (b === y || b === y + 12)), face, { shade: 2 }); for (const i of [2, 8]) for (const j of [2, 5, 8]) pip(s, x + i, y + j) }
    die(13, 2, 'cream')
    die(3, 13, 'red')
    for (const i of [5, 11]) for (const j of [15, 18, 21]) s.rect(i, j, 2, 2, tone('white', 0))
    return s
  },
  'trinket.ace': () => {
    const s = icon()
    // L'as qui dépasse de la manche
    s.shape((x, y) => x >= 9 && x <= 21 && y >= 2 && y <= 19, 'white', { shade: 1 })
    s.stamp(11, 4, ['.k.', 'k.k', 'kkk', 'k.k'], { k: INK }).stamp(12, 8, ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk', 'kkkkkkk', '.k.k.k.', '..kkk..'], { k: INK })
    return s.spans([[17, 5, 23], [20, 4, 24]], 'cream', { shade: 1 }).spans([[21, 3, 24], [27, 1, 25]], 'navy', { shade: 3 }).rect(7, 18, 2, 1, tone('gold')).px(20, 23, tone('gold')).px(20, 25, tone('gold'))
  },
  'trinket.star': () => {
    const s = icon().shape((x, y) => {
      const [dx, dy] = [x - 13.5, y - 14.5]
      const a = (Math.atan2(dx, -dy) + Math.PI * 2) % ((Math.PI * 2) / 5)
      const side = Math.abs(a - Math.PI / 5) / (Math.PI / 5)
      return Math.hypot(dx, dy) <= 5.4 + 7.4 * side ** 1.5
    }, 'gold', { shade: 2 })
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; s.disc(13.5 + Math.sin(a) * 12.2, 14.5 - Math.cos(a) * 12.2, 1.4, 1.4, 'gold', { shade: 0 }) }
    return s.disc(13.5, 14.5, 4.2, 4.2, 'amber', { shade: 1 }).stamp(11, 12, ['..w..', '.www.', 'wwwww', '.www.', '.w.w.'], { w: '#fff6c4' })
  },
  'trinket.dynamite': () => {
    const s = icon()
    for (const [x, top] of [[4, 11], [16, 11], [10, 9]] as const) s.spans([[top, x, x + 6], [25, x, x + 6]], 'red', { shade: 2 }).rect(x + 1, top, 5, 1, tone('cream'))
    s.shape((x, y) => x >= 3 && x <= 23 && y >= 16 && y <= 19, 'rope', { shade: 1 })
    for (let x = 5; x < 23; x += 3) s.px(x, 17, tone('rope', 2)).px(x + 1, 18, tone('rope', 2))
    s.limb([[13, 8], [15, 5], [19, 5]], 0.6, 'rope', { shade: 0 })
    return s.stamp(18, 1, ['..o..o', 'o.yy..', '.ywwyo', '.ywwy.', 'o.yy..', '..o..o'], { o: '#f0a04a', y: '#ffd34a', w: '#fff6c4' })
  },
}
