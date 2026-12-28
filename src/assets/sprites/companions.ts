import { rampOf, sculpt, type Point, type Ramp } from './anatomy'
import { hash, INK, type Canvas } from './canvas'
import { keys, Sheet, tone } from './sheet'

/** Compagnons (GDD §6.7), de profil, tournés vers la droite : au repos, puis en pleine attaque. Pieds au bas du dessin. */
const dim = (r: Ramp, n = 1): Ramp => r.map((_, i) => r[Math.min(5, i + n)]!) as unknown as Ramp
const oval = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
const shift = (p: readonly Point[], dx: number, dy = 0): Point[] => p.map(([x, y]) => [x + dx, y + dy])
/** Patte qui s'élance : le haut reste en place, le pied avance de `dx`. */
const lean = (p: readonly Point[], top: number, foot: number, dx: number): Point[] => p.map(([x, y]) => [x + Math.max(0, (y - top) / (foot - top)) * dx, y])
/** Tourne des points autour d'un centre. */
const turn = (cx: number, cy: number, a: number) => (p: readonly Point[]): Point[] => p.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)])
const eye = (s: Sheet, x: number, y: number, iris = INK): Sheet => s.rect(x, y, 2, 2, INK).px(x + 1, y + 1, iris).px(x, y, '#ffffff')

const CREAM: Ramp = ['#fffaf0', '#f4e8d2', '#dfcfb4', '#bda98e', '#928070', '#6a5b54']
const SNOW: Ramp = ['#ffffff', '#f4f0ec', '#dcd6d4', '#b6aeb0', '#8a8288', '#625c66']
const COAL: Ramp = ['#7c7f92', '#525466', '#383946', '#272731', '#1c1b23', '#141319']
const PINK: Ramp = ['#ffd6d0', '#f0b0aa', '#d48c88', '#ae6868', '#80484c', '#583238']
const GREYFUR: Ramp = ['#d6d0c8', '#b0a8a2', '#8c8480', '#6a6262', '#4c464a', '#342f36']

function armadillo(): Sheet {
  const s = new Sheet(46, 28), G = 26
  const shell: Ramp = ['#f0dcb8', '#d2b48a', '#ae8e68', '#87694e', '#5e4738', '#402f2a'], skin: Ramp = ['#f4d2bc', '#dcae98', '#b88874', '#906354', '#66443c', '#452e2c']
  const paw = (x: number, d = 0) => { sculpt(s, [[[[x, 17], [x + 5, 17], [x + 4.4, 22], [x + 6, G], [x + 0.6, G]], 2]], skin, { darker: d }); for (const i of [2, 4, 6]) s.px(x + i, G - 1, CREAM[1 + d]) }
  paw(15, 2); paw(29, 2)
  sculpt(s, [[[[11, 14], [6, 17], [2, 22], [0.6, 26], [3, 25.4], [7, 22], [12, 20]], 3]], (x, y) => ((x + y) % 3 < 1 ? dim(shell) : shell))
  sculpt(s, [[[[30, 10], [34, 9], [38, 12.4], [42, 17], [45, 20.4], [44.4, 22], [40, 21.6], [34, 20], [30, 17]], 4]], (x, y) => (y < 14 && (x + y) % 3 < 1 ? dim(skin) : skin))
  sculpt(s, [[[[33.4, 10], [33.4, 4], [35.4, 3.4], [36.4, 9]], 1.4]], skin, { darker: 1 })
  sculpt(s, [[[[6, 20], [6.6, 12], [12, 6], [19, 4], [27, 5.4], [32, 10], [32.6, 17], [28, 20.6], [14, 21.4]], 10]], (x, y) => {
    const bend = x + (y - 12) * (x - 19) * 0.012 + ((y - 12) ** 2) * 0.012
    // Neuf bandes mobiles au milieu, petites écailles sur les boucliers
    if (bend > 14 && bend < 25) return Math.floor(bend) % 2 ? dim(shell, 2) : shell
    return (x + (y % 2) * 1 + (y >> 1)) % 3 === 0 && y % 2 === 0 ? dim(shell) : shell
  })
  sculpt(s, [[[[31, 10], [30, 3.4], [32.4, 2.6], [34, 9]], 1.4]], skin); s.px(31, 5, skin[4]).px(32, 6, skin[4]).px(32, 7, skin[4])
  paw(10); paw(25)
  return eye(s, 37, 14).px(44, 20, INK).px(43, 20, skin[4])
}

function armadilloBall(): Sheet {
  const s = new Sheet(28, 28), c = 13.5
  const shell: Ramp = ['#f0dcb8', '#d2b48a', '#ae8e68', '#87694e', '#5e4738', '#402f2a'], skin: Ramp = ['#f4d2bc', '#dcae98', '#b88874', '#906354', '#66443c', '#452e2c']
  const ring = Array.from({ length: 12 }, (_, i): Point => [c + 12.4 * Math.cos((i * Math.PI) / 6), c + 12.4 * Math.sin((i * Math.PI) / 6)])
  // Bandes de la carapace, en éventail autour de la tête repliée
  sculpt(s, [[ring, 12]], (x, y) => {
    const a = Math.atan2(y - c - 3, x - c - 3) + Math.PI, far = Math.hypot(x - c - 3, y - c - 3)
    return a > 5.2 || a < 0.1 ? shell : (a * 4 + far * 0.05) % 1.25 < 0.5 ? dim(shell, 2) : shell
  })
  sculpt(s, [[[[13, 14], [17, 11.6], [21, 14], [21.6, 18.6], [18, 21.4], [14, 19]], 3.6]], skin)
  sculpt(s, [[[[12, 13], [14.4, 9], [17, 10], [16.4, 14]], 1.4]], skin, { darker: 1 })
  return eye(s, 17, 15).px(20, 19, INK)
}

function raccoon(run = false): Sheet {
  const s = new Sheet(run ? 60 : 54, 36), G = 34
  const hind: Point[] = run ? [[11, 19], [21, 21], [19, 27.6], [12, 31], [6, G], [2, G - 1], [3, 30.6], [8, 28], [10, 24]] : [[11, 21], [20, 20], [21.4, 27], [18, 30.6], [19.6, G], [11.6, G], [12.6, 30.6], [10.6, 27]], fore: Point[] = run ? [[31, 20], [37, 19], [44, 25], [51, 27.6], [52, 30.6], [45, 31], [36, 28]] : [[31, 20], [37, 20], [36, 28], [36, 31], [38, G], [32, G], [32.4, 28]]
  const coat = (x: number, y: number): Ramp => (y > 29 || (run && (x > 40 || (x < 9 && y > 26))) ? COAL : GREYFUR)
  sculpt(s, [[shift(hind, 6, -0.5), 3]], coat, { darker: 2, fur: [0.4, 1.4] }); sculpt(s, [[shift(fore, 5, -0.5), 3]], coat, { darker: 2, fur: [0.4, 1.4] })
  sculpt(s, [[run ? [[15, 17], [10, 11], [4, 8], [0.8, 11], [1.6, 16], [7, 20], [14, 24]] : [[14, 22], [10, 15], [7, 8], [3.4, 5], [0.8, 9], [1, 17], [4, 25], [9, 30], [14, 29]], 4.6]], (x, y) => ((Math.hypot(x - 18, y - (run ? 22 : 28)) + 1) % 6 < 2.8 ? COAL : SNOW), { fur: [0.35, 1.2] })
  sculpt(s, [[[[10.6, 27], [10.6, 19], [15, 12], [23, 9], [31, 11], [37, 16], [38, 23], [33, 27.4], [22, 29], [15, 29]], 9], [hind, 4, 4.4], [fore, 3, 5]], coat, { fur: [0.55, 0.35] })
  sculpt(s, [[[[42, 9], [41.6, 4.6], [44, 3], [46.4, 5], [46, 9]], 2]], GREYFUR, { darker: 1 })
  sculpt(s, [[[[32, 14], [35, 9], [40, 7], [45, 8.6], [48, 13], [52, 17], [52, 19.4], [47, 21.4], [40, 22.4], [34, 20]], 6, 2]], (x, y) => {
    if (x > 38 && x < 49 && y > 11.6 - (x - 43) * 0.05 && y < 16.4 - Math.abs(x - 44) * 0.2) return COAL
    if (x > 34 && y > 9.4 && y < 12.6) return SNOW
    if (y > 16.4 && x > 40) return x > 48 && y < 18.4 ? GREYFUR : SNOW
    if (Math.abs(x - 37) < 1.5 && y > 12) return SNOW
    return GREYFUR
  }, { fur: [0.3, 0.5] })
  sculpt(s, [[[[35, 10], [34, 5], [36.4, 3], [39.4, 4.4], [40, 9]], 2]], (x, y) => (oval(37, 7, 1.4, 2)(x, y) ? COAL : y < 5 ? SNOW : GREYFUR))
  eye(s, 43, 13, '#8a5a30')
  s.rect(51, 16, 2, 2, INK).px(51, 16, COAL[1]).px(49, 20, INK).px(48, 20, INK).px(47, 19, INK)
  // Son butin entre les dents, pris dans la poche du bandit
  if (run) s.stamp(47, 19, ['..kkkkkkkkk.', '.kllllllllmk', 'klmmwwwmmmdk', 'klmwwmwwmmdk', 'klmmwwwmmmdk', '.kmmmmmmmdk.', '..kkkkkkkkk.'], { ...keys('green'), w: '#f4e8c8' })
  return s
}

