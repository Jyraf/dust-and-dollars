/** Les passants vus de profil, tournés vers la droite, avec une vraie marche en huit images ; et les bêtes de la rue (GDD §14.3). */
import { Canvas, INK } from '../sprites/canvas'
import { strip } from '../sprites/puppet'
import { keys, Sheet, tone, type Material } from '../sprites/sheet'

interface WalkerArt {
  coat: Material
  sleeve?: Material
  pants: Material
  boots: Material
  hair: Material
  skin?: Material
  /** Robe longue : on ne voit que le bout des bottines. */
  dress?: boolean
  long?: boolean
  apron?: Material
  bun?: boolean
  braid?: boolean
  beard?: Material
  hat?: { kind: 'cowboy' | 'bowler' | 'top' | 'bonnet' | 'cap'; felt: Material; band: Material }
  /** Foulard sur le nez : un bandit. */
  mask?: Material
  hold?: 'parasol' | 'basket' | 'cane' | 'sack' | 'guitar' | 'pick'
  /** Plus petit que les autres. */
  child?: boolean
}
export const WALKERS = {
  cowboy: { coat: 'olive', sleeve: 'cream', pants: 'brown', boots: 'dark', hair: 'hair', hat: { kind: 'cowboy', felt: 'felt', band: 'dark' } },
  lady: { coat: 'pink', pants: 'pink', boots: 'dark', hair: 'blond', dress: true, bun: true, hold: 'parasol' },
  shopper: { coat: 'blue', pants: 'blue', boots: 'dark', hair: 'hair', dress: true, apron: 'cream', hat: { kind: 'bonnet', felt: 'cream', band: 'blue' }, hold: 'basket' },
  gentleman: { coat: 'navy', pants: 'slate', boots: 'dark', hair: 'black', long: true, hat: { kind: 'top', felt: 'black', band: 'red' }, hold: 'cane' },
  miner: { coat: 'red', pants: 'denim', boots: 'brown', hair: 'silver', beard: 'silver', hat: { kind: 'cowboy', felt: 'worn', band: 'gold' }, hold: 'pick' },
  porter: { coat: 'cream', pants: 'rags', boots: 'brown', hair: 'black', skin: 'ebony', hat: { kind: 'bowler', felt: 'brown', band: 'dark' }, hold: 'sack' },
  player: { coat: 'purple', sleeve: 'white', pants: 'slate', boots: 'leather', hair: 'ginger', skin: 'tawny', beard: 'ginger', hat: { kind: 'cowboy', felt: 'black', band: 'red' }, hold: 'guitar' },
  boy: { coat: 'orange', pants: 'denim', boots: 'brown', hair: 'ginger', child: true, hat: { kind: 'cap', felt: 'slate', band: 'dark' } },
  outlaw: { coat: 'slate', sleeve: 'slate', pants: 'brown', boots: 'dark', hair: 'black', long: true, mask: 'red', hat: { kind: 'cowboy', felt: 'black', band: 'red' } },
  girl: { coat: 'green', pants: 'green', boots: 'dark', hair: 'blond', dress: true, braid: true, child: true },
} as const satisfies Record<string, WalkerArt>
export type WalkerId = keyof typeof WALKERS

const FRAMES = 8, WIDTH = 34, HEIGHT = 56, FEET = 53, HIP = 36
type Leg = { knee: [number, number]; foot: [number, number]; toe: number }

/** Une jambe à l'instant `p` du pas (0 à 1) : la cuisse balance, le genou plie quand le pied revient. */
function leg(p: number, x: number, still: boolean): Leg {
  const swing = still ? 0 : Math.sin(p * Math.PI * 2) * 0.52, bend = still ? 0 : Math.max(0, Math.cos(p * Math.PI * 2)) * 0.95
  const knee: [number, number] = [x + Math.sin(swing) * 8, HIP + Math.cos(swing) * 8]
  return { knee, foot: [knee[0] + Math.sin(swing - bend) * 7.4, knee[1] + Math.cos(swing - bend) * 7.4], toe: bend > 0.5 ? 1 : 0 }
}

