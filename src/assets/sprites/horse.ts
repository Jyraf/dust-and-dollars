import { rampOf, sculpt, type Bump, type Point, type Ramp, type Volume } from './anatomy'
import { clamp, INK, type Canvas } from './canvas'
import { keys, Sheet, tone, type Material } from './sheet'

/**
 * Montures de Billy, de profil, tournées vers la droite. Dessinées dans un repère de 100 × 84, le sol à 82 : garrot à 52
 * du sol, tête de 20, corps aussi long que haut, comme un vrai cheval.
 */
export const HORSE = { width: 90, height: 76 } as const

interface HorseArt {
  coat: Ramp; mane: Ramp; hoof: Ramp
  /** Taille par rapport au cheval. */
  size: number
  /** Grandes oreilles, crinière en brosse, queue à toupet. */
  donkey?: number
  /** Taille de la tête : l'âne l'a plus grosse. */
  head?: number
  muzzle?: Ramp; legs?: Ramp; socks?: boolean; pinto?: boolean; blaze?: boolean
  saddle?: { blanket: Material; stripe: Material; leather: Material; metal: Material; roll?: Material }
}
const GREY: Ramp = ['#cfcac6', '#b0aaa8', '#908a8c', '#716b72', '#534e58', '#393541']
const BROWN: Ramp = ['#c09468', '#a07650', '#825c3e', '#66462f', '#4b3324', '#35231a']
const CHESTNUT: Ramp = ['#f0b278', '#d58c4c', '#b56b36', '#904f29', '#6a3820', '#4a2718']
const BLACK: Ramp = ['#8f96ae', '#5f6379', '#454759', '#323240', '#24232e', '#1a1921']
const WHITE: Ramp = ['#ffffff', '#f5eee2', '#e0d5c7', '#c1b3a8', '#998a88', '#74666c']
const SOOT: Ramp = ['#6a5a56', '#4c3f3e', '#3a2f30', '#2d2426', '#221b1e', '#1a1518']
const MEALY: Ramp = ['#fff6e4', '#ece0cc', '#d3c4ae', '#b3a28e', '#8e7e70', '#6b5d56']
/** Étalon mythique : robe de nuit, crins de lumière. */
const NIGHT: Ramp = ['#5f78cc', '#3f529c', '#2c3a7c', '#212b62', '#181f49', '#121736']
const HOOF: Ramp = ['#8a7a70', '#6d5e56', '#564842', '#433732', '#322826', '#241c1c']

const HORSES: readonly HorseArt[] = [
  { coat: GREY, mane: SOOT, hoof: HOOF, size: 0.74, donkey: 15, head: 1.2, muzzle: MEALY },
  { coat: BROWN, mane: SOOT, hoof: HOOF, size: 0.88, donkey: 10, head: 1.08, muzzle: rampOf('tan'), legs: SOOT, saddle: { blanket: 'tan', stripe: 'red', leather: 'worn', metal: 'rust' } },
  { coat: CHESTNUT, mane: WHITE, hoof: HOOF, size: 0.96, socks: true, pinto: true, blaze: true, saddle: { blanket: 'blue', stripe: 'cream', leather: 'leather', metal: 'steel', roll: 'olive' } },
  { coat: BLACK, mane: BLACK, hoof: HOOF, size: 1, socks: true, blaze: true, saddle: { blanket: 'red', stripe: 'gold', leather: 'leather', metal: 'steel', roll: 'tan' } },
  { coat: WHITE, mane: rampOf('gold'), hoof: rampOf('gold'), size: 1, saddle: { blanket: 'purple', stripe: 'gold', leather: 'dark', metal: 'gold', roll: 'red' } },
  { coat: NIGHT, mane: rampOf('star'), hoof: rampOf('star'), size: 1, blaze: true, saddle: { blanket: 'purple', stripe: 'star', leather: 'dark', metal: 'star', roll: 'night' } },
]