function opossum(shooting = false): Sheet {
  const s = new Sheet(54, 38), G = 36
  s.limb(shooting ? [[14, 27], [7, 26], [3, 18], [6, 10], [12, 7], [19, 6.4]] : [[14, 28], [7, 29], [2.4, 23], [4, 15.6], [8.6, 13]], 1.2, 'pink', { shade: 1 })
  if (!shooting) for (const [x, y] of [[9, 29], [5, 27], [2, 22], [3, 18]]) s.px(x!, y!, tone('pink', 2))
  s.stamp(shooting ? 17 : 6, shooting ? 0 : 7, ['...k.........k.', '..kkkkkkkkkkkkk', '.klllllllllllmk', '.kmdmdmkkkkkkk.', 'kwwkmdmk.......', 'kwwkkkk........', 'kwwk...........', '.kk............'], keys('steel', { w: tone('wood') }))
  const hind: Point[] = [[12, 24], [20, 23], [21, 30], [18, 32.4], [20, G], [12.4, G], [13, 32.4], [11.6, 29]], fore: Point[] = [[30, 23], [35.6, 23], [34.6, 31], [37, G], [31, G], [31, 31]]
  const fur: Ramp = ['#f2eee6', '#ccc6be', '#a29c98', '#7a7476', '#565158', '#3a363e'], coat = (_: number, y: number): Ramp => (y > 33.4 ? PINK : y > 29.4 ? COAL : fur)
  sculpt(s, [[shift(hind, 6, -0.4), 3]], coat, { darker: 2 }); sculpt(s, [[shift(fore, 5, -0.4), 3]], coat, { darker: 2 })
  // Longs poils de garde, gris sur blanc
  sculpt(s, [[[[11.4, 30], [11, 22], [17, 16], [26, 14.6], [34, 17.6], [37, 24], [33, 30], [22, 31.6]], 9], [hind, 4, 4], [fore, 3, 5]], coat, { fur: [1, 0.55] })
  sculpt(s, [[[[41, 14], [40.6, 9.4], [43, 8], [45, 10], [44.6, 15]], 2]], COAL)
  sculpt(s, [[[[33, 20], [36, 15], [41, 13.6], [46, 17.4], [52.6, 22.6], [52.6, 24.8], [46, 27], [38, 27.6], [34, 25]], 6, 2]], (x, y) => (Math.abs(y - 17.6 - (x - 44) * 0.1) < 1.6 && x > 42 && x < 47 ? fur : SNOW), { fur: [0.3, 0.6] })
  sculpt(s, [[[[35, 17], [34, 11.4], [36.6, 9.4], [39.6, 11], [39.6, 16]], 2]], (x, y) => (oval(37, 13.4, 1.2, 2)(x, y) ? PINK : COAL))
  eye(s, 43, 18); s.rect(51, 22, 2, 2, PINK[2]).px(52, 23, PINK[4]).px(51, 22, PINK[0])
  for (const x of [45, 47, 49]) s.px(x, 25, INK).px(x + 1, 25, x % 4 === 1 ? '#ffffff' : INK)
  return s
}

/** L'opossum fait le mort, langue pendante, après chaque tir. */
function opossumDead(): Sheet {
  const s = new Sheet(54, 38), fur: Ramp = ['#f2eee6', '#ccc6be', '#a29c98', '#7a7476', '#565158', '#3a363e']
  s.limb([[13, 33], [7, 35.4], [2.4, 33], [2, 29]], 1.2, 'pink', { shade: 1 })
  const paw = (x: number, d: number) => sculpt(s, [[[[x, 27], [x + 4, 27], [x + 4.4, 20], [x + 6, 16.4], [x + 3.4, 15], [x + 0.6, 17]], 2]], (_, y) => (y < 19.4 ? PINK : COAL), { darker: d })
  paw(18, 1); paw(33, 1)
  sculpt(s, [[[[11, 32], [14, 26], [23, 23.6], [33, 25], [38, 30], [35, 35], [23, 36.6], [14, 36]], 8]], (_, y) => (y < 30 ? SNOW : fur), { fur: [0.9, 0.3] })
  paw(14, 0); paw(29, 0)
  sculpt(s, [[[[34, 35], [34.4, 32.6], [38, 33], [39.6, 36], [36, 36.8]], 1.6]], COAL)
  s.rect(47, 34, 3, 3, rampOf('red')[1]).rect(48, 34, 1, 3, rampOf('red')[3])
  sculpt(s, [[[[35, 32], [37.6, 27], [43, 26.4], [48, 29], [52.6, 32], [52, 34.4], [45, 35.4], [38, 35.6]], 5]], SNOW, { fur: [0.3, 0.4] })
  for (const [x, y] of [[42, 28], [44, 28], [43, 29], [42, 30], [44, 30]]) s.px(x!, y!, INK)
  return s.rect(51, 31, 2, 2, PINK[2]).px(52, 32, PINK[4]).px(47, 33, INK).px(48, 33, INK).px(49, 33, INK)
}

/** La girafe échappée du cirque ; `bonk` : le cou s'abat vers l'avant. */
function giraffe(bonk = false): Sheet {
  const s = new Sheet(bonk ? 106 : 64, 130), G = 128
  const base: Ramp = ['#fff2d4', '#f4dcae', '#dfc08a', '#b89668', '#8a6b4e', '#604a3c'], spot: Ramp = ['#d08a50', '#b06a38', '#8e5028', '#6c3a20', '#4c281a', '#341c16']
  // Taches en mosaïque : la distance entre les deux graines les plus proches donne le filet clair
  const patch = (x: number, y: number, size: number) => {
    let a = 99, b = 99
    const u = x / size, v = y / size
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = Math.floor(u) + i, q = Math.floor(v) + j, d = Math.hypot(p + 0.15 + hash(p, q, 1) * 0.7 - u, q + 0.15 + hash(p, q, 2) * 0.7 - v); if (d < a) { b = a; a = d } else if (d < b) b = d }
    return (b - a) * size > 1.5
  }
  const coat = (x: number, y: number): Ramp => (y < 101 && !(y > 80 && x > 18 && x < 34) && patch(x, y, y < 22 ? 4 : y > 86 ? 5 : 7.4) ? spot : base)
  const hind: Point[] = [[7, 74], [17, 71], [18.4, 84], [15, 93], [13.4, 100], [12.8, 118], [14.4, 123], [10, 123], [9.4, 104], [7.4, 98.6], [9, 90], [7, 82]], fore: Point[] = [[36, 72], [44, 72], [43.6, 86], [41.6, 96], [42.4, 101], [40.6, 105], [40.2, 118], [41.6, 123], [37.2, 123], [37, 105], [36.6, 99], [36.8, 86]]
  const hoof = (x: number, d = 0) => sculpt(s, [[[[x, 122.6], [x + 4.6, 122.6], [x + 6.4, G], [x - 0.6, G]], 2]], rampOf('dark'), { darker: d })
  sculpt(s, [[shift(hind, 7, -0.6), 3]], coat, { darker: 2 }); sculpt(s, [[shift(fore, 6, -0.6), 3]], coat, { darker: 2 }); hoof(17, 1); hoof(43.2, 1)
  s.limb([[8, 71], [4, 80], [3.6, 92]], 0.8, 'straw', { shade: 0 }); sculpt(s, [[[[2.4, 90], [5, 90], [6, 97], [3.6, 102], [1.6, 97]], 2]], rampOf('hair'), { fur: [0.8, 1.5] })
  const neck: Point[] = bonk ? [[30, 66], [33, 53], [47, 42], [67, 40], [87, 46.6], [85, 55], [67, 50.6], [55, 54], [49, 64], [46, 76], [36, 76]] : [[31, 66], [35.6, 48], [39.4, 30], [42, 15], [48.4, 15], [49.6, 30], [49, 47], [47.4, 62], [45, 76], [36, 76]]
  // Crinière courte, en brosse, derrière l'encolure
  sculpt(s, [[bonk ? [[82, 43], [66, 37], [46, 39], [31, 51.6], [29, 62], [32, 64], [36, 53], [48, 43.6], [66, 41.6], [81, 46]] : [[41.4, 11], [38.6, 24], [34.6, 44], [30, 62], [32.4, 64], [37.6, 46], [41.6, 26], [43.6, 12]], 2]], rampOf('suede'), { fur: [0.8, 0.2] })
  sculpt(s, [[[[6.4, 82], [7, 72], [13, 67], [23, 64.6], [32, 58.6], [40, 57], [46, 64], [46, 75], [41, 83], [30, 86.6], [18, 85]], 12], [neck, 6, 1], [hind, 4.4, 5.6], [fore, 3.6, 6.4]], coat, { bumps: [[14, 74, 5, 6, 1.4], [42, 68, 4, 8, 1.4], [27, 76, 9, 6, 0.8], [21, 78, 2, 7, -1.2]] })
  hoof(10); hoof(37.4)
  // Collerette du cirque
  sculpt(s, [[bonk ? [[75.6, 38], [80.4, 39.6], [80.4, 48], [77, 57], [72.4, 55.6], [73, 46]] : [[37.6, 23], [44, 21.6], [52, 23], [52.6, 27], [45, 29.4], [37, 27.4]], 4]], (x, y) => ((bonk ? y : x) % 4 < 2 ? rampOf('red') : SNOW))
  // Cornes à toupet, oreilles, tête fine
  const [ox, oy] = bonk ? [40, 38] : [0, 0]
  for (const x of [47.6 + ox, 44 + ox]) { s.limb([[x, 8 + oy], [x - 0.6, 2.6 + oy]], 0.9, 'straw', { shade: 1 }); s.disc(x - 0.6, 1.6 + oy, 1.5, 1.2, 'hair', { shade: 1 }) }
  sculpt(s, [[shift([[43, 9], [38.6, 6.4], [35.4, 7.6], [37.6, 10.6], [42.6, 12]], ox, oy), 1.8]], base); s.px(39 + ox, 8 + oy, base[4]).px(40 + ox, 9 + oy, base[4]).px(38 + ox, 8 + oy, base[4])
  sculpt(s, [[shift([[41.6, 11], [44, 6.6], [48.6, 6.4], [53, 9.6], [58.6, 14], [62, 17.4], [62, 20], [59, 21.4], [53.6, 20], [47.6, 18.4], [43, 16.4]], ox, oy), 4.4]], (x, y) => (x > 56 + ox ? CREAM : y < 15 + oy && x < 54 + ox && patch(x, y, 4) ? spot : base), { bumps: [[47 + ox, 14.6 + oy, 2.6, 2.6, 0.7]] })
  eye(s, 49 + ox, 10 + oy).px(48 + ox, 9 + oy, INK).px(50 + ox, 9 + oy, INK).px(51 + ox, 9 + oy, INK).px(51 + ox, 10 + oy, INK)
  return s.px(60 + ox, 16 + oy, INK).px(59 + ox, 16 + oy, base[4]).px(61 + ox, 19 + oy, INK).px(60 + ox, 19 + oy, INK).px(59 + ox, 19 + oy, INK).px(58 + ox, 18 + oy, base[4])
}

