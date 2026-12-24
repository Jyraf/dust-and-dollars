/** Le repaire des bandits (GDD §9.12) : un canyon en cul-de-sac, loin de la ville. Ce qui l'habite, posé sur la roche et le sable. */
import { hash, INK, type Canvas } from '../sprites/canvas'
import { Sheet, tone } from '../sprites/sheet'

const DARK = '#1c0f10', FIRE = '#ffc23a', CORE = '#fffbe0'
const SKULL = ['..kkkkkkk..', '.kwwwwwwwk.', 'kwwwwwwwwsk', 'kwkkwwkkwsk', 'kwkkwwkkwsk', 'kwwwkkwwwsk', '.kwwwwwwsk.', '..kwkwkwk..', '..kwkwkwk..', '...kkkkk...']

/** Grotte habitée : bouche sombre, étais de bois, lueur au fond. */
function cave(s: Sheet, x: number, floor: number, w: number, h: number, lit: boolean) {
  const inside = (k: number) => (px: number, py: number) => py <= floor && ((px - x) / (w / 2 + k)) ** 2 + (Math.max(0, floor - h * 0.45 - py) / (h * 0.55 + k)) ** 2 < 1
  s.shape(inside(2.5), 'rust', { shade: 0 }).shape(inside(0), 'dark', { shade: 0, ink: false })
  for (let py = floor - h; py <= floor; py++) for (let px = x - w; px < x + w; px++) if (inside(0)(px, py)) {
    const d = Math.hypot((px - x) / w, (py - floor + 3) / h)
    s.px(px, py, lit && d < 0.24 ? '#8a4a22' : lit && d < 0.4 && (px + py) % 2 ? '#5a2c1a' : DARK)
  }
  for (const d of [-1, 1]) s.limb([[x + d * (w / 2 - 1), floor], [x + d * (w / 2 - 2), floor - h * 0.62]], 1.6, 'wood', { shade: 1 })
  s.limb([[x - w / 2 - 2, floor - h * 0.62], [x + w / 2 + 2, floor - h * 0.62 - 1]], 1.8, 'brown', { shade: 1 })
}
function lantern(s: Sheet, x: number, y: number) {
  s.px(x + 1, y - 2, INK).px(x + 1, y - 1, INK).rect(x - 1, y, 5, 7, INK).rect(x, y + 1, 3, 5, FIRE).rect(x + 1, y + 2, 1, 2, CORE)
}
/** Passerelle accrochée à la paroi, sur ses jambes de force. */
function ledge(s: Sheet, x0: number, x1: number, y: number) {
  for (let x = x0 + 5; x < x1; x += 16) s.limb([[x, y + 2], [x + 6, y + 11]], 1.2, 'brown', { shade: 0 })
  s.spans([[y, x0, x1], [y + 3, x0, x1]], 'wood', { shade: 1 })
  for (let x = x0 + 3; x < x1; x += 6) s.px(x, y + 1, INK)
}
function ladder(s: Sheet, x: number, top: number, foot: number) {
  for (const d of [0, 7]) s.limb([[x + d, top], [x + d, foot]], 0.9, 'wood', { shade: 0 })
  for (let y = top + 3; y < foot; y += 5) s.rect(x, y, 8, 2, tone('wood', 0)).rect(x, y + 2, 8, 1, INK)
}
function tent(s: Sheet, x: number, foot: number, w: number, h: number) {
  s.shape((px, py) => py <= foot && py > foot - h && Math.abs(px - x) < ((py - foot + h) / h) * (w / 2) + 1, 'cream', { shade: 3 })
  s.shape((px, py) => py <= foot && py > foot - h * 0.72 && Math.abs(px - x + 2) < ((py - foot + h * 0.72) / h) * 7, 'dark', { shade: 0 })
  s.stamp(x + Math.round(w * 0.18), foot - 7, ['rrrr', 'rrrr', 'rrrr'], { r: tone('suede', 1) })
  s.px(x, foot - h - 1, INK).px(x, foot - h - 2, tone('wood', 1)).px(x, foot - h - 3, INK)
}
function rock(s: Sheet, x: number, foot: number, w: number, h: number) {
  s.shape((px, py) => py <= foot && ((px - x) / (w / 2)) ** 2 + ((py - foot) / h) ** 2 < 0.86 + hash(px >> 2, py >> 2, x) * 0.2, 'rust', { shade: Math.round(w / 6) })
  for (let n = 0; n < w / 4; n++) { const px = x + Math.round((hash(n, x) - 0.5) * w * 0.6), py = foot - Math.round(hash(n, x, 3) * h * 0.6); s.px(px, py, tone('rust', 2)).px(px + 1, py + 1, tone('rust', 2)) }
}