/** `step` : image de la marche, ou -1 debout. `wave` : le bras levé, pour saluer. */
function walker(o: WalkerArt, step: number, wave = 0): Canvas {
  const s = new Sheet(WIDTH, HEIGHT), still = step < 0, p = still ? 0 : step / FRAMES
  const near = leg(p, 15, still), far = leg(p + 0.5, 16, still), skin = o.skin ?? 'skin', sleeve = o.sleeve ?? o.coat
  // Le corps monte et descend pour que le pied le plus bas touche toujours le sol
  const drop = Math.round(FEET - 1 - Math.max(near.foot[1], far.foot[1])), hip = HIP + drop, top = hip - 14
  const boot = ({ foot: [x, y], toe }: Leg, dark: boolean) => s.limb([[x, y + drop - 1], [x + 2.6, y + drop + toe]], 1.5, dark ? 'dark' : o.boots, { shade: 1 })
  const limb = (l: Leg, dark: boolean) => {
    if (!o.dress) s.limb([[dark ? 16 : 15, hip], [l.knee[0], l.knee[1] + drop], [l.foot[0], l.foot[1] + drop - 1.5]], dark ? 1.9 : 2.2, o.pants, { shade: dark ? 3 : 1 })
    boot(l, dark)
  }
  const swing = still ? 0 : Math.sin(p * Math.PI * 2) * 5
  const arm = (dx: number, dark: boolean) => {
    const hand: [number, number] = [15.5 + dx, top + 13 - Math.abs(dx) * 0.25]
    s.limb([[15.5, top + 3], [15 + dx * 0.4, top + 8], hand], 1.5, sleeve, { shade: dark ? 3 : 1 }).disc(hand[0], hand[1] + 1, 1.3, 1.3, skin, { shade: dark ? 2 : 1 })
    return hand
  }
  // Bras et jambe du fond d'abord
  if (!o.hold || o.hold === 'cane' || o.hold === 'basket') arm(swing, true)
  limb(far, true)
  if (o.long) s.spans([[hip - 2, 12, 19], [hip + 7, 10 - Math.round(Math.abs(swing) / 3), 18]], o.coat, { shade: 2 })
  limb(near, false)
  if (o.dress) {
    const sway = Math.round(swing / 3)
    s.spans([[hip - 3, 12, 19], [hip + 3, 10, 21], [FEET - 3, 7 + sway, 24 + sway]], o.pants, { shade: 3 })
    for (const x of [12, 16, 20]) for (let y = hip + 5; y < FEET - 3; y++) s.px(x + Math.round((sway * (y - hip)) / 14), y, tone(o.pants, 2))
    if (o.apron) s.spans([[hip - 2, 17, 20], [FEET - 7, 18 + sway, 23 + sway]], o.apron, { shade: 1 })
  }
  // Buste, tête
  s.spans([[top, 13, 18], [top + 3, 12, 20], [hip - 2, 13, 19], [hip, 12, 19]], o.coat, { shade: 2 })
  if (!o.dress) s.rect(13, hip - 1, 6, 1, tone('dark', 1)).px(18, hip - 1, tone('gold', 0))
  s.rect(15, top - 2, 4, 3, tone(skin, 2))
  const y = top - 11
  s.spans([[y + 1, 13, 19], [y + 4, 12, 20], [y + 8, 13, 20], [y + 9, 15, 19]], skin, { shade: 1 }).px(21, y + 5, tone(skin, 0)).px(22, y + 5, INK).px(21, y + 6, INK).px(19, y + 4, INK).px(18, y + 8, tone(skin, 2))
  s.stamp(12, y, ['.lmmmm..', 'lmmmmmm.', 'mmmmm...', 'mmmm....', 'mmm.....', 'mmd.....', 'dm......'], keys(o.hair))
  if (o.bun) s.disc(11, y + 1, 2.6, 2.4, o.hair, { shade: 1 })
  if (o.braid) s.limb([[12, y + 5], [10 - swing / 4, y + 14]], 1.2, o.hair, { shade: 1 }).rect(Math.round(9 - swing / 4), y + 15, 3, 1, tone('red', 0))
  if (o.beard) s.spans([[y + 7, 16, 21], [y + 10, 16, 21], [y + 13, 18, 20]], o.beard, { shade: 1 })
  if (o.mask) s.spans([[y + 6, 13, 21], [y + 8, 13, 21], [y + 11, 16, 20]], o.mask, { shade: 1 }).limb([[12, y + 7], [8 - swing / 3, y + 9]], 0.9, o.mask, { shade: 0 })
  if (o.hat) {
    const { kind, felt, band } = o.hat
    if (kind === 'bonnet') s.spans([[y - 1, 13, 18], [y + 3, 10, 18], [y + 7, 11, 14]], felt, { shade: 1 }).rect(17, y, 2, 4, tone(band, 1))
    else if (kind === 'cap') s.spans([[y - 1, 13, 18], [y + 1, 12, 19]], felt, { shade: 1 }).spans([[y + 2, 18, 23], [y + 2, 18, 23]], felt, { shade: 1 })
    else {
      s.spans(kind === 'top' ? [[y - 6, 13, 19], [y + 1, 13, 19]] : [[y - 3, 14, 18], [y + 1, 13, 19]], felt, { shade: 2 }).rect(13, y + 1, 7, 1, tone(band, 1))
      const wide = kind === 'cowboy' ? 5 : 2
      s.spans([[y + 2, 13 - wide, 19 + wide], [y + 2, 13 - wide, 19 + wide]], felt, { shade: 1 })
      if (kind === 'cowboy') s.px(8, y + 1, tone(felt, 0)).px(24, y + 1, tone(felt, 1))
    }
  }
  // Ce qu'il porte, puis le bras du premier plan
  if (wave) s.limb([[15.5, top + 3], [20, top + 1], [22 + wave, top - 6]], 1.5, sleeve, { shade: 1 }).disc(22 + wave, top - 7, 1.4, 1.4, skin, { shade: 1 })
  else if (o.hold === 'parasol') {
    s.limb([[21, top + 6], [18, y - 6]], 0.6, 'wood', { shade: 0 })
    s.shape((x, j) => j <= y - 3 && ((x - 17) / 12) ** 2 + ((j - y + 3) / 7) ** 2 < 1, 'cream', { shade: 2, tint: (x) => (Math.floor((x + 1) / 4) % 2 ? 'pink' : 'cream') })
    s.limb([[15.5, top + 3], [17, top + 8], [21, top + 6]], 1.5, sleeve, { shade: 1 }).disc(21, top + 6, 1.3, 1.3, skin, { shade: 1 })
  } else if (o.hold === 'sack') {
    s.disc(10, top + 2, 6, 6, 'cream', { shade: 2 }).stamp(7, top + 1, ['.d.d', 'd.d.'], keys('cream'))
    s.limb([[16, top + 4], [19, top + 6], [15, top]], 1.5, sleeve, { shade: 1 }).disc(15, top, 1.3, 1.3, skin, { shade: 1 })
  } else if (o.hold === 'guitar') {
    s.limb([[18, top + 9], [28, top + 3]], 0.8, 'dark', { shade: 0 }).disc(16, top + 10, 4.4, 3.8, 'suede', { shade: 2 }).disc(17, top + 9, 1.2, 1.2, 'dark', { shade: 0 })
    s.limb([[15.5, top + 3], [12, top + 8], [16 + (step % 2), top + 10]], 1.5, sleeve, { shade: 1 }).disc(24, top + 6, 1.3, 1.3, skin, { shade: 1 })
  } else if (o.hold === 'pick') {
    s.limb([[22, top + 9], [8, top - 3]], 0.8, 'wood', { shade: 0 }).stamp(4, top - 7, ['..kkk.', '.klmk.', 'klmk..', 'kmk...', 'kmk...', '.kk...'], keys('steel'))
    s.limb([[15.5, top + 3], [17, top + 8], [21, top + 8]], 1.5, sleeve, { shade: 1 }).disc(21, top + 8, 1.3, 1.3, skin, { shade: 1 })
  } else {
    const [hx, hy] = arm(-swing, false)
    if (o.hold === 'basket') s.spans([[hy + 4, hx - 4, hx + 4], [hy + 8, hx - 3, hx + 3]].map(([a, b, c]) => [Math.round(a!), Math.round(b!), Math.round(c!)] as const), 'rope', { shade: 2 }).stamp(Math.round(hx) - 3, Math.round(hy) + 2, ['rrgg.oo', 'rrggooo'], { r: tone('red'), g: tone('green'), o: tone('orange') })
    if (o.hold === 'cane') s.limb([[hx, hy + 1], [hx + 1 - swing / 2, FEET - 1]], 0.6, 'wood', { shade: 0 })
  }
  return s
}