const TORSO: readonly Point[] = [[16, 37], [19, 32], [26, 30], [34, 32], [44, 34], [52, 32.5], [58, 30], [64, 32], [69, 39], [70, 46], [66, 52.5], [57, 56], [46, 55.5], [36, 53], [29, 50], [22, 50], [16.5, 45]]
const NECK: readonly Point[] = [[54, 33], [61, 26], [67.5, 16], [73.5, 9], [79, 7.5], [83, 13], [80.5, 20], [76, 27], [72.5, 37], [70, 47], [61, 47], [55, 40]]
const HEAD: readonly Point[] = [[76.5, 8], [80.5, 7], [84.5, 9.5], [88.5, 14.5], [93, 20], [95.3, 23.4], [95.2, 26.4], [92.8, 28.4], [90, 27.6], [87.6, 24.8], [84.5, 23.4], [80.5, 22], [77.5, 18.5], [76, 13]]
const HIND: readonly Point[] = [[17, 36], [24, 33], [31, 39], [32, 48], [28.5, 56], [24.3, 61.6], [22.6, 65], [21.8, 69], [21.8, 73], [23.4, 76], [24.8, 78.6], [20.4, 78.8], [18.6, 76], [18.3, 73], [18.2, 68], [17, 65.5], [15.4, 62], [17.6, 58], [17.8, 53], [15.6, 46]]
const FORE: readonly Point[] = [[57, 42], [67, 41], [67, 50], [64.8, 57], [64.2, 61], [64.6, 64], [62.9, 67], [62.3, 73], [63.6, 76], [65, 78.6], [60.8, 78.8], [59.2, 76], [59.1, 73], [59.4, 67], [59, 63.5], [58.8, 58], [57.4, 51]]
const TAIL: readonly Point[] = [[19, 32.5], [14, 34], [10, 40], [8, 49], [7.6, 59], [9, 67], [12.5, 73], [14.4, 66], [15.4, 57], [15.4, 47], [18, 39]]
const MANE: readonly Point[] = [[79.5, 7], [74, 7], [68, 12.6], [61.5, 22], [55, 30], [55.5, 34.5], [59, 32.4], [60, 37], [63.6, 31], [65.4, 34], [68, 26], [70.4, 27.4], [72.4, 20], [74.8, 20.4], [76.4, 14.6], [79, 14]]
/** Fesse, cuisse, épaule, bras, ventre, joue ; puis les creux du flanc, du coude et de la gorge. */
const MUSCLES: readonly Bump[] = [[23, 37, 6, 5, 1.6], [24, 48, 4, 6, 1.2], [63, 42, 3.6, 7, 1.7], [60, 51, 3, 3, 0.8], [46, 46, 10, 6, 0.9], [80.6, 17, 3.2, 3.6, 1.1], [33.5, 45, 2.2, 7, -1.7], [56.4, 46, 1.6, 7, -1.3], [70.6, 33, 1.6, 8, -0.8], [87, 18.6, 3.4, 1.2, 0.5]]

/** `harnessed` : attelé à la diligence, sans selle, sur une toile de 72 × 60. */
export const horseCanvas = (level: number, harnessed = false): Canvas => (harnessed ? drawHorse(new Sheet(72, 60), level, { harnessed }) : drawHorse(new Sheet(HORSE.width, HORSE.height), level))

interface Pose {
  harnessed?: boolean
  /** Attaché à la barre : sa longe part vers ce point, et il peut boire à l'abreuvoir. */
  tied?: Point
  /** Tête : 0 haute, 1 dans l'eau. */
  bow?: number
  /** Queue balancée (en pixels du repère), oreille rabattue. */
  tail?: number
  ear?: boolean
  /** Moment de la foulée au galop, de 0 à 1. */
  gallop?: number
  /** Agrandissement, pour un cheval vu de plus près. */
  zoom?: number
}
/** Où il boit, sur la toile du poste d'attache. */
const DRINK = { x: 84, y: 60 }
/** Base de l'encolure, autour de laquelle elle s'abaisse. */
const ROOT = [60, 37] as const, POLL = [79, 8] as const

