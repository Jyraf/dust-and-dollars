import { Canvas, hash, INK } from './canvas'
import { Sheet, tone, type Material } from './sheet'

/** Le train blindé du siège en coop (GDD §9.12), de profil, tourné vers la droite. Chaque étape décroche un wagon, en commençant par la queue. */
export const TRAIN_HEIGHT = 112
const GROUND = TRAIN_HEIGHT - 1
/** Morceaux du train : place de chacun, largeur du dessin. Le bout droit d'un wagon porte son attelage. */
export const CARS = [{ id: 'caboose', x: 0, width: 116 }, { id: 'cannon', x: 112, width: 116 }, { id: 'safe', x: 224, width: 116 }, { id: 'loco', x: 336, width: 214 }] as const
/** Dessus du train : [début, fin, hauteur]. Le coureur y pose les pieds, un peu derrière le rebord. */
const ROOFS = [[0, 108, 38], [112, 220, 46], [224, 332, 36], [336, 396, 52], [400, 440, 30], [441, 560, 48]] as const
/** Arrêts du coureur à chaque étape, depuis la queue du train : une fois à gauche, une fois à droite. */
export const TRAIN_STOPS = [[22, 132, 52, 166, 84, 198], [20, 130, 48, 164, 82, 200], [18, 128, 52, 156, 86, 192], [18, 116, 48, 142, 84, 184]] as const
export const roofAt = (x: number): number => (ROOFS.find(([, end]) => x <= end) ?? ROOFS[ROOFS.length - 1]!)[2]
/** Haut de la cheminée. */
export const FUNNEL = { x: 336 + 176, y: 8 } as const

const SKULL = ['..kkkkkkk..', '.kwwwwwwwk.', 'kwwwwwwwwsk', 'kwkkwwkkwsk', 'kwkkwwkkwsk', 'kwwwkkwwwsk', '.kwwwwwwsk.', '..kwkwkwk..', '..kwkwkwk..', '...kkkkk...']
const BONE = { k: INK, w: '#fff6e0', s: '#cbb894' }

function wheel(s: Sheet, x: number, r: number, spoke: Material = 'red') {
  const y = GROUND - r
  s.disc(x, y, r, r, 'slate', { shade: 2 }).disc(x, y, r - 2.6, r - 2.6, 'dark', { shade: 0, ink: false })
  for (let a = 0; a < 8; a++) s.limb([[x, y], [x + Math.cos((a * Math.PI) / 4 + 0.2) * (r - 3), y + Math.sin((a * Math.PI) / 4 + 0.2) * (r - 3)]], r > 11 ? 0.9 : 0.6, spoke, { shade: 0, ink: false })
  s.disc(x, y, Math.max(1.8, r * 0.24), Math.max(1.8, r * 0.24), 'gold', { shade: 1 })
}
/** Châssis, deux bogies, et l'attelage à droite. */
function frame(s: Sheet, w: number) {
  s.rect(w, 91, 12, 4, tone('dark', 1)).rect(w, 90, 12, 1, INK).rect(w, 95, 12, 1, INK).rect(w + 5, 88, 3, 10, tone('steel', 2)).rect(w + 5, 87, 3, 1, INK)
  s.spans([[88, 2, w], [94, 2, w]], 'slate', { shade: 1 })
  for (const c of [23, w - 21]) {
    for (const dx of [-11, 11]) wheel(s, c + dx, 9)
    s.spans([[93, c - 16, c + 16], [99, c - 10, c + 10]], 'slate', { shade: 1 })
    for (const dx of [-11, 0, 11]) s.px(c + dx, 96, tone('steel', 0))
  }
}
const rivets = (s: Sheet, x0: number, x1: number, y: number, step = 6) => { for (let x = x0; x <= x1; x += step) s.px(x, y, tone('steel', 0)).px(x + 1, y + 1, INK) }
/** Tôle rivetée, coulures de rouille. */
function plate(s: Sheet, x0: number, y0: number, x1: number, y1: number, material: Material = 'slate') {
  s.spans([[y0, x0, x1], [y1, x0, x1]], material, { shade: 2 })
  rivets(s, x0 + 3, x1 - 3, y0 + 2)
  rivets(s, x0 + 3, x1 - 3, y1 - 3)
  for (let n = 0; n < (x1 - x0) / 7; n++) {
    const x = x0 + 3 + Math.floor(hash(n, x0, 3) * (x1 - x0 - 6)), y = y0 + 4 + Math.floor(hash(n, y0, 4) * 6)
    for (let j = 0; j < 3 + hash(n, x0) * 9; j++) if (y + j < y1 - 3) s.px(x, y + j, tone('rust', j < 3 ? 1 : 2))
  }
}
/** Meurtrière, et le canon de fusil qui en sort vers l'arrière. */
function loophole(s: Sheet, x: number, y: number, gun: boolean) {
  s.rect(x - 1, y - 1, 15, 8, INK).rect(x, y, 13, 6, '#1c0f10').rect(x, y + 6, 13, 1, tone('steel', 1))
  if (gun) s.stamp(x + 6, y + 1, ['w.w', 'k.k'], { w: '#fff6e0', k: INK }).rect(x - 7, y + 3, 12, 2, tone('steel', 2)).rect(x - 7, y + 3, 12, 1, tone('steel', 0)).rect(x - 8, y + 2, 1, 4, INK)
}
/** À moitié de sa vie, un wagon montre ses trous. */
function torn(s: Sheet, holes: readonly (readonly [number, number, number, number])[]) {
  for (const [cx, cy, rx, ry] of holes) {
    const gap = (k: number) => (x: number, y: number) => Math.hypot((x - cx) / (rx * k), (y - cy) / (ry * k)) < 0.82 + (hash(x >> 2, y >> 2, cx) - 0.5) * 0.5
    s.shape(gap(1.2), 'steel', { shade: 1 }).shape(gap(1), 'dark', { shade: 0 })
    for (const dx of [-0.45, 0.4]) s.rect(Math.round(cx + dx * rx) - 1, cy - ry + 4, 3, ry * 2 - 7, tone('wood', 1)).rect(Math.round(cx + dx * rx) + 1, cy - ry + 4, 1, ry * 2 - 7, tone('wood', 2))
    s.px(cx - 2, cy + ry - 3, '#ff8a3a').px(cx - 1, cy + ry - 3, '#ffd24a').px(cx + 4, cy + ry - 4, '#ff8a3a')
  }
}
const shots = (s: Sheet, at: readonly (readonly [number, number])[]) => { for (const [x, y] of at) s.stamp(x, y, ['.k.', 'kKk', '.k.'], { k: tone('dark', 1), K: INK }) }