function coyote(pose: 'stand' | 'leap' | 'howl' = 'stand'): Sheet {
  const s = new Sheet(pose === 'leap' ? 66 : 60, 46), G = 44, leap = pose === 'leap', howl = pose === 'howl'
  const saddle: Ramp = ['#d4c2a6', '#a6937c', '#7d6c5c', '#5c4d44', '#423731', '#2e2624'], tawny: Ramp = ['#f4cf9c', '#dba968', '#b98549', '#8e6238', '#64432b', '#442d21']
  const hind: Point[] = leap ? [[12, 19], [22, 21], [20.6, 28], [13, 32], [7, 37], [2.4, 40], [1, 37.4], [5, 33.6], [9.6, 28.6], [11, 24]] : [[12, 21], [21, 20], [23, 27], [19.6, 32], [16.8, 35.4], [16.2, 40], [19, G], [13.4, G], [13.4, 38], [12, 35], [14.4, 30.4], [12, 26]], fore: Point[] = leap ? [[35, 20], [42, 20], [49, 27], [57, 29.6], [62.4, 29.6], [62.4, 32.6], [55, 33.4], [46, 31.6], [37, 28]] : [[35, 22], [41.6, 22], [40.6, 31], [39, 36], [38.8, 40.6], [41.6, G], [36.2, G], [36.4, 36], [35.6, 30]]
  const coat = (x: number, y: number): Ramp => {
    if (y > 27.6 && x > 21 && x < 36) return CREAM
    if (x > 41 && x < 47 && y > 17) return leap && y > 25 ? tawny : CREAM
    if (y < 20.6 + Math.sin(x * 0.9) * 0.9 && x < 40) return saddle
    return tawny
  }
  sculpt(s, [[shift(hind, leap ? 5 : 6, leap ? 2 : -0.6), 3]], tawny, { darker: 2 }); sculpt(s, [[shift(fore, leap ? 1 : 5, leap ? -5 : -0.6), 3]], tawny, { darker: 2 })
  if (leap) sculpt(s, [[[[15, 17], [9, 12], [3.6, 10], [0.8, 12.6], [3, 17], [8, 21], [14, 24]], 4]], (x, y) => (x < 5 ? COAL : y < 15 ? saddle : tawny), { fur: [0.8, 0.6] })
  else sculpt(s, [[[[14, 19], [9, 20.6], [5, 27], [2, 35], [3, 42], [7, 39], [10.6, 32], [15, 25]], 4]], (_, y) => (y > 36 ? COAL : y < 27 ? saddle : tawny), { fur: [0.8, 1.9] })
  const head = turn(41, 14, howl ? -0.95 : 0), back = turn(41, 14, howl ? 0.95 : 0)
  const dot = (x: number, y: number, color: string) => { const [a, b] = head([[x, y]])[0]!; s.px(Math.round(a), Math.round(b), color) }
  sculpt(s, [[head([[42, 9], [43, 2.4], [45.4, 3.6], [46.6, 9]]), 1.6]], tawny, { darker: 2 })
  sculpt(s, [[[[12, 26], [12.6, 19], [19, 16], [29, 16.6], [37, 14.6], [43, 17], [44, 24], [39, 30.6], [31, 29.6], [23, 26], [16, 28]], 8], [[[34, 17], [39, 10.6], [44.6, 9.6], [47, 15], [45, 23], [39, 27]], 5, 1], [hind, 4, 4], [fore, 3, 5]], coat, { fur: [0.5, 0.25], bumps: [[25, 24, 1.6, 5, -0.8]] })
  // Gueule ouverte
  if (leap || howl) {
    sculpt(s, [[head([[45, 15], [51, 18], [55, 20.4], [54, 22.4], [48, 21], [44, 19]]), 2]], CREAM)
    for (const x of [50, 51, 52, 53]) dot(x, 18, '#a03838')
  }
  sculpt(s, [[head([[38.6, 13], [41.6, 8], [46, 7.4], [50, 10.4], [57, 13.4], [57.6, 15.8], [52.6, 17.4], [46, 18.6], [40.6, 17.6]]), 4.4, 1]], (px, py) => { const [x, y] = back([[px, py]])[0]!; return y > 15.4 - (x - 46) * 0.06 && x > 43 ? CREAM : y < 11 && x < 50 ? saddle : tawny }, { fur: [0.25, 0.4] })
  sculpt(s, [[head([[39.6, 10.6], [38.4, 1.6], [41, 2.6], [44.4, 8.6]]), 2]], tawny)
  if (howl) {
    for (const [x, y] of [[40, 5], [40, 6], [41, 7]]) dot(x!, y!, CREAM[2])
    for (const [x, y] of [[46, 11.4], [47, 12], [48, 12], [49, 11.4], [57, 13.4], [57.6, 14.6], [56.4, 14]]) dot(x!, y!, INK)
  } else s.px(40, 5, CREAM[2]).px(40, 6, CREAM[2]).px(41, 7, CREAM[2]).px(41, 6, CREAM[2]).px(41, 8, CREAM[3])
  if (!howl) s.rect(47, 11, 2, 2, '#f2c040').px(48, 12, INK).px(48, 11, INK).px(46, 11, INK).px(47, 10, INK).px(48, 10, INK).px(49, 11, INK).px(49, 12, INK)
  if (leap) s.px(52, 17, '#ffffff').px(54, 17, '#ffffff').px(53, 20, '#ffffff')
  if (!howl) s.rect(56, 13, 2, 2, INK).px(56, 13, COAL[1])
  if (pose === 'stand') for (const x of [51, 52, 53, 54, 55]) s.px(x, 16, x > 52 ? INK : tawny[4])
  // Foulard
  sculpt(s, [[[[36, 20], [41, 22.6], [46.6, 20], [46.4, 23.6], [42.6, 31], [38.6, 26]], 4]], rampOf('red'))
  return s.px(41, 25, '#ffffff').px(43, 24, '#ffffff').px(42, 27, '#ffffff').px(39, 23, '#ffffff')
}