function drawHorse(s: Sheet, level: number, { harnessed = false, tied, bow = 0, tail = 0, ear: flick = false, gallop, zoom = 1 }: Pose = {}): Sheet {
  const o = HORSES[Math.max(1, level) - 1]!
  const k = harnessed ? 0.7 : 0.9 * o.size * zoom, hop = gallop === undefined ? 0 : Math.round(Math.sin(gallop * Math.PI * 2) * 2 + 2), ground = s.height - (gallop === undefined ? 2 : 6) - hop, big = o.head ?? 1
  // Encolure baissée : la nuque descend sur un arc jusqu'à ce que la bouche touche l'eau
  const reach = Math.hypot(POLL[0] - ROOT[0], POLL[1] - ROOT[1]), up = Math.atan2(POLL[1] - ROOT[1], POLL[0] - ROOT[0])
  const water = 82 - (ground - DRINK.y) / k, down = Math.asin(Math.min(0.95, (water - 20.4 * big - ROOT[1]) / reach))
  const turn = (down - up) * bow, tilt = 0.42 * bow
  const spin = ([x, y]: Point, [cx, cy]: Point, a: number): Point => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]
  /** L'encolure plie peu à peu, de sa base à la nuque. */
  const bend = (points: readonly Point[]): Point[] => bow === 0 ? [...points] : points.map((p) => {
    const t = clamp(((p[0] - ROOT[0]) * (POLL[0] - ROOT[0]) + (p[1] - ROOT[1]) * (POLL[1] - ROOT[1])) / reach ** 2 * 1.5)
    return spin(p, ROOT, turn * t)
  })
  const poll = spin(POLL, ROOT, turn), muzzle = (a: number) => poll[0] + 22 * big * Math.cos(a)
  const middle = tied ? DRINK.x - (spin(POLL, ROOT, down - up)[0] + (muzzle(1.23) - poll[0]) - 51) * k : s.width / 2
  const X = (x: number) => middle + (x - 51) * k, Y = (y: number) => ground - (82 - y) * k
  const T = (points: readonly Point[], dx = 0, dy = 0): Point[] => points.map(([x, y]) => [X(x + dx), Y(y + dy)])
  const R = (x: number, y: number): [number, number] => [Math.round(X(x)), Math.round(Y(y))]
  const V = (points: readonly Point[], round: number, z = 0): Volume => [T(points), round * k, z * k]
  const bumps = (list: readonly Bump[]): Bump[] => list.map(([x, y, rx, ry, up]) => [X(x), Y(y), rx * k, ry * k, up * k])
  // La tête grossit et tourne autour de la nuque
  const H = (points: readonly Point[]): Point[] => points.map(([x, y]) => {
    const [a, b] = spin([79 + (x - 79) * big, 10 + (y - 10) * big], POLL, tilt)
    return [a + poll[0] - POLL[0], b + poll[1] - POLL[1]]
  })
  const oval = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - X(cx)) / (rx * k)) ** 2 + ((y - Y(cy)) / (ry * k)) ** 2 <= 1
  const spots = [oval(26, 48, 8, 7), oval(18, 38, 5, 5), oval(49, 53, 9, 6), oval(66, 36, 6, 8), oval(58, 47, 3.4, 5), oval(72, 24, 4, 5)]
  const coat = (x: number, y: number): Ramp => {
    if (o.socks && y > Y(69)) return WHITE
    if (o.legs && y > Y(61)) return o.legs
    if (o.muzzle) {
      const c = Math.cos(0.8 + tilt), q = Math.sin(0.8 + tilt), dx = x - X(poll[0]), dy = y - Y(poll[1])
      if (dx * c + dy * q > 17.6 * big * k && Math.abs(dy * c - dx * q) < 8 * k) return o.muzzle
    }
    return o.pinto && spots.some((spot) => spot(x, y)) ? WHITE : o.coat
  }
  /** Au galop, la jambe balance depuis la hanche ou l'épaule, et le bas se replie quand elle revient vers l'avant. */
  const stride = (points: readonly Point[], fore: boolean, far = false): readonly Point[] => {
    if (gallop === undefined) return points
    const t = (gallop + (fore ? 0 : 0.45) + (far ? 0.14 : 0)) * Math.PI * 2, swing = Math.cos(t) * (fore ? 0.62 : 0.55), fold = Math.max(0, Math.sin(t)) * (fore ? 1.25 : 0.9)
    const hip: Point = fore ? [63, 43] : [23, 40], joint: Point = fore ? [61.6, 63] : [18.4, 65]
    return points.map((p) => spin(p[1] > joint[1] ? spin(p, joint, fold * clamp((p[1] - joint[1]) / 3)) : p, hip, swing * clamp((p[1] - hip[1]) / 9)))
  }
  const hoof = (x: number, darker = 0) => sculpt(s, [[T(stride([[x, 78.4], [x + 4.6, 78.4], [x + 6.6, 82.4], [x - 0.4, 82.4]], x > 40, darker > 0), darker ? (x > 40 ? 7.5 : 8.5) : 0), 2 * k]], o.hoof, { darker })

  // Jambes du fond, dans l'ombre
  sculpt(s, [[T(stride(HIND, false, true), 8.5, -0.8), 3 * k]], coat, { darker: 2 }); sculpt(s, [[T(stride(FORE, true, true), 7.5, -0.8), 3 * k]], coat, { darker: 2 })
  hoof(20.3, 1); hoof(60.7, 1)
  // Queue : du crin, ou un toupet pour l'âne et la mule
  if (o.donkey) {
    s.limb(T([[17, 35], [12.6 - tail * 0.3, 42], [12 - tail, 54 - Math.abs(tail) * 0.3]]), 0.9, 'dark', { shade: 1 })
    sculpt(s, [V([[11, 52], [13.6, 52], [14.8, 60], [12.6, 67], [10, 61]].map(([x, y]): Point => [x! - tail, y! - Math.abs(tail) * 0.3]), 2)], o.mane)
  } else sculpt(s, [V(TAIL.map(([x, y]): Point => { const t = clamp((y - 34) / 38); return [x - tail * t * t * 1.4, y - Math.abs(tail) * t * t * 0.7] }), 3)], o.mane, { fur: [0.9, 1.5] })
  // Oreille du fond
  const ear = o.donkey ?? 6
  sculpt(s, [V(H([[80.6, 8], [80.4 + ear * 0.05, 7.6 - ear * 0.62], [81.6 + ear * 0.1, 7.6 - ear * 0.9], [83.4, 7.6 - ear * 0.5], [83.4, 9]]), 1.4)], o.coat, { darker: 2 })

  // Tout le corps d'un seul tenant : les muscles se fondent
  sculpt(s, [V(TORSO, 13), V(bend(NECK), 7), V(H(HEAD), 5, 1), V(stride(HIND, false), 4.6, 6.4), V(stride(FORE, true), 3.6, 7)], coat, { bumps: bumps(bow ? MUSCLES.filter(([, y]) => y > 20) : MUSCLES) })
  hoof(20.3); hoof(60.7)

  // Tête : liste, œil, naseau, bouche
  const F = (x: number, y: number) => R(...(H([[x, y]])[0] as [number, number]))
  if (o.blaze) for (let t = 0; t <= 1; t += 0.06) { const [x, y] = F(83.6 + 9.6 * t, 10.4 + 11.4 * t); s.px(x, y, WHITE[0]).px(x - 1, y + (t > 0.5 ? 0 : 1), WHITE[1]) }
  { const [x, y] = F(83.6, 13.6); s.px(x, y, INK).px(x + 1, y, INK).px(x, y + 1, INK).px(x + 1, y + 1, INK).px(x, y, '#f4e6d0').px(x - 1, y, coat(x, y)[4]).px(x, y - 1, coat(x, y)[4]).px(x + 1, y - 1, coat(x, y)[4]).px(x + 2, y + 1, coat(x, y)[4]) }
  { const [x, y] = F(93, 23.2); s.px(x, y, INK).px(x, y + 1, INK).px(x - 1, y, (o.muzzle ?? coat(x, y))[4]) }
  { const [x, y] = F(92.4, 26.6); for (let i = 0; i < 3; i++) s.px(x - i, y - (i > 1 ? 1 : 0), (o.muzzle ?? o.coat)[5]) }

  // Crinière
  if (o.donkey) sculpt(s, [V(bend([[79, 6.4], [74, 4.6], [66, 13], [58, 24.6], [56, 29.6], [59, 29], [66, 19.4], [73, 10.8], [78, 9]]), 2)], o.mane, { fur: [0.7, 1.2] })
  else {
    sculpt(s, [V(bend(MANE), 2.6)], o.mane, { fur: [0.9, 1.15] })
    sculpt(s, [V(H([[78, 6.6], [81.6, 6.4], [84.6, 10.4], [84, 13], [81.6, 11.6], [79, 10]]), 1.6)], o.mane)
  }
  // Oreille de devant, et son creux
  const lean = (o.donkey ? -0.28 : -0.02) - (flick ? 0.55 : 0)
  sculpt(s, [V(H([[77, 9], [76.6 + ear * lean, 8 - ear * 0.6], [78.4 + ear * lean, 7.6 - ear], [80.4 + ear * lean * 0.6, 8 - ear * 0.55], [80.6, 9]]), 1.6)], o.coat)
  for (let i = 0; i < ear * 0.55 * big; i++) { const [x, y] = F(78.6 + (i + 1.4) * lean, 7 - i); s.px(x, y, o.coat[4]) }

  if (harnessed) {
    // Collier et traits de l'attelage
    s.limb(T([[59, 29], [67, 40], [69, 49]]), 1.6, 'red', { shade: 1 }).limb(T([[17, 43], [42, 44], [68, 45]]), 0.7, 'leather', { shade: 0 }).limb(T([[44, 34], [45, 55]]), 0.7, 'leather', { shade: 0 })
    return s
  }
  const line = (points: readonly Point[], color: string) => points.slice(1).forEach(([x1, y1], i) => {
    const [[ax, ay], [cx, cy]] = [R(...(points[i] as [number, number])), R(x1, y1)], n = Math.max(1, Math.abs(cx - ax), Math.abs(cy - ay))
    for (let j = 0; j <= n; j++) s.px(Math.round(ax + ((cx - ax) * j) / n), Math.round(ay + ((cy - ay) * j) / n), color)
  })
  // Longe, qui pend un peu entre la barre et le licol
  const bit = H([[88, 24]])[0]!
  if (tied) {
    const [ax, ay] = R(...(bit as [number, number])), [bx, by] = tied, sag = 5 - 3 * bow
    for (let t = 0; t <= 1; t += 0.02) { const x = Math.round(ax + (bx - ax) * t), y = Math.round(ay + (by - ay) * t + sag * 4 * t * (1 - t)); s.px(x, y, tone('rope', x % 3 ? 1 : 0)).px(x, y + 1, tone('rope', 2)) }
    if (!o.saddle) { const strap = tone('leather', 1); line(H([[88.6, 16], [86, 23.6]]), strap); line(H([[80.4, 9], [82, 16], [86.4, 21.6]]), strap) }
  }
  const tack = o.saddle
  if (!tack) return s
  const leather = rampOf(tack.leather)
  // Sangle, couverture rayée
  s.limb(T([[52, 44], [52.6, 55.4]]), 0.9, tack.leather, { shade: 0 })
  const blanket = rampOf(tack.blanket), stripe = rampOf(tack.stripe)
  sculpt(s, [V([[34, 31], [44, 32.6], [55, 30], [56.6, 37], [56, 45], [45, 46.6], [34, 45], [33, 38]], 5)], (_, y) => {
    const v = (y - Y(38)) / k
    return (v > 1 && v < 2.6) || (v > 4.6 && v < 6.6) ? stripe : blanket
  })
  // Selle : quartier, étrivière, étrier, siège creusé entre troussequin et pommeau
  sculpt(s, [V([[42, 34], [51, 34], [52, 42], [49.6, 46], [44, 45.4], [42, 41]], 4)], leather)
  s.limb(T([[47, 42], [47.6, 52]]), 0.8, tack.leather, { shade: 0 })
  { const [x, y] = R(47.6, 52); s.stamp(x - 2, y, ['.kkk.', 'klmmk', 'kl.mk', 'kdddk', 'kkkkk'], keys(tack.metal)) }
  sculpt(s, [V([[35.6, 26], [38, 25], [40.4, 28.6], [44, 30.6], [48.6, 29.6], [51, 25.4], [53, 24], [54.6, 26], [54.4, 32], [51, 36], [40, 36], [36, 33]], 4)], leather)
  { const [x, y] = R(52.6, 23); s.stamp(x - 1, y - 1, ['kkkk', 'klmk', '.kk.'], keys(tack.leather)) }
  for (const [x, y] of [[38.6, 32.4], [52, 31.6]]) s.stamp(...R(x!, y!), ['lm', 'md'], keys(tack.metal))
  // Couchage roulé et sacoche
  if (tack.roll) {
    sculpt(s, [V([[29, 33], [36, 33], [37, 42], [35, 45], [29.6, 45], [28, 41]], 3)], leather)
    s.rect(R(29.4, 37)[0], R(29.4, 37)[1], Math.round(6.6 * k), 1, leather[4]).px(R(32.6, 38)[0], R(32.6, 38.2)[1], tone(tack.metal, 0)).px(R(32.6, 38)[0], R(32.6, 39.3)[1], tone(tack.metal, 1))
    const [x, y] = R(32.4, 28.4)
    s.disc(x, y, 3.8, 3.5, tack.roll, { shade: 1 }).stamp(x - 1, y - 1, ['dd.', 'd.d', '.dd'], keys(tack.roll))
  }
  // Bride et rênes
  const strap = level === 4 ? tone('leather', 0) : tone('dark', 1)
  line(H([[90.6, 17], [87.4, 24.4]]), strap); line(H([[80.4, 8.6], [82, 16], [88.4, 22]]), strap); if (!tied) line([bit, [80, 32], [68, 33], [54, 26]], strap)
  { const [x, y] = R(...(H([[88, 23]])[0] as [number, number])); s.stamp(x, y, ['lm', 'md'], keys(tack.metal)) }
  if (level === 5) for (const [x, y] of [[71, 40], [68.6, 43.6], [65.4, 46]]) s.stamp(...R(x!, y!), ['lm', 'md'], keys('gold'))
  return s
}