const drawn = new Map<string, Canvas>()
const cached = (key: string, paint: () => Canvas): Canvas => {
  const known = drawn.get(key) ?? paint()
  drawn.set(key, known)
  return known
}
/** Hauteur d'un passant debout dans sa toile, chapeau compris : le reste est de la marge. */
export const WALKER = { width: WIDTH, height: HEIGHT, body: 45 } as const
export const WALK_FRAMES = FRAMES
/** Les huit images de la marche, côte à côte. */
export const walkStrip = (id: WalkerId): Canvas => cached(`${id}:walk`, () => strip(Array.from({ length: FRAMES }, (_, i) => walker(WALKERS[id], i))))
export const walkerPose = (id: WalkerId, pose: 'stand' | 'wave1' | 'wave2'): Canvas => cached(`${id}:${pose}`, () => walker(WALKERS[id], -1, pose === 'stand' ? 0 : pose === 'wave1' ? 1 : 4))

/** Le chien du village. */
const dog = (pose: 'run' | 'sit', i: number): Canvas => {
  const s = new Sheet(28, 20)
  const face = (x: number, y: number) => s.disc(x, y, 3.4, 3, 'suede', { shade: 1 }).limb([[x + 2, y + 1], [x + 5, y + 1.4]], 1.3, 'cream', { shade: 0 }).px(x + 6, y, INK).px(x + 1, y - 1, INK).limb([[x - 2, y - 2], [x - 3, y + 2]], 1, 'brown', { shade: 0 })
  if (pose === 'sit') {
    s.limb([[7, 16], [3, 15 - i * 2], [2, 12 - i * 3]], 0.9, 'suede', { shade: 0 }).disc(9, 14, 4.4, 4, 'suede', { shade: 2 }).limb([[9, 13], [14, 8]], 3, 'suede', { shade: 1 }).limb([[14, 9], [14, 17]], 1.2, 'cream', { shade: 1 }).rect(8, 17, 4, 1, tone('suede', 2))
    face(16, 5)
    return s
  }
  const p = (i / 4) * Math.PI * 2, up = i % 2
  for (const [x, phase, far] of [[8, Math.PI, 1], [18, 0, 1], [7, 0.6, 0], [17, Math.PI + 0.6, 0]] as const) s.limb([[x, 11 - up], [x + Math.sin(p + phase) * 2, 14], [x + Math.sin(p + phase) * 4, 17 - Math.max(0, Math.cos(p + phase)) * 2]], 1, far ? 'brown' : 'suede', { shade: far ? 2 : 0 })
  s.limb([[6, 9 - up], [2, 5 + up * 2]], 0.9, 'suede', { shade: 0 }).limb([[7, 10 - up], [18, 9 - up]], 3, 'suede', { shade: 2 }).limb([[10, 12 - up], [16, 11 - up]], 1.2, 'cream', { shade: 0, ink: false })
  face(21, 6 - up)
  return s
}
/** Une poule : elle marche, ou picore. */
const hen = (peck: number, step = 0): Canvas => {
  const s = new Sheet(16, 15)
  s.rect(6 + step, 11, 1, 3, tone('orange')).rect(9 - step, 11, 1, 3, tone('orange')).px(7 + step, 13, tone('orange')).px(10 - step, 13, tone('orange'))
  s.limb([[3, 7], [2, 3]], 1, 'white', { shade: 0 }).disc(6.5, 8, 4, 3, 'white', { shade: 2 }).stamp(5, 7, ['dd.d', '.dd.'], keys('white'))
  const [x, y] = ([[11, 4], [12, 7], [13, 11]] as const)[peck]!
  return s.limb([[9, 7], [x, y]], 1.4, 'white', { shade: 0 }).px(x, y - 2, tone('red', 0)).px(x + 1, y - 2, tone('red', 0)).px(x + 1, y, INK).px(x + 2, y + 1, tone('gold', 0)).px(x + 3, y + 1, tone('gold', 1)).px(x + 1, y + 2, tone('red', 1)) as Sheet
}
/** Un oiseau au loin ; la nuit, c'est une chauve-souris. */
const bird = (wing: number): Canvas => new Canvas(13, 9).stamp(0, 0, [
  ['kk.......kk..', '.kkk...kkk...', '..kkkkkkk....', '....kkkkkk...', '.....kkk.....'],
  ['.............', '.............', 'kkkkkkkkkkk..', '..kkkkkkkkk..', '.....kkk.....'],
  ['.............', '.............', '....kkkkkk...', '..kkkkkkk....', '.kkk.kkk.kk..', 'kk........k..'],
  ['.............', '.............', 'kkkkkkkkkkk..', '..kkkkkkkkk..', '.....kkk.....'],
][wing]!, { k: '#3a2a34' })