function buffalo(charge = false): Sheet {
  const s = new Sheet(charge ? 80 : 74, 54), G = 52
  // En charge : pattes écartées, tête basse, queue dressée
  const [a, b, c, d] = charge ? [-5, 5, -5, 9] : [0, 0, 0, 0], [hx, hy] = charge ? [3, 6] : [0, 0]
  const hide: Ramp = ['#c4926a', '#9a6c4c', '#774f38', '#583a2b', '#3e2922', '#2b1d1a'], wool: Ramp = ['#7c5a44', '#573c2e', '#412c24', '#30211d', '#231917', '#191212']
  const hind: Point[] = [[7, 29], [18, 28], [19.6, 37], [15.4, 42], [14.6, 48], [10, 48], [10.2, 43], [7.6, 38]], fore: Point[] = [[38, 33], [49, 33], [48, 42], [45, 45], [44.4, 49], [40, 49], [39.6, 45], [37, 40]]
  const hoof = (x: number, d = 0) => sculpt(s, [[[[x, 47.6], [x + 5, 47.6], [x + 6.4, G], [x - 0.6, G]], 2]], COAL, { darker: d })
  sculpt(s, [[lean(shift(hind, 7, -0.6), 36, G, b), 3.4]], hide, { darker: 2 }); sculpt(s, [[lean(shift(fore, 7, -0.6), 38, G, d), 3.4]], wool, { darker: 1 }); hoof(17.4 + b, 1); hoof(47.4 + d, 1)
  s.limb(charge ? [[9, 23], [5, 18], [4, 12]] : [[8, 22], [4.4, 28], [4, 35]], 0.9, 'brown', { shade: 1 }); sculpt(s, [[charge ? [[2.6, 13], [5.6, 13], [6, 7], [3.6, 3], [1.6, 7]] : [[2.6, 33], [5.6, 33], [6.4, 39], [4, 43], [2, 39]], 2]], wool, { fur: [0.8, 1.5] })
  const mane = (x: number, y: number) => x > 30 + Math.sin(y * 0.8) * 1.6 + (y > 26 ? (y - 26) * 0.35 : (26 - y) * 0.12)
  const coat = (x: number, y: number): Ramp => (mane(x, y) ? wool : hide)
  sculpt(s, [[[[6, 34], [6.6, 24], [12, 19], [21, 18], [29, 12], [38, 5.6], [47, 6], [54, 12], [57.6, 22], [55, 33], [46, 39.6], [33, 38.6], [21, 36.6], [11, 38]], 15], [lean(hind, 36, G, a), 5, 6], [lean(fore, 38, G, c), 4.4, 7]], coat, { bumps: [[14, 26, 6, 5, 1.6], [44, 18, 9, 9, 1.6], [24, 28, 3, 8, -1.4]] })
  // Toison : boucles en mèches sur la bosse et l'épaule
  for (let y = 8; y < 42; y += 3) for (let x = 31 + (y % 2) * 2; x < 57; x += 4) if (mane(x, y) && s.get(x, y) !== INK && s.get(x + 2, y + 3) !== INK && s.get(x, y) !== undefined && hash(x, y, 3) > 0.25) s.stamp(x, y, ['l..', 'ml.', '.dd'], { l: wool[hash(x, y) > 0.5 ? 1 : 0], m: wool[2], d: wool[5] })
  hoof(9.6 + a); hoof(39.6 + c)
  sculpt(s, [[shift([[53, 34], [63, 36], [61.6, 44], [58.6, 50.6], [55.6, 45], [52.6, 40]], hx, hy / 3), 4]], wool, { fur: [1, 1.5] })
  sculpt(s, [[shift([[60, 17], [64, 14], [65, 8.6], [66.6, 8.4], [67.6, 14], [64.6, 19]], hx, hy), 1.8]], CREAM, { darker: 1 })
  sculpt(s, [[shift([[48, 20], [54, 14.6], [61, 16], [65.6, 22], [68, 30], [70, 36], [68.6, 40.4], [63, 41.6], [57, 39], [50, 34]], hx, hy), 8]], (x, y) => (x > 64 + hx && y > 33 + hy ? COAL : wool), { bumps: [[61 + hx, 27 + hy, 3, 5, 0.9]], fur: [0.4, 1.1] })
  // Toupet frisé
  sculpt(s, [[shift([[50, 19], [53, 13], [59, 11.6], [64, 15], [64, 21], [58, 23.6], [52, 23]], hx, hy), 5]], wool, { fur: [1.1, 0.9] })
  sculpt(s, [[shift([[53, 19], [49.6, 15], [50, 8.6], [51.8, 7.4], [52.6, 12], [56.6, 16.6]], hx, hy), 2.2]], CREAM)
  eye(s, 61 + hx, 26 + hy, charge ? '#e0523c' : '#7a4a28').px(60 + hx, 25 + hy, INK).px(61 + hx, 25 + hy, INK).px(62 + hx, 25 + hy, INK)
  return s.px(68 + hx, 35 + hy, INK).px(67 + hx, 35 + hy, INK).px(68 + hx, 36 + hy, INK).px(67 + hx, 39 + hy, INK).px(66 + hx, 40 + hy, INK).px(65 + hx, 40 + hy, INK).px(66 + hx, 34 + hy, COAL[0]).px(67 + hx, 34 + hy, COAL[0])
}

const feather = (base: Ramp, gapX: number, gapY: number) => (x: number, y: number): Ramp => { const row = Math.floor(y / gapY), u = (((x + row * 2) % gapX) + gapX) % gapX, v = ((y % gapY) + gapY) % gapY; return (v === gapY - 1 && u > 0 && u < gapX - 1) || (u === 0 && v < gapY - 1) ? dim(base) : base }

const RAVEN: Ramp = ['#a9c0ee', '#6078b0', '#3b476c', '#282d43', '#1c1e2c', '#14151e']
/** Longues plumes d'une aile ouverte, en rayons depuis l'épaule. */
const quills = (base: Ramp, x0: number, y0: number, from: number) => (x: number, y: number): Ramp => {
  const far = Math.hypot(x - x0, y - y0), a = Math.atan2(y - y0, x - x0) * 9
  return far > from ? (((a % 1.6) + 1.6) % 1.6 < 0.45 ? dim(base, 2) : base) : feather(base, 4, 3)(x, y)
}
function ravenFlying(): Sheet {
  const s = new Sheet(54, 38)
  sculpt(s, [[[[27, 22], [18, 10], [8, 1.6], [10, 8], [4.6, 7], [9, 13], [5, 14.6], [12, 19], [20, 26]], 4]], quills(RAVEN, 26, 22, 9), { darker: 1 })
  sculpt(s, [[[[15, 21], [6, 21.6], [1, 24], [3, 26.6], [1.6, 29], [7, 30], [16, 28]], 2.4]], RAVEN, { darker: 1, fur: [0.7, 0.1] })
  for (const x of [22, 27]) s.limb([[x, 28], [x - 3, 32], [x - 5, 32.6]], 0.6, 'grey', { shade: 1 })
  sculpt(s, [[[[12, 24], [20, 19], [31, 17.6], [39, 18], [40, 23], [31, 28.6], [18, 29]], 7], [[[35, 18], [39.6, 13.6], [44.6, 14], [47, 18], [44.6, 22.4], [38, 24]], 5]], RAVEN)
  sculpt(s, [[[[23, 24], [16.6, 13], [17, 1.6], [21, 6.6], [23.4, 1], [26.4, 7], [29.6, 2.6], [31.6, 9.4], [35.6, 7.4], [36, 20], [30, 25]], 4.6]], quills(RAVEN, 30, 25, 10))
  sculpt(s, [[[[46, 14.6], [50, 16], [52.8, 19.4], [51, 19.8], [46, 19]], 2]], rampOf('black'))
  sculpt(s, [[[[45.6, 19], [49.6, 20.6], [49, 22.4], [45, 21.6]], 1.4]], rampOf('black'), { darker: 1 })
  return eye(s, 42, 16, '#6a4a30')
}
function raven(): Sheet {
  const s = new Sheet(38, 34), G = 32
  const ink = RAVEN
  for (const x of [16, 20]) { s.limb([[x, 25], [x + 1, G - 1]], 0.6, 'grey', { shade: 1 }); s.px(x + 2, G, INK).px(x + 3, G, INK).px(x + 4, G, INK).px(x, G, INK).px(x - 1, G, INK).px(x + 1, G, INK) }
  sculpt(s, [[[[10, 20], [4, 25], [0.6, 30], [4, 31.4], [9, 28], [14, 24]], 2.4]], ink, { darker: 1, fur: [0.7, 2.4] })
  sculpt(s, [[[[8, 24], [10, 16], [17, 10.6], [24, 9.6], [28, 14], [27, 20.6], [21, 26], [13, 27]], 8], [[[20, 13], [21.6, 6.6], [25.6, 4], [29.6, 5.4], [30.6, 9.4], [28, 14.6]], 5]], ink, { bumps: [[25, 17, 3, 4, 0.8]] })
  // Gorge hérissée
  for (const [x, y] of [[27, 13], [28, 15], [26, 16], [27, 18]]) s.px(x!, y!, ink[1]).px(x! + 1, y! + 1, ink[4])
  sculpt(s, [[[[3.4, 28.6], [8, 19], [14, 13.6], [20, 14], [22, 18], [18, 23], [11, 26.6]], 5]], feather(ink, 4, 3), {})
  for (const [x, y] of [[9, 23], [7, 26], [12, 23], [10, 25]]) s.px(x!, y!, ink[5]).px(x! - 1, y! + 1, ink[5])
  sculpt(s, [[[[29, 5.6], [33, 6.4], [36.8, 9.8], [36.4, 11.2], [33, 10.4], [29, 10.6]], 2]], rampOf('black')); for (let x = 30; x < 36; x++) s.px(x, x > 33 ? 10 : 9, INK)
  return eye(s, 26, 7, '#6a4a30')
}

