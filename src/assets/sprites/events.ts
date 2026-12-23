import { INK, type Canvas } from './canvas'
import { keys, Sheet, tone } from './sheet'
import { horseCanvas } from './horse'

/** Bouteille à étiquette (18 × 30). */
function bottle(glass: 'glass' | 'amber', label: readonly string[]): Canvas {
  const s = new Sheet(18, 30)
  s.spans([[1, 7, 10], [4, 7, 10]], 'wood', { shade: 1 }).spans([[5, 7, 10], [10, 7, 10], [13, 3, 14], [28, 3, 14]], glass, { shade: 3 })
  s.rect(4, 14, 1, 12, tone(glass, 0)).rect(3, 16, 12, 9, tone('paper')).rect(3, 16, 12, 1, tone('red')).rect(3, 24, 12, 1, tone('red'))
  return s.stamp(5, 18, label, { k: INK, r: tone('red') })
}

/** Affiche clouée, avec le portrait d'un bandit. */
function poster(w: number, h: number): Canvas {
  const s = new Sheet(w, h)
  s.spans([[2, 1, w - 2], [h - 2, 1, w - 2]], 'paper', { shade: 1 }).px(w >> 1, 1, tone('steel', 0)).px(w >> 1, 2, tone('steel', 2))
  const cx = w >> 1
  s.rect(3, 4, w - 6, 2, tone('red')).rect(4, h - 5, w - 8, 1, tone('red')).rect(6, h - 7, w - 12, 1, tone('dark'))
  s.spans([[8, cx - 2, cx + 1], [10, cx - 2, cx + 1]], 'black', { ink: false, shade: 1 }).rect(cx - 5, 11, 10, 1, INK)
  s.rect(cx - 3, 12, 6, 3, tone('skin')).px(cx - 2, 13, INK).px(cx + 1, 13, INK).rect(cx - 3, 15, 6, 2, tone('red')).rect(cx - 5, 17, 10, 2, tone('dark'))
  return s
}

