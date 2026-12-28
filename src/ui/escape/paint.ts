import { hash, INK, type Canvas } from '../../assets/sprites/canvas'
import { original } from '../../assets/sprites/PixelSprite'
import { Sheet, tone, type Material } from '../../assets/sprites/sheet'
import { KNOT_BOARD, type Point } from '../../core/escape/knots'

/** Dessins des mini-jeux de libération (GDD §6.8), sur une petite toile de pixels agrandie. */
export const [BOARD_W, BOARD_H] = [KNOT_BOARD.w, KNOT_BOARD.h]
/** Agrandie d'avance, puis réduite par le navigateur : des pixels nets à toutes les tailles, comme les autres dessins. */
export const BOARD_ZOOM = 4
type Ctx = CanvasRenderingContext2D
const cache = new Map<string, Canvas>()
const once = (key: string, make: () => Canvas): Canvas => {
  const known = cache.get(key) ?? make()
  cache.set(key, known)
  return known
}
export const stampOn = (ctx: Ctx, canvas: Canvas, x: number, y: number) => ctx.drawImage(original(canvas), Math.round(x), Math.round(y))
export const dot = (ctx: Ctx, x: number, y: number, size: number, color: string) => {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size)
}

/** Une corde torsadée le long d'un tracé : contour, corps, puis torons. `tint` : ses trois teintes, claire, moyenne, sombre. */
export function ropeOn(ctx: Ctx, path: readonly Point[], tint: Material, from = 0, to = path.length): void {
  for (let i = from; i < to; i++) dot(ctx, path[i]!.x, path[i]!.y, 6, INK)
  for (let i = from; i < to; i++) dot(ctx, path[i]!.x, path[i]!.y, 4, tone(tint, i % 5 < 2 ? 2 : 1))
  for (let i = from; i < to; i++) if (i % 5 === 3) dot(ctx, path[i]!.x - 0.5, path[i]!.y - 0.5, 2, tone(tint, 0))
}
/** Un point par pixel entre deux bouts ; `sag` : la corde pend un peu. */
export function line(a: Point, b: Point, sag = 0): Point[] {
  const steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y)))
  return Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + sag * 4 * t * (1 - t) } })
}

const planks = (dark: Material, tall: number) => (s: Sheet): Sheet => {
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    const plank = Math.floor(y / tall), seam = y % tall === 0, joint = (x + plank * 61) % 97 === 0
    const grain = hash(Math.floor(x / 9), y, plank) > 0.78
    s.px(x, y, seam || joint ? INK : tone(dark, y % tall === 1 ? 0 : grain || y % tall === tall - 1 ? 2 : 1))
  }
  return s
}
/** Planches d'une grange, pour les nœuds. */
export const barn = () => once('barn', () => planks('dark', 17)(new Sheet(BOARD_W, BOARD_H)))
/** Un nœud à saisir : gros comme un doigt ; plus clair quand on le tient. */
export const knob = (held: boolean) => once(`knob${held}`, () => new Sheet(17, 17).disc(8, 8, 6.6, 6.6, held ? 'gold' : 'rope', { shade: 3 }).stamp(4, 5, ['.ddd..dd.', 'd..ddd..d', '..d...d..', '.d.ddd.d.', 'd..d.d..d', '...ddd...'], { d: tone(held ? 'gold' : 'rope', 2) }))

const iron = (s: Sheet, x: number, y: number, w: number, h: number, coat: Material = 'slate') => s.shape((i, j) => i >= x && i < x + w && j >= y && j < y + h, coat, { shade: 3 })
const rivet = (s: Sheet, x: number, y: number) => s.disc(x, y, 1.8, 1.8, 'steel', { shade: 1 })

/** La serrure, ouverte sur le côté : quatre puits, un trou de serrure. */
export const LOCK_AT = { left: 42, step: 30, top: 17, bottom: 96 } as const
export const PIN_H = 20
export const lockPlate = () => once('lock', () => {
  const s = planks('dark', 17)(new Sheet(BOARD_W, BOARD_H))
  iron(s, 12, 8, 152, 116, 'bronze')
  for (const x of [18, 157]) for (const y of [14, 117]) rivet(s, x, y)
  for (let i = 0; i < 4; i++) {
    const x = LOCK_AT.left + i * LOCK_AT.step
    s.rect(x - 7, LOCK_AT.top - 3, 16, LOCK_AT.bottom - LOCK_AT.top + 6, INK).rect(x - 6, LOCK_AT.top - 2, 14, LOCK_AT.bottom - LOCK_AT.top + 4, '#1a0f14')
  }
  // Le canal où passe le crochet
  return s.rect(0, 99, 160, 17, INK).rect(0, 100, 159, 15, '#1a0f14')
})
export const pinArt = (set: boolean) => once(`pin${set}`, () => new Sheet(12, PIN_H).spans([[1, 1, 10], [15, 1, 10], [18, 4, 7]], set ? 'gold' : 'steel', { shade: 3 }))