export const BEASTS = {
  dogRun: { frames: 4, ms: 320, draw: () => strip([0, 1, 2, 3].map((i) => dog('run', i))) },
  dogSit: { frames: 2, ms: 360, draw: () => strip([dog('sit', 0), dog('sit', 1)]) },
  henWalk: { frames: 2, ms: 260, draw: () => strip([hen(0, 0), hen(1, 1)]) },
  // Deux coups de bec, puis elle surveille les alentours
  henPeck: { frames: 10, ms: 2400, draw: () => strip([1, 2, 1, 2, 1, 0, 0, 0, 0, 0].map((n) => hen(n))) },
  bird: { frames: 4, ms: 480, draw: () => strip([0, 1, 2, 3].map(bird)) },
} as const
export type BeastId = keyof typeof BEASTS
export const beastStrip = (id: BeastId): Canvas => cached(`beast:${id}`, BEASTS[id].draw)

/** Bulles au-dessus des passants : surprise, chanson, affaire, ennui, coup de cœur. */
const EMOTES = {
  shock: ['..r..', '..r..', '..r..', '.....', '..r..'], song: ['..kkk', '..k.k', '..k.k', 'kkkkk', 'kk.kk'], money: ['.ggg.', 'g.g..', '.ggg.', '..g.g', '.ggg.'], bored: ['.....', '.....', 'k.k.k', '.....', '.....'], heart: ['rr.rr', 'rrrrr', 'rrrrr', '.rrr.', '..r..'],
} as const
export type EmoteId = keyof typeof EMOTES
export const EMOTE_IDS = Object.keys(EMOTES) as EmoteId[]
export const emote = (id: EmoteId): Canvas => cached(`emote:${id}`, () => new Canvas(11, 12)
  .stamp(0, 0, ['.iiiiiiiii.', ...Array<string>(7).fill('iwwwwwwwwwi'), '.iiwwwiiii.', '...iwi.....', '....i......'], { i: INK, w: '#fff6e0' })
  .stamp(3, 2, EMOTES[id], { k: INK, r: tone('red'), g: tone('green') }))