const plum: Ramp = ['#c49a72', '#96704f', '#70503a', '#523a2c', '#3a2923', '#291e1c'], bare: Ramp = ['#ffc8b8', '#ec9a88', '#cc7064', '#a04c48', '#743438', '#50262c']
/** Tête chauve et bec crochu, décalés de (dx, dy). */
function vultureHead(s: Sheet, dx = 0, dy = 0): Sheet {
  const p = (x: number, y: number, color: string) => s.px(x + dx, y + dy, color)
  sculpt(s, [[shift([[32, 6.6], [34, 2.6], [38, 1.6], [41.4, 3.6], [41.4, 7.6], [37, 9.6], [33.6, 9]], dx, dy), 3.6]], bare)
  sculpt(s, [[shift([[40, 3], [44, 3.6], [46.6, 7], [46, 11.4], [44, 8.6], [40, 8.4]], dx, dy), 2]], rampOf('straw')); p(42, 5, INK)
  p(34, 7, bare[4]); p(35, 8, bare[4]); p(36, 5, INK)
  eye(s, 37 + dx, 4 + dy, '#c8501c'); p(36, 3, INK); p(37, 3, INK)
  return p(38, 3, INK)
}
/** En vol, l'enclume dans les serres. */
function vultureFlying(): Sheet {
  const s = new Sheet(66, 46)
  const wing = (x0: number, y0: number, from: number) => (x: number, y: number): Ramp => (Math.hypot(x - x0, y - y0) > from ? quills(COAL, x0, y0, 0)(x, y) : feather(plum, 5, 4)(x, y))
  sculpt(s, [[[[31, 26], [20, 14], [7, 1.6], [10, 9], [3, 7], [8.6, 14.6], [2.6, 15.6], [10, 21], [6, 23.6], [20, 30]], 5]], wing(30, 26, 14), { darker: 1 })
  sculpt(s, [[[[18, 27], [8, 28], [2, 31], [4, 33], [2.4, 36], [9, 37], [19, 34]], 2.6]], COAL, { fur: [0.7, 0.1] })
  sculpt(s, [[[[14, 30], [23, 24], [36, 22], [46, 23], [46, 29], [36, 35], [21, 36]], 9]], feather(plum, 4, 3))
  for (const x of [27, 34]) { s.limb([[x, 34], [x + 3, 39], [x + 3, 42]], 0.9, 'grey', { shade: 1 }); s.px(x + 1, 43, INK).px(x + 3, 44, INK).px(x + 5, 43, INK).px(x + 2, 43, tone('grey')).px(x + 4, 43, tone('grey')) }
  sculpt(s, [[[[26, 29], [18, 15], [18, 1.6], [23, 8], [25.6, 1], [29.6, 8], [33, 1.6], [36, 9.4], [40.6, 5], [42.6, 16], [41, 27], [33, 31]], 5.4]], wing(34, 31, 17))
  sculpt(s, [[[[46, 23], [49, 19], [50, 16], [54, 17], [54, 22], [49, 27]], 2.6]], bare)
  sculpt(s, [[[[40, 24], [43, 20], [48, 20], [51, 23.6], [49, 28], [44, 29.6], [40.6, 28]], 5]], SNOW, { fur: [1.2, 1.2] })
  return vultureHead(s, 17, 12)
}
const anvil = (): Sheet => new Sheet(20, 13).stamp(0, 0, ['.kkkkkkkkkkkkkkkkkk.', 'kwwwwwwllllllllllmmk', '.kllmmmmmmmmmmmmmdk.', '..kkkkmmmmmmmmdkkk..', '......klmmmmdk......', '......klmmmmdk......', '.....klmmmmmmdk.....', '....klmmmmmmmmdk....', '...klmmmmmmmmmmdk...', '...kddddddddddddk...', '...kkkkkkkkkkkkkk...'], keys('slate', { w: '#b8b6cc' }))
function vulture(): Sheet {
  const s = new Sheet(48, 46), G = 44
  for (const x of [19, 25]) { sculpt(s, [[[[x - 2, 33], [x + 3, 33], [x + 2, 38], [x - 0.6, 38]], 2]], plum, { darker: 1 }); s.limb([[x + 0.6, 38], [x + 0.6, G - 2]], 0.7, 'grey', { shade: 1 }); for (const i of [-2, 0, 2, 4]) s.px(x + i, G - 1, tone('grey', 2)).px(x + i, G, INK).px(x + i + 1, G, INK) }
  sculpt(s, [[[[13, 32], [7, 38], [6, 42], [11, 42.4], [17, 36]], 2.4]], COAL, { fur: [0.7, 1.9] })
  sculpt(s, [[[[9, 33], [10, 21], [16, 13], [25, 11], [32, 15], [33.6, 25], [29, 33.6], [21, 37.4], [13, 37]], 9]], feather(plum, 4, 3))
  // Aile repliée : couvertures en écailles, puis longues rémiges noires
  sculpt(s, [[[[4.6, 39], [7.6, 26], [12, 16], [19, 13.4], [25, 19], [24, 29], [17, 36], [9, 41]], 7]], (x, y) => (y > 27 + (x - 14) * 0.3 ? COAL : feather(plum, 5, 4)(x, y)))
  for (const [x0, y0] of [[10, 31], [13, 31], [16, 31], [19, 31]]) for (let i = 0; i < 8; i++) { const x = Math.round(x0! - i * 0.5), y = y0! + i; if (s.get(x, y) && s.get(x, y) !== INK) s.px(x, y, i % 4 ? COAL[5] : COAL[1]) }
  sculpt(s, [[[[31, 14], [34.4, 10], [33.6, 6], [37.4, 5], [39, 10], [36.6, 16]], 2.6]], bare)
  sculpt(s, [[[[24, 14], [28, 10.6], [34, 10.6], [38, 14], [37, 19], [31, 21.4], [25.6, 19]], 5]], SNOW, { fur: [1.2, 1.2] })
  return vultureHead(s).px(35, 11, bare[4]).px(36, 11, bare[4]) as Sheet
}

/** La moufette ; `spray` : elle tourne le dos et lève la queue. */
function skunk(spray = false): Canvas {
  const s = new Sheet(54, 42), G = 40
  if (spray) s.sun = -1
  const hind: Point[] = [[12, 28], [20, 27], [21, 34], [18.6, 36.6], [20.4, G], [13, G], [13.4, 36.6], [11.6, 33]], fore: Point[] = [[31, 27], [36.4, 27], [35.6, 35], [37.6, G], [31.6, G], [32, 35]]
  sculpt(s, [[shift(hind, 6, -0.5), 3]], COAL, { darker: 1 }); sculpt(s, [[shift(fore, 5, -0.5), 3]], COAL, { darker: 1 })
  // Panache : deux longues mèches blanches
  sculpt(s, [[spray ? [[14, 29], [9, 23], [7, 15], [2, 9], [4, 2.6], [12, 0.8], [21, 2], [24, 8], [20, 14], [17, 19], [19, 25]] : [[13, 29], [6, 26], [2, 18], [2.6, 8], [8, 1.6], [16, 1.6], [20, 7], [18.6, 13], [15, 17], [18, 23]], 6]], (x, y) => { const c = (spray ? 12 : 9.6) + Math.sin(y * 0.22) * 1.6 + (y < 8 ? (8 - y) * 0.5 : 0); return Math.abs(x - c) < 2.6 + (y < 10 ? 1.4 : 0) ? SNOW : COAL }, { fur: [1, 1.35] })
  const back = (x: number) => 19.4 + ((x - 25) / 14) ** 2 * 3.4
  sculpt(s, [[[[11.4, 34], [11.4, 25], [17, 20], [26, 18.6], [35, 21], [39, 27.6], [35, 34], [22, 35.4]], 8], [hind, 4, 4], [fore, 3, 5]], (x, y) => (y > back(x) + 1 && y < back(x) + 4.6 && x < 37 ? SNOW : COAL), { fur: [0.7, 0.25] })
  sculpt(s, [[[[36, 20.6], [36.4, 16.6], [39.4, 16], [40.6, 20]], 1.8]], COAL); s.px(38, 18, PINK[3])
  sculpt(s, [[[[34, 25], [37, 20], [42, 19.4], [46, 22.4], [51.6, 27.6], [51, 30], [44, 32], [37, 31]], 5, 1]], (x, y) => (Math.abs(y - 20.6 - (x - 38) * 0.62) < 0.9 && x < 49 ? SNOW : COAL), { fur: [0.3, 0.5] })
  eye(s, 43, 25, '#5a3a24')
  s.rect(50, 27, 2, 2, PINK[3]).px(50, 27, PINK[1]).px(48, 30, INK).px(47, 30, INK)
  return spray ? s.flipped() : s
}
function stink(): Sheet {
  const s = new Sheet(30, 24), gas: Ramp = ['#e4f0a0', '#bcd468', '#94b04a', '#6c8a3a', '#4c682e', '#344a24']
  sculpt(s, [[[[1.6, 15], [5, 9.6], [11, 9], [14, 14], [11, 20], [5, 20]], 6], [[[7, 9], [11, 2.6], [18, 1.6], [22, 7], [19, 13], [11, 14]], 7, 1], [[[18, 11], [22, 6.4], [28, 9], [28, 15.6], [23, 19], [18, 16]], 6], [[[10, 15], [15, 11], [21, 14], [20, 21], [14, 22.4], [10, 20]], 6, 1]], gas)
  // Volutes
  for (const [x, y] of [[10, 6], [19, 9], [5, 13], [14, 15]] as const) s.stamp(x, y, ['.lll', 'l..l', '..l.'], { l: gas[4] })
  return s
}