/** Fourgon de queue : bois rouge renforcé de tôle, vigie, plateforme et lanterne. */
function caboose(hit: boolean): Canvas {
  const s = new Sheet(116, TRAIN_HEIGHT), w = 104
  frame(s, w)
  // Vigie
  s.spans([[24, 47, 77], [40, 47, 77]], 'red', { shade: 2 }).rect(52, 28, 8, 7, INK).rect(53, 29, 6, 5, '#ffd98a').rect(65, 28, 8, 7, INK).rect(66, 29, 6, 5, '#ffd98a')
  s.spans([[19, 46, 78], [22, 43, 81]], 'slate', { shade: 2 })
  // Caisse et planches
  s.spans([[42, 16, w - 1], [89, 16, w - 1]], 'red', { shade: 3 })
  for (let x = 22; x < w - 3; x += 6) for (let y = 43; y < 89; y++) s.px(x, y, tone('red', 2)).px(x + 1, y, hash(x, y, 2) > 0.4 ? tone('red', 0) : tone('red', 1))
  plate(s, 17, 73, w - 2, 88)
  for (const x of [26, 78]) loophole(s, x, 53, x > 30)
  // Avis de recherche barré : le gang se trouve moche dessus
  s.rect(50, 47, 19, 23, INK).rect(51, 48, 17, 21, tone('paper', 1)).rect(51, 48, 17, 1, tone('paper', 0)).rect(54, 50, 11, 1, INK).rect(54, 66, 11, 1, tone('red', 1)).stamp(54, 53, SKULL, BONE)
  // Toit, marchepied
  s.spans([[36, 12, w + 1], [38, 8, w + 4], [42, 8, w + 4]], 'slate', { shade: 2 })
  rivets(s, 12, w, 39, 8)
  // Plateforme arrière, rambarde, lanterne
  s.rect(1, 87, 16, 3, tone('wood', 1)).rect(1, 86, 16, 1, INK).rect(1, 90, 16, 1, INK)
  for (const x of [3, 9]) s.rect(x, 66, 2, 20, tone('steel', 2)).rect(x, 66, 1, 20, tone('steel', 0))
  s.limb([[2, 66], [15, 66]], 1, 'steel', { shade: 0 }).rect(11, 42, 2, 44, tone('steel', 2)).rect(11, 42, 1, 44, tone('steel', 0))
  s.stamp(1, 53, ['.kkkkk.', '.krrrk.', 'krwwrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '.kkkkk.', '...k...'], { k: INK, r: '#ff5a3a', w: '#ffe0a0' })
  shots(s, [[38, 80], [73, 50], [92, 66]])
  if (hit) torn(s, [[34, 62, 11, 10], [86, 78, 12, 8]])
  return s
}

/** Wagon-canon : plateau blindé et tourelle braquée sur les poursuivants. */
function cannonCar(hit: boolean): Canvas {
  const s = new Sheet(116, TRAIN_HEIGHT), w = 104
  frame(s, w)
  // Tourelle : son bas est caché par le parapet
  s.limb([[8, 27], [42, 33]], 5, 'slate', { shade: 0 })
  for (const x of [18, 30]) s.spans([[23 + (x - 8) / 6, x, x + 3], [35 + (x - 8) / 6, x, x + 3]].map(([y, a, b]) => [Math.round(y!), a!, b!] as const), 'gold', { shade: 1 })
  s.disc(7, 27, 3.2, 7, 'gold', { shade: 1 }).disc(6, 27, 1.8, 4.4, 'dark', { shade: 0 })
  s.shape((x, y) => y < 50 && ((x - 55) / 23) ** 2 + ((y - 50) / 28) ** 2 < 1, 'steel', { shade: 5 })
  for (let a = 0; a < 7; a++) { const t = Math.PI * (0.1 + a * 0.133); s.px(Math.round(55 - Math.cos(t) * 19), Math.round(48 - Math.sin(t) * 23), INK).px(Math.round(55 - Math.cos(t) * 19), Math.round(47 - Math.sin(t) * 23), tone('steel', 0)) }
  s.spans([[18, 49, 61], [23, 47, 63]], 'slate', { shade: 2 }).rect(50, 32, 11, 6, INK).rect(51, 33, 9, 4, '#1c0f10').stamp(53, 33, ['ww.ww', 'wk.wk'], { w: '#fff6e0', k: INK })
  // Caisse
  plate(s, 3, 50, 53, 88)
  plate(s, 54, 50, w - 2, 88)
  for (let i = 0; i < 9; i++) s.spans([[43, 3 + i * 11, 9 + i * 11], [51, 3 + i * 11, 9 + i * 11]], 'slate', { shade: 1 })
  s.spans([[50, 2, w - 1], [53, 2, w - 1]], 'bronze', { shade: 1 })
  s.shape((x, y) => x > 9 && x < 35 && y > 57 && y < 83, 'red', { shade: 2 }).stamp(17, 65, SKULL, BONE)
  for (const x of [44, 82]) loophole(s, x, 61, true)
  // Boulets en réserve
  for (const [x, y] of [[66, 83], [74, 83], [82, 83], [70, 77], [78, 77]] as const) s.disc(x, y, 4, 4, 'dark', { shade: 2 }).px(x - 2, y - 2, '#cdbfc8')
  shots(s, [[37, 71], [64, 60], [96, 72]])
  if (hit) torn(s, [[46, 73, 13, 10], [90, 65, 9, 11]])
  return s
}

/** Wagon-coffre : l'acier le plus épais, et la porte ronde de la banque. */
function safeCar(hit: boolean): Canvas {
  const s = new Sheet(116, TRAIN_HEIGHT), w = 104
  frame(s, w)
  s.spans([[34, 8, w - 6], [37, 2, w], [41, 1, w + 1]], 'steel', { shade: 3 })
  plate(s, 3, 42, w - 2, 88, 'steel')
  for (const x of [4, 24, 78, 95]) s.spans([[42, x, x + 6], [88, x, x + 6]], 'gold', { shade: 2 })
  for (const x of [7, 27, 81, 98]) for (const y of [46, 58, 70, 82]) s.px(x, y, INK).px(x, y - 1, tone('gold', 0))
  // Porte ronde, molette et pênes
  s.disc(55, 65, 22, 22, 'slate', { shade: 3 }).disc(55, 65, 18, 18, 'steel', { shade: 4 }).disc(55, 65, 12, 12, 'slate', { shade: 2 })
  for (let a = 0; a < 12; a++) { const t = (a * Math.PI) / 6; s.px(Math.round(55 + Math.cos(t) * 15), Math.round(65 + Math.sin(t) * 15), INK).px(Math.round(55 + Math.cos(t) * 15), Math.round(64 + Math.sin(t) * 15), tone('steel', 0)) }
  for (let a = 0; a < 3; a++) { const t = (a * Math.PI) / 3 + 0.3; s.limb([[55 - Math.cos(t) * 10, 65 - Math.sin(t) * 10], [55 + Math.cos(t) * 10, 65 + Math.sin(t) * 10]], 1.3, 'gold', { shade: 0 }) }
  s.disc(55, 65, 3.6, 3.6, 'gold', { shade: 1 })
  for (const x of [12, 86]) s.rect(x, 53, 8, 14, INK).rect(x + 1, 54, 6, 12, '#1c0f10').rect(x + 2, 54, 1, 12, tone('steel', 0)).rect(x + 5, 54, 1, 12, tone('steel', 0))
  shots(s, [[36, 48], [75, 82], [90, 76]])
  if (hit) {
    torn(s, [[17, 76, 10, 9], [90, 77, 9, 8]])
    // La porte bâille : les liasses se voient
    s.shape((x, y) => Math.hypot(x - 55, y - 65) < 18 && x > 60 - (y - 65) * 0.2, 'dark', { shade: 0 })
    for (const [x, y] of [[61, 56], [60, 62], [62, 68], [61, 74]] as const) s.stamp(x, y, ['kkkkkkkk', 'kgglwggk', 'kddddddk', 'kkkkkkkk'], { k: INK, g: tone('green', 0), l: tone('green', 1), w: '#e8f0d0', d: tone('green', 2) })
  }
  return s
}

/** Tender, puis la locomotive cuirassée au crâne de fer. */
function loco(hit: boolean): Canvas {
  const s = new Sheet(214, TRAIN_HEIGHT)
  // Tender
  s.rect(58, 91, 10, 4, tone('dark', 1)).rect(58, 90, 10, 1, INK).rect(58, 95, 10, 1, INK)
  s.spans([[88, 2, 60], [94, 2, 60]], 'slate', { shade: 1 })
  for (const x of [12, 31, 50]) wheel(s, x, 9)
  s.shape((x, y) => x > 5 && x < 57 && y <= 60 && y > 53 - Math.sin(((x - 3) / 56) * Math.PI) * 6 - hash(x >> 2, 1) * 4, 'black', { shade: 2 })
  for (let n = 0; n < 44; n++) s.px(8 + Math.floor(hash(n, 7) * 46), 48 + Math.floor(hash(n, 8) * 10), tone('black', 0))
  plate(s, 3, 58, 59, 88)
  s.stamp(26, 68, SKULL, BONE)
  for (const [x, d] of [[13, 1], [42, -1]] as const) for (let i = 0; i < 8; i++) s.px(x + i, 73 + Math.trunc((d * (i - 4)) / 2), '#fff6e0').px(x + i, 74 + Math.trunc((d * (i - 4)) / 2), INK)
  // Châssis et chasse-buffles à dents
  s.spans([[84, 66, 190], [90, 66, 190]], 'red', { shade: 1 })
  s.spans([[84, 184, 196], [GROUND, 182, 211]], 'steel', { shade: 2 })
  for (let k = 0; k < 6; k++) for (let i = 0; i < 25; i++) s.px(Math.round(185 + k * 1.8 + (i / 25) * k * 2.8), 86 + i, tone(k % 2 ? 'steel' : 'slate', k % 2 ? 0 : 2))
  // Chaudière sous ses plaques
  s.spans([[46, 106, 186], [49, 104, 189], [78, 104, 189], [84, 106, 186]], 'slate', { shade: 2 })
  s.rect(106, 49, 80, 3, tone('steel', 1)).rect(106, 52, 80, 2, tone('slate', 0)).rect(106, 74, 80, 9, tone('slate', 2))
  for (const x of [110, 129, 148, 167]) { s.spans([[45, x, x + 13], [72, x, x + 13]], 'steel', { shade: 2 }); rivets(s, x + 2, x + 11, 48, 4); rivets(s, x + 2, x + 11, 68, 4) }
  s.limb([[106, 62], [186, 62]], 1, 'gold', { shade: 0 })
  // Dôme, cloche, cheminée
  s.spans([[33, 130, 136], [36, 127, 139], [45, 126, 140]], 'gold', { shade: 3 })
  s.limb([[150, 45], [150, 34], [158, 34], [158, 45]], 0.8, 'dark', { shade: 0 }).spans([[36, 152, 156], [42, 150, 158]], 'gold', { shade: 1 })
  s.spans([[26, 171, 181], [45, 171, 181]], 'slate', { shade: 3 }).spans([[10, 163, 189], [14, 163, 189], [26, 171, 181]], 'slate', { shade: 4 }).spans([[8, 162, 190], [11, 162, 190]], 'gold', { shade: 1 })
  // Crâne de fer à l'avant, phare dans la bouche
  s.spans([[44, 187, 197], [49, 185, 204], [66, 185, 205], [70, 186, 201], [82, 187, 199]], 'white', { shade: 3 })
  s.disc(197, 59, 4.4, 4.8, 'dark', { shade: 0 }).px(198, 59, '#ff5a3a').px(199, 59, '#ffd24a').px(198, 60, '#ff5a3a').rect(204, 65, 2, 3, INK)
  for (const x of [189, 193, 197]) s.rect(x, 72, 1, 9, INK)
  s.rect(187, 71, 13, 1, INK)
  s.limb([[190, 46], [196, 39], [203, 38]], 2, 'white', { shade: 1 })
  // Cabine blindée
  s.spans([[36, 67, 103], [86, 67, 103]], 'red', { shade: 3 })
  s.spans([[27, 64, 107], [31, 61, 110], [35, 61, 110]], 'slate', { shade: 2 })
  s.rect(73, 41, 25, 18, INK).rect(74, 42, 23, 16, '#ffd98a').rect(74, 42, 23, 3, '#fff0b8').rect(85, 42, 1, 16, INK)
  // Le mécanicien pousse les feux
  s.stamp(76, 45, ['.kkkkk..', 'kbbbbbkk', '.ksssk..', '.ksskk..', 'krrrrrk.', 'krrrrrrk', 'krrrrrsk', 'krrrrrkk', 'krrrrrk.', 'krrrrrk.', 'krrrrrk.', 'krrrrrk.', 'krrrrrk.'], { k: INK, b: tone('denim', 1), s: tone('skin', 0), r: tone('green', 1) })
  plate(s, 69, 63, 101, 85)
  s.rect(80, 68, 11, 12, tone('gold', 1)).rect(81, 69, 9, 10, tone('red', 1)).stamp(83, 71, ['.l.l.', 'l.l.l', 'll.ll', 'l.l.l', '.l.l.'], { l: tone('gold', 0) })
  // Roues motrices, bielle, petites roues, cylindre
  for (const x of [84, 121]) wheel(s, x, 17)
  for (const x of [151, 173]) wheel(s, x, 10)
  s.limb([[84, 99], [121, 99], [156, 87]], 1.8, 'steel', { shade: 1 }).spans([[82, 148, 172], [92, 148, 172]], 'gold', { shade: 3 })
  shots(s, [[114, 56], [153, 53], [96, 80], [20, 80]])
  if (hit) torn(s, [[136, 62, 12, 10], [173, 60, 8, 8], [48, 76, 9, 8]])
  return s
}

const CAR_ART = { caboose, cannon: cannonCar, safe: safeCar, loco }

/** Vignettes des panneaux : le train tel qu'on le voit à chaque étape. */
const VIEW = { width: 214, height: 168 } as const
function view(stage: number): Canvas {
  const s = new Sheet(VIEW.width, VIEW.height)
  for (const { id, x } of CARS.slice(stage)) s.paste(x - CARS[stage]!.x, VIEW.height - TRAIN_HEIGHT - 14, CAR_ART[id](false))
  for (let x = 0; x < VIEW.width; x += 9) s.rect(x, VIEW.height - 12, 5, 3, tone('wood', 2))
  return s.rect(0, VIEW.height - 14, VIEW.width, 2, tone('steel', 1)) as Sheet
}

export const RAID_TRAIN_ART: Record<string, () => Canvas> = Object.fromEntries([
  ...CARS.flatMap(({ id }) => [[`raid.car.${id}`, () => CAR_ART[id](false)], [`raid.car.${id}.hit`, () => CAR_ART[id](true)]] as const),
  ...[0, 1, 2, 3].map((stage) => [`raid.train.${stage}`, () => view(stage)] as const),
])