/** La porte du coffre, sans sa molette. */
export const DIAL = { x: 68, y: 73, r: 48 } as const
export const vault = () => once('vault', () => {
  const s = iron(new Sheet(BOARD_W, BOARD_H), 1, 1, BOARD_W - 2, BOARD_H - 2, 'slate')
  s.shape((x, y) => x >= 9 && x < BOARD_W - 9 && y >= 9 && y < BOARD_H - 9, 'slate', { shade: 1 })
  for (const x of [6, BOARD_W - 7]) for (let y = 14; y < BOARD_H; y += 27) rivet(s, x, y)
  s.disc(DIAL.x, DIAL.y, DIAL.r + 6, DIAL.r + 6, 'steel', { shade: 4 })
  // Le repère, en haut
  return s.stamp(DIAL.x - 4, DIAL.y - DIAL.r - 10, ['kkkkkkkkk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'], { k: INK, r: tone('red', 0) })
})
export const dialFace = () => once('dial', () => new Sheet(DIAL.r * 2 + 1, DIAL.r * 2 + 1).disc(DIAL.r, DIAL.r, DIAL.r - 1.5, DIAL.r - 1.5, 'black', { shade: 4 }).disc(DIAL.r, DIAL.r, DIAL.r - 12, DIAL.r - 12, 'slate', { shade: 3 }))
/** Derrière la porte : des étagères et des sacs. */
export const vaultInside = () => once('inside', () => {
  const s = new Sheet(BOARD_W, BOARD_H).rect(0, 0, BOARD_W, BOARD_H, '#1a1018')
  for (const y of [44, 88, 130]) s.rect(0, y, BOARD_W, 4, tone('slate', 1)).rect(0, y + 3, BOARD_W, 1, INK)
  for (const [x, y] of [[40, 34], [64, 35], [140, 34], [52, 78], [128, 79], [152, 77], [34, 120], [150, 121]] as const) s.disc(x, y, 10, 9, 'tan', { shade: 3 }).stamp(x - 2, y - 3, ['.d.', 'dd.', '.dd', 'dd.', '.d.'], { d: tone('green', 2) })
  for (const [x, y] of [[88, 40], [100, 40], [94, 35], [76, 84], [88, 84], [82, 79], [100, 126], [112, 126], [106, 121]] as const) s.shape((i, j) => i >= x && i < x + 11 && j >= y && j < y + 5, 'gold', { shade: 2 })
  return s
})
export const lamp = (on: boolean) => once(`lamp${on}`, () => new Sheet(18, 18).disc(8.5, 8.5, 7.5, 7.5, on ? 'gold' : 'dark', { shade: 3 }).rect(5, 4, 3, 2, on ? '#ffffff' : tone('dark', 0)))
export const meter = () => once('needle', () => iron(new Sheet(33, 32), 1, 1, 31, 30, 'bronze').rect(3, 3, 27, 23, INK).rect(4, 4, 25, 21, tone('paper', 0)).rect(23, 6, 5, 7, tone('red', 0)))

/** Le sol de la mine, les départs à gauche, les arrivées à droite. */
export const FUSE_AT = { left: 32, right: 146, top: 22, step: 40 } as const
export const laneY = (lane: number) => FUSE_AT.top + lane * FUSE_AT.step
export const mineFloor = () => once('mine', () => {
  const s = new Sheet(BOARD_W, BOARD_H)
  for (let y = 0; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) s.px(x, y, hash(x >> 1, y >> 1, 5) > 0.93 ? '#8a5a3a' : hash(x >> 2, y >> 1, 9) > 0.9 ? '#573222' : '#6b4028')
  return s
})
const bundle = () => new Sheet(26, 26).stamp(2, 3, ['..kkkkkkkkkkkkkkk...', '.klllllllllllllldk..', '.kmmmmmmmmmmmmmmdk..', '.kddddddddddddddddk.', '.kkkkkkkkkkkkkkkkkk.', 'klllllllllllllllldk.', 'kmmmmmmmmmmmmmmmmdk.', 'kddddddddddddddddddk', '.kkkkkkkkkkkkkkkkkk.', '.klllllllllllllldk..', '.kmmmmmmmmmmmmmmdk..', '.kddddddddddddddk...', '..kkkkkkkkkkkkkk....'].flatMap((r) => [r]), { k: INK, l: tone('red', 0), m: tone('red'), d: tone('red', 2) }).rect(8, 4, 3, 12, tone('rope')).rect(15, 4, 3, 12, tone('rope'))
const can = () => new Sheet(26, 26).spans([[4, 6, 18], [18, 6, 18]], 'steel', { shade: 3 }).spans([[7, 6, 18], [14, 6, 18]], 'green', { shade: 3 }).rect(9, 9, 7, 2, tone('cream', 0))
const boot = () => new Sheet(26, 26).spans([[3, 5, 13], [13, 5, 13], [16, 5, 20], [19, 5, 21]], 'leather', { shade: 3 }).rect(6, 5, 6, 1, tone('leather', 0))
/** Au bout de chaque mèche : la dynamite, ou n'importe quoi. */
export const fuseEnd = (lane: number, goal: number) => { const what = (lane - goal + 3) % 3; return once(`end${what}`, [bundle, can, boot][what]!) }
/** Le bout à couper, numéroté, avec ses ciseaux. */
const DIGITS = [['.k.', 'kk.', '.k.', '.k.', 'kkk'], ['kk.', '..k', '.k.', 'k..', 'kkk'], ['kk.', '..k', '.k.', '..k', 'kk.']]
export const cutter = (lane: number, hot: boolean) => once(`cut${lane}${hot}`, () => new Sheet(28, 22).shape((x, y) => x >= 1 && x <= 26 && y >= 1 && y <= 20, hot ? 'gold' : 'paper', { shade: 2 }).stamp(4, 8, DIGITS[lane]!, { k: INK }).stamp(10, 5, ['.kk......k.', 'k..k...kkk.', 'k..kkkkkk..', '.kkkkkk....', '...kkk.....', '.kkkkkk....', 'k..kkkkkk..', 'k..k...kkk.', '.kk......k.'], { k: INK }))