/** La poule aux œufs d'or ; `flap` : aile levée, elle pond. */
function hen(flap = false): Sheet {
  const s = new Sheet(42, 42), G = 40
  const gold: Ramp = ['#fff2ae', '#ffd75e', '#e8ae30', '#b87f1e', '#835617', '#573a18']
  for (const x of [18, 23]) { sculpt(s, [[[[x - 2, 29], [x + 3.4, 29], [x + 2, 33.6], [x - 0.4, 33.6]], 2]], gold, { darker: 1 }); s.limb([[x + 0.6, 33], [x + 0.6, G - 2]], 0.7, 'orange', { shade: 1 }); for (const i of [-2, -1, 0, 1, 2, 3, 4]) s.px(x + i, G, INK).px(x + i, G - 1, i % 2 ? tone('orange') : tone('orange', 2)) }
  // Faucilles de la queue
  for (const [p, d] of [[[[11, 22], [5, 20], [1, 13], [2, 6], [5, 11], [9, 16], [14, 19]], 2], [[[12, 22], [7, 15], [6, 6], [9, 2], [10.6, 9], [13, 14], [17, 19]], 1], [[[13, 23], [11.6, 14], [13, 6], [16, 5], [16.4, 11], [19, 19]], 0]] as [Point[], number][]) sculpt(s, [[p, 2.4]], gold, { darker: d, fur: [0.4, 1.3] })
  sculpt(s, [[[[8, 24], [11, 19], [18, 20], [24, 14], [28, 9], [33, 11], [35, 19], [32, 27], [25, 32.6], [16, 32], [10, 28.6]], 9]], (x, y) => (x > 22 && y < 19 ? gold : feather(gold, 4, 3)(x, y)), { bumps: [[31, 21, 4, 5, 1]] })
  // Camail : longues plumes du cou
  for (const [x, y] of [[25, 15], [28, 14], [31, 15], [26, 18], [29, 18], [32, 18]]) s.px(x!, y!, gold[0]).px(x!, y! + 1, gold[1]).px(x! - 1, y! + 2, gold[4])
  if (flap) sculpt(s, [[[[14, 27], [8.6, 18], [6.4, 7.6], [10.6, 11.4], [11.4, 4.6], [15.6, 10], [18, 5], [20.6, 13], [25, 22], [21, 28.6]], 4.4]], quills(gold, 20, 28, 11))
  else sculpt(s, [[[[9.6, 23.6], [14, 20.6], [21, 21.6], [25.6, 24.6], [22, 29], [15, 29.6], [10, 27]], 4.4]], feather(gold, 4, 3))
  if (!flap) for (const [x, y] of [[11, 26], [13, 28], [16, 28]]) for (let i = 0; i < 4; i++) s.px(x! + i, y!, gold[i === 3 ? 5 : 4])
  sculpt(s, [[[[26.4, 8], [25.4, 3], [28, 4.4], [29, 0.8], [31, 3.6], [33.4, 1.4], [34, 4.4], [36, 4], [35, 8]], 2]], rampOf('red'))
  sculpt(s, [[[[26, 13], [26.4, 8.4], [30, 6], [34.6, 7], [36, 10.6], [34, 14.4], [29, 15.4]], 4.4]], gold)
  sculpt(s, [[[[35, 8.4], [40.4, 11], [38.4, 12], [35, 12.4]], 1.6]], rampOf('orange')); s.px(36, 11, INK).px(37, 11, INK).px(38, 11, INK)
  sculpt(s, [[[[33, 12.6], [36, 12.6], [36, 17], [34, 18.4], [32.6, 16]], 1.6]], rampOf('red')); s.px(30, 11, rampOf('red')[1]).px(31, 12, rampOf('red')[2]).px(30, 12, rampOf('red')[3])
  return eye(s, 32, 9, '#7a3a14').px(20, 22, '#ffffff').px(34, 21, '#ffffff')
}

function egg(): Sheet {
  const s = new Sheet(14, 16)
  sculpt(s, [[[[6.5, 1.4], [10.4, 5], [12, 9.6], [10, 13.6], [6.5, 14.6], [3, 13.6], [1.2, 9.6], [2.8, 5]], 7]], ['#fff6c8', '#ffe07a', '#f0b832', '#c88a20', '#935f18', '#633f16'])
  return s.px(4, 5, '#ffffff').px(5, 4, '#ffffff').px(4, 6, '#ffffff')
}

/** La mule et ses deux sacoches ; `kick` : elle tourne le dos et rue. */
function mule(kick = false): Canvas {
  const s = new Sheet(kick ? 84 : 76, 66), G = 64
  if (kick) s.sun = -1
  const hide: Ramp = ['#d8b896', '#b08e70', '#8a6c54', '#684f3e', '#4a372d', '#332622'], mealy: Ramp = ['#fff4e2', '#ecdcc4', '#cdb79c', '#a38e78', '#7a685a', '#584a42'], mane: Ramp = ['#7a6458', '#54423a', '#3a2d2a', '#2a2022', '#1e181a', '#161214']
  const X = kick ? 8 : 0
  const at2 = (p: readonly Point[]) => shift(p, X)
  const hind: Point[] = kick ? [[7, 27], [18, 27], [17, 36], [8, 40], [0, 42], [-5, 45], [-7, 42], [-1, 38], [5, 35], [6, 31]] : [[8, 28], [19, 27], [20, 37], [16, 43], [15.4, 58], [10.6, 58], [11, 44], [8.4, 37]]
  const fore: Point[] = [[40, 31], [49, 30], [48, 40], [46, 46], [45.4, 58], [40.8, 58], [41, 46], [39.6, 39]]
  const coat = (x: number, y: number): Ramp => (y > 50 ? mane : y > 37 && x > 18 + X && x < 42 + X ? mealy : hide)
  const hoof = (x: number, d = 0) => sculpt(s, [[[[x, 57.6], [x + 5, 57.6], [x + 6.2, G], [x - 0.8, G]], 2]], COAL, { darker: d })
  sculpt(s, [[at2(shift(hind, kick ? 3 : 7, kick ? 4 : -0.6)), 3]], coat, { darker: 2 }); sculpt(s, [[at2(shift(fore, 7, -0.6)), 3]], coat, { darker: 2 }); hoof(47.6 + X, 1); if (!kick) hoof(17.4 + X, 1)
  // Queue fine, à toupet
  if (kick) { s.limb([[9 + X, 25], [4 + X, 20], [2 + X, 14]], 0.9, 'brown', { shade: 0 }); sculpt(s, [[at2([[0.6, 15], [3.4, 15], [5, 8], [2.6, 3], [-0.6, 8]]), 2]], mane, { fur: [0.8, 1.5] }) }
  else { s.limb([[8, 29], [5, 34], [4.6, 40]], 0.9, 'brown', { shade: 0 }); sculpt(s, [[[[3.2, 39], [6, 39], [7, 47], [4.8, 52], [2.4, 46]], 2]], mane, { fur: [0.8, 1.5] }) }
  const body: Point[] = kick ? [[6, 33], [7, 25], [14, 21], [24, 25], [34, 28], [43, 27], [51, 31], [50, 41], [43, 46], [32, 44], [20, 40], [10, 38]] : [[7, 36], [8, 28], [14, 24.6], [24, 26], [34, 26], [43, 23.6], [50, 28], [50, 38], [44, 43], [33, 45], [20, 43], [10, 41]]
  const neck: Point[] = kick ? [[41, 29], [47, 23], [54, 17], [61, 21], [58, 28], [51, 39], [44, 38]] : [[40, 27], [46, 18], [52, 9], [60, 13], [58, 21], [52, 36], [44, 36]]
  sculpt(s, [[at2(body), 11], [at2(neck), 6, 1], [at2(hind), 4.4, 5], [at2(fore), 3.8, 6]], coat, { bumps: [[14 + X, 31, 5, 6, 1.4], [45 + X, 34, 4, 6, 1.4], [30 + X, 35, 3, 7, -0.8]] })
  hoof(40 + X); if (kick) sculpt(s, [[at2([[-7, 40], [-2, 38.4], [0, 44], [-6, 48], [-9.4, 45]]), 2]], COAL)
  else hoof(9.8)
  const [hx, hy] = kick ? [3 + X, 8] : [X, 0]
  // Crinière en brosse, longues oreilles, tête à bout clair
  sculpt(s, [[kick ? at2([[40, 28], [46, 20], [54, 13.6], [58, 15], [52, 21], [45, 29]]) : [[39.4, 27], [44, 17], [50.6, 6.6], [54.6, 8], [49, 18], [44, 28]], 2]], mane, { fur: [0.9, 0.5] })
  sculpt(s, [[shift([[57, 8], [58, 1], [60.4, -3], [62.4, 1], [61.4, 8]], hx, hy + 4), 2]], hide, { darker: 2 })
  sculpt(s, [[shift([[51, 13], [53, 7.4], [58, 6], [63, 9.4], [70, 17], [72.6, 21], [71, 25], [66, 25.4], [60, 21.6], [54, 20]], hx, hy), 5]], (x, y) => (x > 66 + hx ? mealy : Math.hypot(x - 60 - hx, y - 12 - hy) < 2.6 ? mealy : hide), { bumps: [[58 + hx, 16 + hy, 3, 3, 0.8]] })
  sculpt(s, [[shift([[52.4, 9], [51, 1], [52.6, -3.4], [55.4, 0], [56.6, 7.6]], hx, hy + 4), 2]], (x, y) => (Math.abs(x - 53.6 - hx) < 0.9 && y > 3 + hy ? PINK : hide))
  eye(s, 60 + hx, 12 + hy); s.px(70 + hx, 19 + hy, INK).px(69 + hx, 23 + hy, INK).px(68 + hx, 23 + hy, INK).px(67 + hx, 22 + hy, INK)
  // Licol rouge, sangle et sacoches d'où l'or dépasse
  for (let i = 0; i < 8; i++) s.px(65 + hx - Math.round(i / 4), 13 + hy + i, tone('red', i % 3 ? 1 : 0))
  const [bx, by] = kick ? [20 + X, 22] : [21, 24]
  s.stamp(bx + 1, by - 2, ['.yy.y..yy..', 'ywyyyyywyy.', 'yyoyyyoyyoy'], { y: tone('gold', 0), w: '#fff6c8', o: tone('gold', 1) })
  s.spans([[by + 1, bx, bx + 13], [by + 3, bx - 1, bx + 14], [by + 13, bx, bx + 13]], 'leather', { shade: 3 }).stamp(bx, by + 3, ['dddddddddddddd', '.............', '.....kkk......', '.....kyk......', '.....kkk......'], keys('leather', { y: tone('gold', 0) }))
  return kick ? s.flipped() : s
}