/** Le cheval au galop (GDD §9.12), en six images. La selle est au milieu ; le cavalier est posé par-dessus. */
export const GALLOP = { width: 128, height: 100, frames: 6, zoom: 1.22 } as const
export const gallopCanvas = (level: number, frame: number): Canvas => drawHorse(new Sheet(GALLOP.width, GALLOP.height), level, { gallop: frame / GALLOP.frames, zoom: GALLOP.zoom, tail: 7 })

/** Poste d'attache : le cheval, sa barre et son abreuvoir (GDD §14.3), tourné vers la gauche. Le sol est à deux pixels du bas. */
export const HITCH = { width: 122, height: 78 } as const
export const HITCH_POSES = {
  stand: {}, ear: { ear: true }, tailBack: { tail: 5 }, tailFront: { tail: -4 },
  bow1: { bow: 0.3 }, bow2: { bow: 0.68 }, drink: { bow: 1 }, sip: { bow: 0.96, ear: true },
} as const satisfies Record<string, Pose>
export type HitchPose = keyof typeof HITCH_POSES

/** Au niveau 0, la barre et l'abreuvoir attendent leur cheval. */
export function hitchCanvas(level: number, name: HitchPose): Canvas {
  const s = new Sheet(HITCH.width, HITCH.height), G = HITCH.height - 2, pose: Pose = HITCH_POSES[name]
  s.sun = -1
  const iron: Material = level === 5 ? 'gold' : 'steel', wood = rampOf('wood'), old = rampOf('worn')
  // Ombres au sol
  const shade = (cx: number, rx: number) => { for (let y = G - 3; y < HITCH.height; y++) for (let x = 0; x < s.width; x++) if (((x - cx) / rx) ** 2 + ((y - G + 1) / 2.6) ** 2 <= 1) s.px(x, y, '#a8703f') }
  if (level > 0) shade(44, 40)
  shade(96, 24)
  // Barre d'attache : deux poteaux usés et une traverse ronde
  for (const x of [76, 113]) {
    sculpt(s, [[[[x - 2.6, G - 40], [x + 2.6, G - 40.6], [x + 2.8, G - 1], [x - 2.8, G - 1]], 3]], old, { fur: [0.35, 1.5] })
    s.rect(x - 3, G - 31, 7, 1, tone('rope', 2)).rect(x - 3, G - 32, 7, 1, tone('rope', 0))
  }
  sculpt(s, [[[[69, G - 36.6], [119, G - 37], [120, G - 34.6], [119, G - 32], [69, G - 31.6], [68, G - 34]], 2.6]], wood, { fur: [0.35, 0] })
  // Fond de l'abreuvoir et eau
  s.rect(73, G - 21, 42, 1, INK).rect(73, G - 20, 42, 2, wood[4]).rect(73, G - 18, 42, 5, '#3f7f9c').rect(73, G - 18, 42, 1, '#2c5c78')
  for (const [x, w] of [[92, 9], [102, 8], [97, 6], [107, 6]] as const) s.rect(x, G - (x % 2 ? 15 : 16), w, 1, '#8fd0de')
  const knot: Point = [103, G - 34]
  if (level > 0) drawHorse(s, level, { ...pose, tied: knot })
  // Rides autour du museau
  if (pose.bow && pose.bow > 0.9) for (const r of name === 'sip' ? [7, 12] : [5, 9]) for (const side of [-1, 1]) s.rect(DRINK.x + side * r - 1, G - 15, 3, 1, '#d8f4f4')
  // Nœud de la longe
  if (level > 0) s.stamp(knot[0] - 2, knot[1] - 3, ['.kkk.', 'klmdk', 'klmdk', 'klmdk', 'klmdk', '.kmk.', '.kdk.', '..k..'], keys('rope'))
  // Devant de l'abreuvoir : planches cerclées de fer, un peu d'eau qui goutte
  sculpt(s, [[[[72, G - 14], [116, G - 14], [114.6, G - 1], [73.4, G - 1]], 2.4]], (_, y) => (y === G - 7 ? [wood[4], wood[4], wood[4], wood[5], wood[5], wood[5]] : wood), { fur: [0.4, 0] })
  s.rect(72, G - 14, 44, 1, wood[0]).rect(72, G - 13, 44, 1, wood[1]).rect(72, G - 15, 44, 1, INK)
  for (const x of [79, 107]) s.rect(x, G - 14, 3, 13, tone(iron, 1)).rect(x, G - 14, 1, 13, tone(iron, 0)).rect(x + 3, G - 14, 1, 13, tone(iron, 2)).px(x + 1, G - 11, INK).px(x + 1, G - 4, INK)
  if (pose.bow && pose.bow > 0.9) s.px(DRINK.x + 3, G - 11, '#8fd0de').px(DRINK.x + 3, G - 10, '#3f7f9c')
  return s.flipped()
}