/** Sprites des événements, du virevoltant et du décor de duel (GDD §9). */
export const EVENT_ART: Record<string, () => Canvas> = {
  'event.goldenCoach': () => {
    const whole = new Sheet(122, 60).paste(50, 0, horseCanvas(5, true)), s = new Sheet(52, 46)
    s.spans([[2, 10, 22], [6, 10, 22]], 'leather', { shade: 2 }).spans([[3, 25, 34], [6, 25, 34]], 'red', { shade: 2 })
    s.spans([[8, 4, 42], [10, 4, 42]], 'amber').spans([[11, 6, 40], [26, 6, 40], [32, 11, 35]], 'gold', { shade: 3 })
    for (const x of [9, 30]) s.spans([[14, x, x + 7], [20, x, x + 7]], 'red', { shade: 2 }).rect(x + 3, 14, 2, 7, tone('paper'))
    s.spans([[13, 19, 27], [30, 19, 27]], 'amber', { shade: 1 }).rect(21, 15, 5, 6, tone('paper')).px(26, 24, tone('white', 0)).rect(6, 24, 12, 1, tone('gold', 0)).rect(29, 24, 11, 1, tone('gold', 0))
    // Cocher
    s.spans([[14, 42, 47], [23, 42, 48]], 'red').limb([[46, 17], [51, 17]], 1.2, 'red', { shade: 1 }).spans([[9, 43, 47], [13, 43, 47]], 'skin', { shade: 1 }).spans([[5, 43, 47], [7, 43, 47], [8, 40, 50]], 'black')
    for (const [x, r] of [[13, 8], [36, 8]]) {
      s.shape((i, j) => { const d = Math.hypot(i - x, j - 35); return d <= r && d > r - 2 }, 'amber', { shade: 1 })
      for (let i = -5; i <= 5; i++) s.px(x + i, 35, tone('gold')).px(x, 35 + i, tone('gold')).px(x + Math.round(i * 0.7), 35 + Math.round(i * 0.7), tone('gold')).px(x + Math.round(i * 0.7), 35 - Math.round(i * 0.7), tone('gold'))
      s.disc(x, 35, 1.6, 1.6, 'gold', { shade: 1 })
    }
    // Timon et rênes jusqu'au cheval
    whole.limb([[42, 47], [62, 43]], 0.8, 'leather', { shade: 0 })
    for (let x = 50; x < 105; x++) whole.px(x, Math.round(31 - (x - 50) * 0.13 + Math.sin(((x - 50) / 55) * Math.PI) * 3), tone('dark'))
    return whole.paste(0, 14, s)
  },
  'event.giantNugget': () =>
    new Sheet(28, 22).shape((x, y) => {
      const a = Math.atan2(y - 11, x - 13.5)
      return Math.hypot((x - 13.5) / 12.5, (y - 11) / 9) <= 0.9 + 0.1 * Math.sin(a * 5 + 1)
    }, 'gold', { shade: 3 }).stamp(5, 4, ['....ww..........', '..www....dd.....', '.ww.....dm......', '.w.......d...l..', '......ll.....ll.', '..dd.lwl.....l..', '...d..l...dd....', '..........md....', '.l..dd.....d....', '..l..d.ll.......', '........l...d...'], keys('gold', { w: '#fff8dc' })),
  'event.elixir': () => bottle('glass', ['...rr...', '...rr...', '.rrrrrr.', '...rr...', '...rr...']),
  /** Cafetière émaillée, avec sa vapeur (28 × 32). */
  'event.coffee': () => {
    const s = new Sheet(28, 32)
    // Anse et bec d'abord : le ventre passe devant.
    s.limb([[19, 14], [25, 15], [25, 23], [20, 26]], 1.1, 'black', { shade: 1 }).limb([[8, 22], [4, 17], [2, 13]], 1.5, 'blue', { shade: 1 })
    s.spans([[12, 9, 18], [15, 8, 19], [29, 5, 22]], 'blue', { shade: 3 }).spans([[9, 9, 18], [11, 8, 19]], 'steel', { shade: 1 }).spans([[6, 12, 15], [8, 12, 15]], 'black', { shade: 1 })
    for (const [x, y] of [[10, 16], [15, 18], [8, 21], [18, 22], [12, 23], [15, 26], [8, 27], [19, 27]]) s.px(x, y, tone('white', 0))
    for (const [x, y] of [[4, 9], [3, 8], [3, 7], [4, 6], [5, 5], [5, 4], [4, 3], [8, 5], [7, 4], [7, 3], [8, 2]]) s.px(x, y, tone('white', 0))
    return s
  },
  'event.whisky': () => bottle('amber', ['k.k.k.k.', 'k.k.k.k.', '.k.k.k..', '........', '.kkkkkk.']),
  'event.wantedPoster': () => poster(26, 30),
  'fx.tumbleweed': () => {
    const s = new Sheet(26, 26)
    for (let n = 0; n < 9; n++) {
      const a = n * 0.7
      const [cx, cy, r] = [13 + Math.cos(a) * 3, 13 + Math.sin(a) * 3, 6 + (n % 4) * 1.1]
      for (let i = 0; i < 40; i++) {
        const b = (i / 40) * Math.PI * 2
        s.px(Math.round(cx + Math.cos(b) * r), Math.round(cy + Math.sin(b) * r), tone(n % 3 === 0 ? 'worn' : 'tan', n % 3 === 1 ? 0 : n % 3 === 0 ? 2 : 1))
      }
    }
    return s
  },
  'deco.notice': () => poster(16, 23),
}

/** Petits éléments de décor ; le drapeau sert aussi d'icône dans l'arbre de prestige. */
export const DECORATIONS: Record<string, () => Canvas> = {
  'deco.flag': () => new Sheet(18, 18).spans([[1, 1, 2], [17, 1, 2]], 'wood', { shade: 1, ink: false }).shape((x, y) => x >= 4 && x <= 15 && y >= 2 + (x > 9 ? 1 : 0) && y <= 9 + (x > 9 ? 1 : 0), 'red', { shade: 1 }).stamp(4, 5, ['wwwwww', '......wwwwww'], { w: tone('white', 0) }),
  'deco.cactus': () => {
    const s = new Sheet(18, 24)
    s.limb([[3, 9], [3, 13], [9, 14]], 1.6, 'green').limb([[15, 6], [15, 11], [9, 12]], 1.6, 'green').limb([[9, 3], [9, 24]], 2.6, 'green')
    for (let y = 3; y < 23; y += 3) s.px(8, y, tone('cream', 0)).px(10, y + 1, tone('cream', 0))
    return s.stamp(8, 0, ['rr', 'rr'], { r: tone('pink', 0) })
  },
}