/** Note de musique qui sort du saloon. */
export const note = (): Canvas => cached('note', () => new Canvas(7, 8).stamp(0, 0, ['..kkkkk', '..kyyyk', '..kkkyk', '..k.kyk', 'kkk.kyk', 'kyk.kyk', 'kkkkkyk', '....kkk'], { k: INK, y: tone('gold', 0) }))

/** Drapeau au vent, en pixels de la scène. `dx`, `dy` : du mât au bout du tissu ; `h` : sa hauteur. */
export const FLAG_FRAMES = 6
export function flagStrip(dx: number, dy: number, h: number): Canvas {
  const w = Math.max(3, Math.abs(dx)), pad = 2, high = h + Math.abs(dy) + pad * 2
  return cached(`flag:${dx}:${dy}:${h}`, () => strip(Array.from({ length: FLAG_FRAMES }, (_, f) => {
    const s = new Canvas(w, high)
    for (let i = 0; i < w; i++) {
      const t = i / Math.max(1, w - 1), x = dx < 0 ? w - 1 - i : i, wave = Math.sin(t * 5 - (f / FLAG_FRAMES) * Math.PI * 2)
      const y0 = pad + Math.max(0, -dy) + Math.round(dy * t + wave * 1.5 * Math.min(1, t * 2))
      for (let j = 0; j < h; j++) {
        const white = Math.abs(j - (h - 1) / 2) <= h * 0.13, dark = wave > 0.35, light = wave < -0.55
        s.px(x, y0 + j, i === w - 1 || j === 0 || j === h - 1 ? '#6a1c1c' : white ? (dark ? '#cdbfa6' : '#f6ecd6') : dark ? '#9c2622' : light ? '#e2563f' : '#c8342a')
      }
    }
    return s
  })))
}