/** La tortue ; `spin` : rentrée dans sa carapace, elle glisse. */
function turtle(spin = false): Sheet {
  const s = new Sheet(spin ? 40 : 56, spin ? 22 : 30), G = spin ? 21 : 28, X = spin ? -8 : 0, Y = spin ? 1.4 : 0
  const shell: Ramp = ['#e6c878', '#c29a50', '#94703a', '#6c4f2c', '#4a3622', '#33261c'], skin: Ramp = ['#d8d29a', '#b0a86c', '#86804e', '#625e3c', '#46432e', '#302e22'], horn: Ramp = ['#8a6a44', '#664c32', '#4a3626', '#36281e', '#281e18', '#1c1614']
  const scales = (x: number, y: number): Ramp => ((x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 ? dim(skin) : skin)
  if (!spin) {
    const paw = (x: number, d = 0) => sculpt(s, [[[[x, 19], [x + 6, 19], [x + 6.6, 24], [x + 7.6, G], [x - 0.4, G], [x + 0.4, 24]], 3]], scales, { darker: d })
    paw(15, 2); paw(34, 2)
    sculpt(s, [[[[8, 21], [3, 23], [0.8, 26], [5, 25.6], [10, 24]], 1.6]], skin, { darker: 1 })
    sculpt(s, [[[[38, 20], [41, 14], [44, 9], [47.6, 10], [46.6, 16], [44, 23]], 4], [[[43, 11], [44, 6], [48, 4.4], [52.4, 6.4], [54.6, 9.6], [53, 12.6], [48, 13.4]], 4.4, 1]], scales)
    eye(s, 49, 7); s.px(54, 9, INK).px(53, 11, INK).px(52, 11, INK).px(51, 11, INK).px(50, 10, INK)
    paw(9); paw(29)
  }
  // Dôme : écailles hautes, cernées de sombre
  sculpt(s, [[shift([[7, 21], [9, 12.6], [15, 5.6], [23, 2.4], [31, 3.4], [38, 9], [41, 16], [42, 21], [33, 23.4], [16, 23.4]], X, Y), 11]], (x, y) => {
    const px = x - X - 24, py = y - Y, row = py < 9 ? 0 : 1, u = (((px * (row ? 1 : 1.25) + (row ? 0 : 5)) % 10) + 10) % 10
    return py > 18.4 ? horn : u < 1.2 || Math.abs(py - 9 - Math.abs(px) * 0.1) < 0.8 ? horn : Math.abs(u - 5.4) < 1.5 && (row ? py > 11 && py < 16 : py > 4 && py < 7.6) ? horn : shell
  })
  for (let x = 9; x < 41; x += 4) s.px(Math.round(x + X), Math.round(20 + Y), shell[1]).px(Math.round(x + 1 + X), Math.round(20 + Y), shell[2])
  if (spin) for (const x of [8, 9, 10, 27, 28, 29]) s.px(x, G - 1, INK)
  return s
}

/** Le serpent à sonnette, lové ; `strike` : il se détend, gueule ouverte. */
function rattlesnake(strike = false): Sheet {
  const s = new Sheet(strike ? 72 : 46, 40), G = 38
  const sand: Ramp = ['#f4dcaa', '#d8b67c', '#b08c58', '#86683f', '#5f4a30', '#433526'], back: Ramp = ['#b07c4c', '#8a5a36', '#684026', '#4c2e1e', '#362218', '#281a14']
  // Losanges du dos, le long de chaque anneau
  const skin = (y0: number, step = 7) => (x: number, y: number): Ramp => (Math.abs((((x % step) + step) % step) - step / 2) + Math.abs(y - y0) * 0.9 < 2.7 ? back : sand)
  const rattle = (x: number, y: number) => { for (let i = 0; i < 4; i++) s.stamp(x + (i % 2), y - i * 3, ['.kkk.', 'kllmk', 'kmmdk'], keys('straw')); s.stamp(x + 1, y - 11, ['.k.', 'klk'], keys('straw')) }
  s.limb([[10, 32], [5, 28], [5, 21]], 1.6, 'worn', { shade: 1 }); rattle(3, 17)
  const ring = (cx: number, cy: number, rx: number, ry: number, d = 0) => sculpt(s, [[Array.from({ length: 10 }, (_, i): Point => [cx + rx * Math.cos((i * Math.PI) / 5), cy + ry * Math.sin((i * Math.PI) / 5)]), ry]], skin(cy - 1), { darker: d })
  if (strike) {
    ring(18, G - 5, 14.6, 4.8); ring(17, G - 11, 10, 4)
    sculpt(s, [[[[13, 27], [18, 20], [27, 15.4], [39, 13.6], [52, 13], [53, 19], [40, 20], [30, 22.6], [23, 28], [18, 31]], 4]], (x, y) => (y > 18 && x > 28 ? CREAM : skin(15)(x, y)))
    sculpt(s, [[[[50, 12.6], [54, 8], [60, 5.4], [66, 5], [67.4, 7.6], [61, 11], [55, 15.4]], 4]], (x, y) => (y > 9 + (60 - x) * 0.4 ? PINK : sand))
    sculpt(s, [[[[51, 16], [56, 16.6], [62, 21], [66, 25], [63.4, 26.4], [57, 24], [51, 20]], 3]], (_, y) => (y < 20 ? PINK : CREAM))
    for (const [x, y] of [[64, 8], [61, 10]] as const) s.stamp(x, y, ['ww', 'ww', '.w', '.w'], { w: '#ffffff' })
    s.limb([[58, 17], [66, 17], [70, 15]], 0.5, 'red', { shade: 0 }).px(71, 18, tone('red')).px(70, 17, tone('red'))
    return eye(s, 57, 7, '#e0a020').px(56, 6, INK).px(58, 6, INK) as Sheet
  }
  ring(24, G - 5, 18, 5); ring(23, G - 11.6, 14, 4.4); ring(24, G - 17, 9.6, 3.6)
  sculpt(s, [[[[22, 21], [25, 14.6], [30, 10], [34, 11], [32, 17], [30, 23]], 3.4]], (x, y) => (x > 29.6 + (14 - y) * 0.2 ? CREAM : skin(16)(x, y)))
  sculpt(s, [[[[27, 9], [29, 5], [34, 3.6], [39.4, 6], [43, 8.6], [42, 11], [36, 12.4], [30, 12.6]], 4]], (x, y) => (y > 10 ? CREAM : Math.abs(y - 8.4 + (x - 34) * 0.15) < 0.9 && x < 36 ? back : sand))
  s.px(42, 10, INK).px(41, 10, INK).px(40, 10, INK).px(39, 10, INK).px(43, 11, tone('red')).px(44, 12, tone('red')).px(45, 11, tone('red')).px(45, 13, tone('red'))
  return eye(s, 36, 6, '#e0a020').px(35, 5, INK).px(36, 5, INK).px(37, 5, INK) as Sheet
}

/** Le castor ; `toss` : dressé, il vient de lancer sa bûche. */
function beaver(toss = false): Sheet {
  const s = new Sheet(56, 44), G = 42
  const fur: Ramp = ['#d49a64', '#a87042', '#82522f', '#603b25', '#442a1e', '#301f19'], belly: Ramp = ['#ecc698', '#caa070', '#a27a50', '#785838', '#563f2b', '#3e2e22'], tail: Ramp = ['#8e8088', '#6a5e68', '#4e444e', '#3a323c', '#2a242c', '#1e1a20']
  // Queue plate, quadrillée
  sculpt(s, [[toss ? [[18, 33], [11, 32], [4, 34], [0.8, 38], [4, G], [12, G], [19, 40]] : [[18, 33], [11, 30], [4, 31], [0.8, 35], [4, 39.6], [12, 41], [19, 39]], 4]], (x, y) => ((x + y) % 4 === 0 || (x - y + 80) % 4 === 0 ? dim(tail) : tail))
  const foot = (x: number, d = 0) => sculpt(s, [[[[x, 37.6], [x + 7, 37], [x + 11.4, 40], [x + 11, G], [x, G]], 2]], COAL, { darker: d })
  foot(25, 1)
  sculpt(s, [[[[14, 36], [15, 26], [20, 18.6], [28, 14.6], [36, 17], [40, 25], [39, 34], [34, 40], [23, 41], [16, 40]], 11]], (x, y) => (x > 33 - (y - 28) * 0.1 && y > 21 ? belly : fur), { fur: [0.7, 0.9] })
  foot(18)
  sculpt(s, [[[[28, 10], [30, 5.4], [36, 3.4], [43, 5], [49, 9.6], [51, 13.4], [48, 17], [41, 19], [33, 18.6], [28.4, 15]], 7]], (x, y) => (x > 43 && y > 11 ? belly : fur), { fur: [0.5, 0.4] })
  sculpt(s, [[[[30, 7.4], [30, 3], [33, 1.8], [35, 4.6], [33.6, 8]], 2]], fur); s.px(32, 4, fur[4]).px(32, 5, fur[4])
  eye(s, 42, 8); s.rect(49, 9, 3, 3, INK).px(49, 9, COAL[1])
  s.stamp(46, 16, ['kkkkk', 'kwkwk', 'kwkwk', 'kykyk', '.kkk.'], { k: INK, w: '#fff8e4', y: '#e8b860' })
  const arm = (p: Point[]) => sculpt(s, [[p, 2.6]], (x) => (x > 45 ? COAL : fur))
  if (toss) arm([[31, 23], [36, 21], [43, 17.4], [50, 19.4], [51, 22.6], [44, 23], [37, 28]])
  else {
    arm([[31, 24], [36, 23], [42, 27], [46, 28], [46, 31], [40, 31.6], [34, 29]])
    // Sa bûche, déjà rongée
    s.limb([[43, 36], [48, 21]], 2.6, 'wood', { shade: 2 }).disc(48.4, 20.4, 2.4, 1.7, 'cream', { shade: 1 })
    arm([[35, 27], [41, 28.6], [46.6, 30], [46, 32.6], [39, 33]])
  }
  // Mètre de charpentier sur l'oreille
  return s.stamp(26, 8, ['kkkkkkkkk', 'kyyoyyoyk', 'kkkkkkkkk'], { k: INK, y: tone('gold', 0), o: tone('gold', 2) }) as Sheet
}
const log = (): Sheet => {
  const s = new Sheet(24, 12).limb([[5, 6], [18, 6]], 4, 'wood', { shade: 2 }).disc(19, 6, 2.6, 4, 'cream', { shade: 1 })
  s.px(19, 5, tone('wood', 2)).px(19, 6, tone('wood', 2)).px(20, 6, tone('wood', 1))
  for (const [x, y, w] of [[4, 4, 6], [8, 7, 6], [3, 8, 4]] as const) s.rect(x, y, w, 1, tone('wood', 2))
  return s
}

/** Le grizzly ; `maul` : debout, une patte levée. */
function grizzly(maul = false): Sheet {
  const s = new Sheet(maul ? 74 : 88, maul ? 88 : 58), G = maul ? 86 : 56
  const fur: Ramp = ['#d8a468', '#ab7644', '#825432', '#5f3c27', '#432b20', '#2f201a'], pale: Ramp = ['#f0cc94', '#cba068', '#a07848', '#765636', '#543e2a', '#3c2e22']
  const claws = (x: number, y: number, dir: 1 | -1 = 1) => { for (const i of [0, 2, 4]) s.px(x + i * dir, y, CREAM[0]).px(x + i * dir, y + 1, CREAM[2]) }
  if (maul) {
    const leg = (x: number, d = 0) => sculpt(s, [[[[x, 60], [x + 15, 60], [x + 15, 72], [x + 14, 79], [x + 20, 82], [x + 20, G], [x + 1, G], [x + 1, 74]], 6]], (_, y) => (y > 78 ? dim(fur) : fur), { darker: d, fur: [0.7, 1.4] })
    sculpt(s, [[[[34, 34], [44, 32], [54, 38], [63, 42], [65, 48], [58, 50], [48, 48], [38, 46]], 5]], fur, { darker: 2, fur: [0.7, 0.5] })
    leg(30, 1)
    sculpt(s, [[[[12, 66], [13, 50], [17, 36], [24, 27], [36, 25], [46, 32], [49, 46], [48, 60], [43, 70], [30, 74], [18, 73]], 16]], (x, y) => (x > 34 + Math.abs(y - 52) * 0.12 ? pale : fur), { fur: [0.9, 1.2] })
    leg(13); claws(28, G - 1); claws(45, G - 1)
    // La patte qui va s'abattre
    sculpt(s, [[[[25, 34], [34, 29], [42, 22], [52, 10], [58, 4], [65, 5], [68, 11], [63, 17], [54, 26], [44, 38], [33, 43]], 7, 2]], (x, y) => (Math.hypot(x - 62, y - 10) < 3.6 ? dim(fur, 2) : fur), { fur: [0.7, 2.3] })
    for (const [x, y] of [[59, 1], [63, 0], [67, 2], [70, 6]] as const) s.stamp(x, y, ['.w', 'w.', 'w.'], { w: CREAM[0] })
    sculpt(s, [[[[27, 27], [27, 18], [32, 11], [41, 9.4], [48, 13], [57, 19], [59, 23], [56, 26], [47, 28], [40, 32], [32, 32]], 9]], (x, y) => (x > 48 && y > 16 ? pale : fur), { fur: [0.6, 0.6] })
    // Gueule grande ouverte
    sculpt(s, [[[[45, 27], [52, 28], [57, 31], [55, 34.4], [47, 34], [43, 31]], 3]], pale)
    s.spans([[25, 46, 57], [28, 46, 56], [30, 47, 55]], 'red', { shade: 1, ink: false }).stamp(47, 25, ['w..w....w', 'w.......w'], { w: '#ffffff' }).stamp(48, 30, ['w.....w'], { w: '#ffffff' })
    sculpt(s, [[[[30, 14], [29, 8.6], [32, 6.4], [36, 8], [36, 12]], 2.4]], fur); s.px(32, 10, fur[4]).px(33, 10, fur[4])
    eye(s, 45, 15).px(44, 14, INK).px(45, 14, INK).px(46, 15, INK); s.rect(56, 18, 4, 3, INK).px(56, 18, COAL[1])
    return s
  }
  const hind: Point[] = [[7, 26], [23, 24], [25, 38], [20, 44], [19, 49], [23, 52], [23, G], [8, G], [8, 46], [6, 37]], fore: Point[] = [[47, 28], [61, 28], [60, 40], [57, 48], [62, 52], [62, G], [47, G], [47, 46], [45, 38]]
  const coat = (_: number, y: number): Ramp => (y > 45 ? dim(fur) : fur)
  sculpt(s, [[shift(hind, 9, -0.8), 5]], coat, { darker: 2, fur: [0.7, 1.4] }); sculpt(s, [[shift(fore, 9, -0.8), 5]], coat, { darker: 2, fur: [0.7, 1.4] })
  // Bosse d'épaule, dos argenté
  sculpt(s, [[[[4.6, 33], [6, 22], [14, 15], [26, 14], [37, 11], [47, 4.6], [56, 6.4], [63, 15], [64, 29], [55, 38], [40, 41.6], [22, 41.6], [9, 41]], 16], [hind, 6, 5], [fore, 6, 6]], (x, y) => (y > 45 ? dim(fur) : y < 13 + Math.sin(x * 0.7) * 1.4 + Math.abs(x - 50) * 0.14 && x > 12 ? pale : fur), { bumps: [[14, 27, 7, 7, 1.6], [52, 19, 7, 9, 1.8], [30, 28, 4, 9, -1.2]], fur: [0.9, 0.7] })
  claws(18, G - 1); claws(57, G - 1); claws(27, G - 2)
  sculpt(s, [[[[57, 20], [58, 12], [64, 7.4], [71, 8], [76, 13], [84, 19], [86, 23], [83, 27], [74, 28.6], [65, 30], [59, 27]], 8, 3]], (x, y) => (x > 75 && y > 14 ? pale : fur), { bumps: [[69, 13, 4, 3, 0.8]], fur: [0.6, 0.5] })
  for (const [x, d] of [[69, 1], [60, 0]] as const) sculpt(s, [[[[x, 10.6], [x - 0.6, 5.4], [x + 2.6, 3.4], [x + 6, 5.6], [x + 5.6, 10]], 2.4]], fur, { darker: d })
  s.px(62, 7, fur[4]).px(63, 7, fur[4]).px(63, 8, fur[4])
  eye(s, 74, 14); s.rect(83, 18, 4, 3, INK).px(83, 18, COAL[1]).px(84, 24, INK).px(83, 25, INK).px(82, 25, INK).px(81, 25, INK).px(80, 24, INK)
  return s
}

export const COMPANION_ART: Record<string, () => Canvas> = {
  'companion.armadillo': armadillo, 'companion.armadillo.attack': armadilloBall,
  'companion.raccoon': () => raccoon(), 'companion.raccoon.attack': () => raccoon(true),
  'companion.opossum': () => opossum(), 'companion.opossum.attack': () => opossum(true), 'companion.opossum.after': opossumDead,
  'companion.giraffe': () => giraffe(), 'companion.giraffe.attack': () => giraffe(true),
  'companion.coyote': () => coyote(), 'companion.coyote.attack': () => coyote('leap'), 'companion.coyote.night': () => coyote('howl'),
  'companion.buffalo': () => buffalo(), 'companion.buffalo.attack': () => buffalo(true),
  'companion.raven': raven, 'companion.raven.attack': ravenFlying,
  'companion.vulture': vulture, 'companion.vulture.attack': vultureFlying, 'companion.vulture.shot': anvil,
  'companion.skunk': () => skunk(), 'companion.skunk.attack': () => skunk(true), 'companion.skunk.shot': stink,
  'companion.rattlesnake': () => rattlesnake(), 'companion.rattlesnake.attack': () => rattlesnake(true),
  'companion.turtle': () => turtle(), 'companion.turtle.attack': () => turtle(true),
  'companion.beaver': () => beaver(), 'companion.beaver.attack': () => beaver(true), 'companion.beaver.shot': log,
  'companion.mule': () => mule(), 'companion.mule.attack': () => mule(true),
  'companion.grizzly': () => grizzly(), 'companion.grizzly.attack': () => grizzly(true),
  'companion.hen': () => hen(), 'companion.hen.attack': () => hen(true), 'companion.hen.shot': egg,
}