export function hideoutCanvas(width: number, height: number, horizon: number): Canvas {
  const s = new Sheet(width, height)
  // Paroi de droite, derrière l'ennemi : trois étages de grottes
  cave(s, 306, 58, 26, 26, true)
  cave(s, 352, 62, 22, 22, false)
  cave(s, 444, 58, 28, 26, true)
  cave(s, 392, 108, 30, 28, true)
  ledge(s, 286, 374, 59)
  ledge(s, 422, 470, 59)
  ledge(s, 368, 420, 109)
  ladder(s, 410, 63, 108)
  ladder(s, 330, 62, horizon)
  lantern(s, 330, 36)
  lantern(s, 468, 40)
  lantern(s, 415, 88)
  // Crâne peint à la chaux sur la falaise
  s.stamp(376, 32, SKULL.flatMap((r) => { const wide = [...r].map((c) => c + c).join(''); return [wide, wide] }), { w: '#ecd8b4', s: '#d2ad86', k: '#5a2a22' })
  // Paroi de gauche : l'entrée principale, et un guetteur au-dessus
  cave(s, 62, horizon + 3, 42, 42, true)
  cave(s, 30, 74, 24, 24, true)
  ledge(s, 10, 92, 75)
  ladder(s, 84, 78, horizon + 2)
  lantern(s, 38, horizon - 36)
  lantern(s, 88, horizon - 36)
  s.stamp(66, 57, ['..kkkk...', 'kkhhhhkk.', '..kffk...', '.krrrrk..', 'kbbbbbbkk', 'kbbbbkgggggg', '.kbbbk...', '.kbbbk...', '.kdkdk...', '.kdkdk...', '.kdkdk...', '.kkkkk...', '.k.k.k...', '.k.k.k...', '.kk.kk...', '.kk.kk...', '.kk.kk...', '.kk.kk...'], { k: INK, h: tone('brown', 1), f: '#d9a074', r: tone('red', 1), b: tone('slate', 1), g: '#5a5560', d: tone('denim', 1) })
  // Pont de corde au-dessus du passage
  const sag = (x: number) => 60 + Math.round(Math.sin(((x - 92) / 194) * Math.PI) * 15)
  for (let x = 92; x <= 286; x++) {
    s.px(x, sag(x) - 9, INK).px(x, sag(x) - 8, tone('rope', 1))
    if (x % 9 === 0) for (let y = sag(x) - 8; y < sag(x); y++) s.px(x, y, tone('rope', 2))
    s.px(x, sag(x), INK).px(x, sag(x) + 1, tone(x % 5 ? 'wood' : 'brown', x % 5 ? 1 : 2)).px(x, sag(x) + 2, tone(x % 5 ? 'wood' : 'brown', 2)).px(x, sag(x) + 3, INK)
  }
  // Le camp, au fond du passage
  tent(s, 142, horizon + 14, 40, 27)
  tent(s, 232, horizon + 7, 30, 20)
  rock(s, 108, horizon + 8, 24, 13)
  rock(s, 262, horizon + 12, 30, 17)
  // Feu de camp
  for (const d of [-1, 1]) s.limb([[190 - d * 8, horizon + 20], [190 + d * 7, horizon + 15]], 1.8, 'brown', { shade: 0 })
  s.stamp(184, horizon + 3, ['.....o......', '....oo......', '....oyo.....', '..o.oyyo....', '..ooyyyo.o..', '.ooyywyyoo..', '.oyywwyyyo..', '.oyywwwyyo..', '..oyywyyo...', '...ooooo....'], { o: '#f0752a', y: FIRE, w: CORE })
  for (const [x, y] of [[176, 21], [182, 24], [190, 25], [198, 24], [204, 21]] as const) s.disc(x, horizon + y, 3, 2.2, 'slate', { shade: 1 })
  // Premier plan : pancarte, rochers, crâne de vache
  s.limb([[26, 214], [27, 186]], 2, 'wood', { shade: 1 })
  s.shape((x, y) => x > 4 && x < 52 && Math.abs(y - 190 + (x - 28) * 0.07) < 8, 'straw', { shade: 2 })
  s.stamp(22, 184, ['.kkkkkkk.', 'kkkkkkkkk', 'k..kkk..k', 'k..kkk..k', 'kkkk.kkkk', '.kkkkkkk.', '..k.k.k..', '..k.k.k..'], { k: '#5a1c18' })
  rock(s, 14, 232, 40, 20)
  rock(s, 496, 240, 60, 34)
  rock(s, 474, 306, 34, 15)
  s.stamp(12, 268, ['kk...........kk', 'kwk.........kwk', '.kwwkkkkkkkwwk.', '..kkwwwwwwwkk..', '...kwkkwkkwk...', '...kwkkwkkwk...', '....kwwwwwk....', '....kwwwwsk....', '.....kwwsk.....', '.....kwksk.....', '......kkk......'], { k: INK, w: '#fff0d6', s: '#cbb08c' })
  return s
}
/** Ce qui éclaire la nuit. */
export const HIDEOUT_LIGHTS: ReadonlySet<string> = new Set([FIRE, CORE])
