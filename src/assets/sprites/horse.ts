import { INK, type Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/** Montures de Billy (72 × 60), de profil, tournées vers la droite. Le sol est à la ligne 58. */
interface HorseArt {
  coat: Material; mane: Material; hoof: Material
  /** Taille par rapport au cheval. */
  size: number
  /** Longueur des oreilles. */
  ears: number
  muzzle?: Material; socks?: Material; patches?: Material; blaze?: boolean
  saddle?: { blanket: Material; stripe: Material; leather: Material; metal: Material; roll?: Material }
}
const HORSES: readonly HorseArt[] = [
  { coat: 'grey', mane: 'black', hoof: 'dark', size: 0.76, ears: 11, muzzle: 'pale' },
  { coat: 'brown', mane: 'hair', hoof: 'dark', size: 0.88, ears: 8, muzzle: 'tan', saddle: { blanket: 'tan', stripe: 'red', leather: 'worn', metal: 'rust' } },
  { coat: 'suede', mane: 'cream', hoof: 'dark', size: 0.96, ears: 4, socks: 'white', patches: 'white', blaze: true, saddle: { blanket: 'blue', stripe: 'cream', leather: 'leather', metal: 'steel', roll: 'olive' } },
  { coat: 'black', mane: 'dark', hoof: 'grey', size: 1, ears: 4, socks: 'white', blaze: true, saddle: { blanket: 'red', stripe: 'gold', leather: 'leather', metal: 'steel', roll: 'tan' } },
  { coat: 'white', mane: 'gold', hoof: 'gold', size: 1, ears: 4, saddle: { blanket: 'purple', stripe: 'gold', leather: 'dark', metal: 'gold', roll: 'red' } },
]

type Point = readonly [number, number]
/** Contour fermé, arrondi entre les points (Catmull-Rom). */
export function outline(points: readonly Point[]): (x: number, y: number) => boolean {
  const n = points.length, curve: Point[] = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]]
    for (let k = 0; k < 6; k++) {
      const t = k / 6
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)
      curve.push([at(0), at(1)])
    }
  }
  return (x, y) => {
    let inside = false
    for (let i = 0, j = curve.length - 1; i < curve.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [curve[i], curve[j]]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
}

const BODY: readonly Point[] = [[9, 22], [14, 17.5], [22, 18], [31, 20.5], [39, 17.5], [45, 11], [52, 4.5], [56, 5], [60, 9], [65, 15], [67, 19], [65, 21.6], [61, 21], [57, 17], [53.5, 16], [51, 22], [50, 29], [46, 35], [37, 37.5], [28, 37], [20, 33.5], [12, 34], [8, 28]]
const HIND: readonly Point[] = [[9, 25], [21, 26], [20.5, 34], [16.5, 40], [15.8, 45], [15.7, 54], [12.8, 54], [11.6, 46], [10.4, 41], [12, 37], [9, 32]]
const FORE: readonly Point[] = [[39, 28], [47, 29], [46, 38], [44.6, 44], [43.6, 54], [40.8, 54], [40.8, 45], [39.6, 38]]

/** `harnessed` : attelé à la diligence, sans selle. */
export function horseCanvas(level: number, harnessed = false): Canvas {
  const o = HORSES[Math.max(1, level) - 1]
  const s = new Sheet(72, 60)
  const k = harnessed ? 0.8 : o.size
  const X = (x: number) => 36 + (x - 36) * k, Y = (y: number) => 57 - (57 - y) * k
  const T = (points: readonly Point[], dx = 0, dy = 0): Point[] => points.map(([x, y]) => [X(x + dx), Y(y + dy)])
  const R = (x: number, y: number): [number, number] => [Math.round(X(x)), Math.round(Y(y))]
  const hoof = (x: number) => { const [hx] = R(x, 57); s.spans([[54, hx - 1, hx + 2], [57, hx - 2, hx + 3]], o.hoof, { shade: 1 }) }
  /** Repeint une zone de la robe, sans toucher au contour. */
  const glaze = (inside: (x: number, y: number) => boolean, to: string, from: readonly string[] = [tone(o.coat, 1)]) => {
    for (let y = 0; y < 60; y++) for (let x = 0; x < 72; x++) if (inside(x, y) && from.includes(s.get(x, y) ?? '')) s.px(x, y, to)
  }
  const oval = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - X(cx)) / (rx * k)) ** 2 + ((y - Y(cy)) / (ry * k)) ** 2 <= 1

  // Jambes du fond, dans l'ombre
  for (const leg of [T(HIND, 7.5, 0), T(FORE, 7, 0)]) s.shape(outline(leg), o.coat, { shade: 9 })
  hoof(22); hoof(49.4)
  // Queue
  if (level <= 2) {
    s.limb(T([[9, 22], [5, 29], [5, 38]]), 1, o.coat, { shade: 1 }).shape(outline(T([[4, 37], [7, 37], [8, 44], [5, 49], [3, 44]])), o.mane, { shade: 1 })
  } else {
    s.shape(outline(T([[10, 20], [5, 22], [1.5, 31], [2, 42], [1, 50], [6, 52], [8, 44], [7, 34], [10, 26]])), o.mane, { shade: 2 })
    for (const [x, y] of [[4, 27], [3, 34], [4, 41], [3, 46]]) s.stamp(...R(x, y), ['l.', 'l.', '.d', '.d'], keys(o.mane))
  }

  // Corps, encolure et tête d'une seule ligne
  const body = outline(T(BODY))
  s.shape(body, o.coat, { shade: 1 })
  s.shape(outline(T(HIND)), o.coat, { shade: 1 }).shape(outline(T(FORE)), o.coat, { shade: 1 })
  hoof(14.2); hoof(42.2)
  // Les jambes se fondent dans le corps : on efface leur contour du haut
  for (let y = Math.round(Y(23)); y < Y(33); y++) for (let x = Math.round(X(9.8)); x < X(48.6); x++) if (body(x, y) && body(x - 2, y) && body(x + 1, y) && s.get(x, y) !== tone(o.coat, 1)) s.px(x, y, tone(o.coat, 1))
  // Muscles : croupe, dos et épaule au soleil ; ventre, cuisse et gorge à l'ombre
  glaze(oval(15, 22, 5.5, 3), tone(o.coat, 0)); glaze(oval(44, 24, 3, 5), tone(o.coat, 0)); glaze(oval(49, 11, 5, 2), tone(o.coat, 0)); glaze(oval(29, 24, 6, 1.6), tone(o.coat, 0))
  glaze((x, y) => y > Y(33.4 - Math.abs(x - X(32)) * 0.12) && x > X(21) && x < X(40), tone(o.coat, 2), [tone(o.coat, 1), tone(o.coat, 0), INK].slice(0, 2))
  glaze((x, y) => y > Y(24) && y < Y(37) && Math.abs(x - X(21.5) + (y - Y(24)) * 0.18) < 0.8, tone(o.coat, 2))
  glaze((x, y) => y > Y(24) && y < Y(37) && Math.abs(x - X(38.6) - (y - Y(24)) * 0.1) < 0.8, tone(o.coat, 2))
  glaze((x, y) => y > Y(16) && y < Y(27) && Math.abs(x - X(50) + (y - Y(16)) * 0.1) < 1.1, tone(o.coat, 2))
  glaze((x, y) => Math.abs(x - X(56.4) - (y - Y(12)) * 0.5) < 0.7 && y > Y(9) && y < Y(17), tone(o.coat, 2))
  for (const x of [12.4, 42.4]) s.stamp(...R(x, 43.5), ['.ll', 'l.d'], keys(o.coat))
  if (o.patches) {
    const own = [0, 1, 2].map((i) => tone(o.coat, i as 0)), spot = (x: number, y: number) => oval(27, 34, 7, 5)(x, y) || oval(13, 22, 4.5, 4)(x, y) || oval(47, 20, 3.4, 5)(x, y) || oval(40, 32, 3, 3)(x, y)
    for (let y = 0; y < 60; y++) for (let x = 0; x < 72; x++) { const i = own.indexOf(s.get(x, y) ?? ''); if (i >= 0 && y < Y(38) && spot(x, y)) s.px(x, y, tone(o.patches, i as 0)) }
  }
  if (o.socks) for (const cx of [14.2, 42.2, 22, 49.4]) for (let y = Math.round(Y(48)); y < 53; y++) for (let x = Math.round(X(cx) - 3); x <= X(cx) + 3; x++) { const i = [0, 1, 2].findIndex((n) => tone(o.coat, n as 0) === s.get(x, y)); if (i >= 0) s.px(x, y, tone(o.socks, i as 0)) }

  // Tête : museau, naseau, bouche, œil, liste blanche
  if (o.muzzle) for (let y = 0; y < 60; y++) for (let x = Math.round(X(62)); x < 72; x++) { const i = [0, 1, 2].findIndex((n) => tone(o.coat, n as 0) === s.get(x, y)); if (i >= 0) s.px(x, y, tone(o.muzzle, i as 0)) }
  if (o.blaze) for (const [x, y] of [[57, 7.4], [58.5, 9], [60, 10.6], [61.5, 12.4], [63, 14.2], [64, 15.8]]) s.px(...R(x, y), tone('white', 0)).px(R(x, y)[0], R(x, y)[1] + 1, tone('white'))
  s.px(...R(65, 17.6), INK)
  s.px(R(64, 20)[0], R(64, 20)[1], tone(o.coat, 2)).px(R(63, 20)[0], R(63, 20)[1], tone(o.coat, 2)).px(R(62, 19.4)[0], R(62, 19.4)[1], tone(o.coat, 2))
  { const [ex, ey] = R(57, 10.4); s.px(ex, ey, INK).px(ex + 1, ey, INK).px(ex, ey + 1, INK).px(ex + 1, ey + 1, level === 5 ? tone('gold', 0) : INK).px(ex, ey - 1, tone(o.coat, 2)).px(ex + 1, ey, level === 1 ? '#fff6e0' : INK) }

  // Oreilles
  const [bx, by] = R(53.5, 5.6)
  if (o.ears > 5) {
    s.limb([[bx - 1, by], [bx - 4, by - o.ears * 0.75]], 1.5, o.coat, { shade: 1 }).limb([[bx + 2, by], [bx + 2, by - o.ears * 0.85]], 1.5, o.coat, { shade: 1 })
    s.px(bx + 2, by - 4, tone('pink', 2)).px(bx + 2, by - 5, tone('pink', 2)).px(bx + 2, by - 3, tone('pink', 2))
  } else s.stamp(bx - 1, by - 5, ['..k....', '.klk.k.', '.klkklk', 'kllklmk', 'klmmmdk'], keys(o.coat))

  // Crinière : en brosse pour l'âne et la mule, longue pour les chevaux
  if (level <= 2) s.shape(outline(T([[52, 3.5], [46, 8.5], [39, 16], [41, 18], [48, 11], [54, 5.5]])), o.mane, { shade: 1 })
  else {
    s.shape(outline(T([[55, 4], [50, 3.5], [44, 9], [37, 16.5], [38, 23], [42, 21], [43.5, 25], [46.5, 19], [48.5, 21], [50, 14], [53, 13], [54, 8]])), o.mane, { shade: 1 })
    for (const [x, y] of [[41, 15], [44, 12], [47, 9], [50, 7]]) s.stamp(...R(x, y), ['.l', 'l.', 'd.', 'd.', '.d'], keys(o.mane))
    s.stamp(bx + 2, by - 1, ['ll.', 'lmd', '.md', '..d'], keys(o.mane))
  }

  if (harnessed) {
    // Collier et traits de l'attelage
    s.limb(T([[42, 15], [47, 24], [49, 31]]), 1.6, 'red', { shade: 1 }).limb(T([[8, 28], [28, 29], [48, 29]]), 0.7, 'leather', { shade: 0 }).limb(T([[29, 20], [30, 37]]), 0.7, 'leather', { shade: 0 })
    return s
  }
  const tack = o.saddle
  if (!tack) return s
  // Couverture rayée, sangle
  s.shape(outline(T([[22, 18.5], [30, 20], [38, 18.5], [39, 24], [38.5, 29], [30, 30.5], [21.5, 29], [21, 23]])), tack.blanket, { shade: 1 })
  for (const dy of [25, 27]) for (let x = Math.round(X(22)); x <= X(38); x++) { const y = Math.round(Y(dy) + (Math.abs(x - X(30)) < 5 * k ? 1 : 0)); s.px(x, y, tone(tack.stripe, x % 3 ? 1 : 0)) }
  for (let x = Math.round(X(22)); x <= X(38); x += 2) s.px(x, Math.round(Y(30.6)), tone(tack.stripe, 1))
  s.limb(T([[33.5, 24], [34, 37]]), 0.8, tack.leather, { shade: 0 })
  // Selle : troussequin, siège, pommeau, quartier et étrier
  s.shape(outline(T([[23.5, 13], [26, 13.4], [28.5, 17], [33, 17], [35, 12.5], [37, 12.5], [37, 19], [34, 22.5], [26, 22.5], [23, 19]])), tack.leather, { shade: 1 })
  s.shape(outline(T([[28.5, 21], [33.5, 21], [33, 29], [30, 30]])), tack.leather, { shade: 1 })
  { const [sx, sy] = R(30, 30); s.stamp(sx - 1, sy, ['kkkkk', 'km.mk', 'km.mk', 'kdddk', 'kkkkk'], keys(tack.metal)) }
  { const [hx, hy] = R(35.6, 11.5); s.stamp(hx - 1, hy - 1, ['kkkk', 'klmk', '.kk.'], keys(tack.leather)) }
  for (const [x, y] of [[25.4, 19.6], [35, 19]]) s.stamp(...R(x, y), ['lm', 'md'], keys(tack.metal))
  // Couchage roulé derrière la selle, sacoche
  if (tack.roll) {
    const [rx, ry] = R(20.5, 15.4)
    s.disc(rx, ry, 3.6, 3.2, tack.roll, { shade: 1 }).stamp(rx - 1, ry - 1, ['dd.', 'd.d', '.dd'], keys(tack.roll))
    s.shape(outline(T([[17, 20], [23, 20], [23.5, 28], [17.5, 28]])), tack.leather, { shade: 1 }).rect(R(18.6, 22)[0], R(18, 22.6)[1], 4, 1, tone(tack.leather, 2)).px(R(20.4, 22)[0], R(18, 23.6)[1], tone(tack.metal, 0))
  }
  // Bride et rênes
  const line = (points: readonly Point[], color: string) => points.slice(1).forEach(([x1, y1], i) => {
    const [[ax, ay], [cx, cy]] = [R(...(points[i] as [number, number])), R(x1, y1)]
    const n = Math.max(1, Math.abs(cx - ax), Math.abs(cy - ay))
    for (let j = 0; j <= n; j++) s.px(Math.round(ax + ((cx - ax) * j) / n), Math.round(ay + ((cy - ay) * j) / n), color)
  })
  const strap = o.coat === 'black' ? tone('leather', 0) : tone('dark', 1)
  line([[61.4, 11], [59, 19]], strap); line([[54.5, 6.5], [55.4, 12], [60, 16.4]], strap); line([[59.6, 18.6], [52, 23], [44, 20.5], [36.6, 14]], strap)
  s.stamp(...R(59.4, 17), ['l'], keys(tack.metal))
  if (level === 5) for (const [x, y] of [[49.6, 27], [47.6, 29.5], [45, 31.4]]) s.stamp(...R(x, y), ['lm', 'md'], keys('gold'))
  return s
}
