import { clamp, hash, mix, rgb, scale, type Canvas } from './canvas'
import { road } from '../street/road'
import { Relief } from './relief'

/**
 * Bâtiments (128 × 60 pixels). `roof` est la couleur du toit ou de la corniche, qui change aux paliers visuels
 * élevés ; `tier` (1 à 5) ajoute des détails.
 */
interface BuildingArt {
  roof: string
  draw: (r: Relief, roof: string, tier: number) => void
}

const CREAM = '#ecdcb4'
const DARK = '#4d2c1c'

const COW = [
  '...h.h.................',
  '..hwwwh................',
  '..wwwwwwwwwwwwwwwwww...',
  '.wewwwwwbbbbwwwwbbbww..',
  '.wwwwwwwbbbbbwwwbbbbww.',
  'pppwwwwwbbbbbwwwwbbbw.w',
  'ppp.wwwwwbbbwwwwwwwww.w',
  '....wwwwwwwwwwwbbwwww.b',
  '....wwwwwwwwwwbbbbwww..',
  '....wwww.pp...wbbwwww..',
  '....ww.ww......ww.ww...',
  '....ww.ww......ww.ww...',
  '....bb.ww......bb.ww...',
  '....kk.kk......kk.kk...',
]
const STAR = ['....y....', '....y....', '...yYy...', 'yyyYYYyyy', '.yYYYYYy.', '..yYYYy..', '..yYyYy..', '.yYy.yYy.', '.yy...yy.']

const BUILDING_ART: Record<string, BuildingArt> = {
  dynamite: {
    roof: '#5a4a52',
    draw(r, roof, tier) {
      // Hangar de brique à trois pignons, cheminées, et le stock un peu trop près de la lanterne
      for (const x of tier >= 3 ? [14, 82] : [14]) r.area(x, 2, 7, 24, 2, r.boards('#c8684a', 4, 3)).area(x - 1, 1, 9, 3, 4, r.beam('#5a2a22'))
      r.area(8, 24, 84, 33, 0, r.boards('#a8503a', 4, 3))
      for (const x of [22, 50, 78]) r.shingles(x, 10, 12, 30, 15, 5, roof)
      r.sign(50, 26, 'BOUM', 8, '#7d1c1e', '#ffd24a', '#7d1c1e', '#4a1012')
      r.pane(14, 42, 14, 8, 0).door(44, 41, 13, 16, 0, '#6d4026').pane(72, 42, 14, 8, 0)
      r.stamp(102, 18, 9, ['..y.y..', '.y.o.y.', '..owo..', '.y.o.y.', '...k...', '...kk..', '....k..', '...k...', '.rrrrr.', 'rRrrrrd', 'rRrrrrd', 'cCcccce', 'cCcccce', 'cCcccce', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', 'rRrrrrd', '.ddddd.'], { y: '#ffd34a', o: '#ff8a2a', w: '#fffbe0', k: '#e8dcc0', r: '#d8402c', R: '#f07a5a', d: '#8c1f1c', c: '#f7e8c4', C: '#fffaf0', e: '#bfa67c' }, 0.4)
      if (tier >= 2) r.lantern(37, 40, 4)
      if (tier >= 3) r.barrel(114, 46)
    },
  },
  // La rue elle-même, vue de face : la chaussée file vers l'horizon
  roads: {
    roof: '#8a7e78',
    draw(r, _roof, tier) {
      r.area(0, 14, 128, 44, 0, (x, y) => { const z = 190 / (y - 8), q: [number, number, number] = [((x - 64) * z) / 62, 0, z]; return road(q, z / 62, tier, false) ?? rgb(hash(x, y, 3) > 0.9 ? '#e8b870' : '#d8a058') })
    },
  },
  telegraph: {
    roof: '#7a3a34',
    draw(r, roof, tier) {
      // Cabane bleue, guichet éclairé
      r.area(10, 24, 56, 33, 0, r.boards('#4f86a0', 5, 3)).shingles(38, 6, 26, 70, 19, 5, roof)
      r.sign(38, 26, 'MORSE', 6, '#ffe9a8', '#26506a', '#26506a', '#17303f')
      r.pane(15, 42, 16, 7, 0).door(44, 41, 13, 16, 0, '#8a4a2a').area(12, 50, 22, 2, 7, r.beam('#e0b27a')).area(4, 57, 72, 1, 8, r.beam('#b98a58'))
      // Poteaux, isolateurs de verre et fils qui pendent
      for (const x of [84, 118]) {
        r.post(x, 4, 3, 53, 8, '#a06a40')
        for (const y of tier >= 3 ? [9, 17] : [9]) {
          r.area(x - 7, y, 17, 2, 10, r.beam('#c98f58'))
          for (const d of [-6, -1, 7]) r.area(x + d, y - 3, 2, 3, 11, () => rgb('#8fe0d0'), 0.2)
        }
      }
      for (const [x0, y0, x1, y1] of [[55, 16, 79, 7], [92, 7, 113, 7]]) for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0)
        r.put(x, Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 4), rgb('#2a1c18'), 12)
      }
      // Éclair : les nouvelles vont vite
      r.stamp(97, 26, 9, ['....yyyy', '...yYYy.', '..yYYy..', '.yYYYyy.', 'yyyyYYy.', '...yYy..', '..yYy...', '..yy....', '.yy.....', '.y......'], { y: '#c98f1c', Y: '#ffe07a' }, 0.4)
      if (tier >= 2) r.lantern(37, 40, 4)
      if (tier >= 3) r.barrel(100, 46)
    },
  },
  prospector: {
    roof: '#d8c39a',
    draw(r, roof, tier) {
      r.post(35, 2, 2, 10, 2, '#8b6b3d')
      // Tente : pan éclairé, pan à l'ombre, ouverture sur l'intérieur
      for (let y = 8; y < 58; y++) {
        const half = Math.round((y - 8) * 0.55) + 1
        const inner = y > 24 ? Math.round((y - 24) * 0.3) : 0
        r.area(36 - half, y, half * 2, 1, 4 + (y - 8) * 0.12, (x) => {
          const side = x < 36 ? 1.06 : 0.8
          const seam = Math.abs(((x - 36) / half) * 4) % 1 < 0.6 / half ? 0.8 : 1
          return scale(rgb(roof), side * seam * (0.94 + hash(Math.floor(x / 5), Math.floor(y / 4), 6) * 0.1))
        })
        r.area(36 - inner, y, inner * 2, 1, -8, (x) => mix(rgb('#e09a44'), rgb('#2e1810'), clamp(Math.hypot(x - 36, y - 44) / 13)), 0.7)
        if (inner > 1) for (const x of [36 - inner - 2, 36 - inner - 1, 36 + inner, 36 + inner + 1]) r.put(x, y, scale(rgb(roof), 1.12), 8)
      }
      r.area(20, 40, 6, 6, 10, r.beam('#9a7a4a')).area(9, 54, 54, 1, 11, () => scale(rgb(roof), 0.7))
      // Feu de camp
      r.area(66, 54, 14, 3, 15, r.beam('#5a3420')).area(68, 56, 10, 2, 16, r.beam('#7a4a2c'))
      r.stamp(69, 43, 15, ['....o....', '...oo.o..', '...oyoo..', '..ooyyo..', '.ooyyyoo.', '.oyywyyo.', 'ooywwwyo.', 'oyywwwyyo', '.oyywyyo.', '..oyyyo..', '...ooo...'], { o: '#e0601c', y: '#ffb52e', w: '#fff2b0' }, 1)
      // Rivière et table de lavage
      for (let y = 47; y < 58; y++) {
        const half = Math.round(23 * Math.sqrt(1 - ((y - 54) / 8) ** 2))
        r.area(104 - half, y, half * 2, 1, 2, (x) => rgb((x + y * 3) % 11 < 4 && y % 2 ? '#9cd0e8' : y < 50 ? '#3f7aa8' : '#5596c4'), 0.6)
      }
      for (const x of [86, 118]) r.post(x, 38, 3, 17, 12, '#8d5a34')
      r.area(83, 35, 41, 5, 13, r.boards('#a87044', 5, 3)).area(83, 33, 41, 2, 14, r.beam('#c49460'))
      r.stamp(92, 27, 15, ['....gg.....', '..ggwgg.g..', '.gggggggGg.', 'ssssssssssss', '.ssssssssss.', '..SSSSSSSS..'], { g: '#e8b923', G: '#a87b10', w: '#fff3c4', s: '#9aa2ae', S: '#5f6672' }, 0.3)
      if (tier >= 2) r.stamp(110, 26, 15, ['...gwg...', '..ggggg..', '.ggwgggg.', 'ggggggGgg', 'bbbbbbbbb', '.bbbbbbb.', '..bbbbb..'], { g: '#e8b923', G: '#a87b10', w: '#fff3c4', b: '#7a4a2c' }, 0.3)
      if (tier >= 3) r.crate(56, 47).crate(3, 47)
    },
  },
  ranch: {
    roof: '#5f2420',
    draw(r, roof, tier) {
      if (tier >= 3) {
        r.tube(6, 15, 17, 43, -4, '#b0a898', false)
        for (const y of [20, 29, 38, 47]) r.area(6, y, 17, 1, -3, () => rgb('#77706a'))
        r.shingles(14, 6, 5, 21, 9, 0, roof)
      }
      // Grange : pignon à deux pentes
      const halfAt = (y: number) => (y < 13 ? 9 + (y - 3) * 1.5 : 24 + (y - 13) * 0.75)
      const red = r.boards('#a83a2a', 4, 2)
      for (let y = 3; y < 58; y++) {
        const half = Math.round(y < 26 ? halfAt(y) : 32)
        r.area(60 - half, y, half * 2, 1, 0, red)
      }
      for (let y = 2; y < 27; y++) {
        const half = Math.round(halfAt(Math.max(3, y)))
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i++) r.put(60 + s * (half + 3 - i) - (s > 0 ? 1 : 0), y, i < 4 ? scale(rgb(roof), i === 0 ? 1.3 : 0.9 + hash(i, y) * 0.2) : rgb(CREAM), i < 4 ? 8 : 5)
        }
      }
      r.area(48, 1, 24, 3, 9, r.beam(roof))
      // Fenil et grande porte
      r.area(51, 10, 18, 13, 3, r.beam(CREAM)).area(53, 12, 14, 9, -6, (_, y) => (y > 16 ? scale(rgb('#e0b040'), 0.8 + hash(_, y) * 0.4) : rgb('#2e1810')), 0.3)
      r.area(59, 5, 2, 5, 6, r.beam(DARK))
      r.area(41, 30, 38, 28, 3, r.beam(CREAM)).area(43, 32, 34, 26, 0, r.boards('#8a2c20', 4, 6)).area(59, 32, 2, 26, 3, r.beam(CREAM))
      for (let j = 0; j < 26; j++) {
        const d = Math.round((j * 14) / 25)
        for (const x of [43 + d, 57 - d, 61 + d, 75 - d]) r.put(x, 32 + j, rgb(CREAM), 3).put(x + 1, 32 + j, rgb('#cbb78c'), 3)
      }
      r.pane(32, 36, 5, 7, 0).pane(83, 36, 5, 7, 0)
      // Enclos
      if (tier >= 2) r.stamp(100, 36, 9, COW, { w: '#f4efe2', b: '#4a2e22', h: '#c9a97e', e: '#1a1014', p: '#e0a0a0', k: '#2a1a14' })
      else r.area(104, 48, 15, 10, 8, (x, y) => scale(rgb('#d8a83e'), y % 5 === 2 ? 0.6 : 0.8 + hash(x, y) * 0.4))
      for (const y of [49, 54]) r.area(94, y, 34, 2, 13, r.beam('#c49460'))
      for (const x of [94, 105, 116, 125]) r.post(x, 46, 3, 12, 15, '#b08050')
    },
  },
  saloon: {
    roof: '#6d4026',
    draw(r, roof, tier) {
      r.area(20, 6, 88, 50, 0, r.boards('#b07a48')).area(16, 36, 96, 20, -6, r.boards('#8f5c38', 4, 5))
      r.area(20, 5, 88, 14, 3, r.boards('#9a6238', 5, 2)).area(17, 3, 94, 3, 7, r.beam(roof)).area(18, 6, 92, 1, 5, r.beam(DARK))
      for (let x = 20; x < 108; x += 4) r.area(x, 7, 2, 1, 5, r.beam('#7d4c2e'))
      r.area(40, 1, 48, 2, 6, (x, y) => (Math.abs(x - 63.5) < 24 - (2 - y) * 8 ? scale(rgb(roof), y === 1 ? 1.4 : 1.1) : undefined))
      r.area(18, 18, 92, 2, 6, r.beam(roof))
      r.sign(64, 5, 'SALOON', 5, '#6e1f1a', '#d8a63a')
      for (const x of [27, 47, 73, 93]) r.pane(x, 23, 8, 10, 0, '#a5352c')
      // Balcon
      r.area(12, 36, 104, 3, 13, r.boards('#a06a40', 3, 7)).area(12, 39, 104, 1, 11, r.beam(DARK))
      for (let x = 14; x < 114; x += 3) r.post(x, 29, 1, 7, 13, '#c89860').put(x, 32, rgb('#e6bd84'), 14)
      r.area(12, 28, 104, 1, 14, r.beam('#d3a468'))
      r.open = [14, 29, 100, 7]
      // Rez-de-chaussée
      for (const x of [24, 88]) r.pane(x, 43, 16, 9, -6).goods(x, 51, 16, -6)
      r.area(52, 41, 24, 15, -4, r.beam('#c9a46c'))
      r.area(54, 43, 20, 13, -10, (x, y) => mix(rgb('#f2b04a'), rgb('#4a2412'), clamp(Math.hypot((x - 63.5) / 13, (y - 44) / 13))), 0.75)
      for (const [x, s] of [[54, 1], [64, -1]]) {
        r.area(x, 46, 10, 8, -5, (i, j) => {
          const d = s > 0 ? i - x : x + 9 - i
          if (j < 46 + Math.floor((d * d) / 32)) return undefined
          return scale(rgb('#8a5230'), d === 0 || d === 9 || j === 53 ? 1.35 : j % 2 ? 0.72 : 1.08)
        })
      }
      for (const x of [13, 45, 80, 112]) {
        r.post(x, 39, 3, 17, 12, '#a87044').area(x - 1, 54, 5, 2, 13, r.beam('#7d4c2e'))
        for (let i = 0; i < 4; i++) {
          if (x > 13) r.put(x - 1 - i, 43 - i, rgb('#8a5632'), 12)
          if (x < 112) r.put(x + 3 + i, 43 - i, rgb('#8a5632'), 12)
        }
      }
      r.lantern(49, 44, -2).lantern(78, 44, -2)
      r.area(8, 56, 112, 2, 15, (x, y) => scale(rgb('#b98a58'), (x % 7 === 0 ? 0.62 : 0.92 + hash(Math.floor(x / 7), y) * 0.2) * (y === 56 ? 1.12 : 0.66)))
      r.area(50, 57, 28, 1, 18, r.beam('#c89a66'))
      if (tier >= 2) r.barrel(1, 47)
      if (tier >= 3) r.barrel(118, 47)
    },
  },
  undertaker: {
    roof: '#35323c',
    draw(r, roof, tier) {
      r.area(27, 24, 66, 34, 0, r.boards('#6a6474', 4, 4))
      r.shingles(60, 2, 8, 82, 22, 4, roof)
      // Œil-de-bœuf violet
      for (let j = -7; j <= 7; j++) {
        for (let i = -7; i <= 7; i++) {
          const d = Math.hypot(i, j)
          if (d < 5) r.put(60 + i, 13 + j, i === 0 || j === 0 ? rgb('#2e2834') : mix(rgb('#e0b0ff'), rgb('#6a3a92'), d / 5), 8, 0.8)
          else if (d < 7) r.put(60 + i, 13 + j, rgb('#8f889c'), 14)
        }
      }
      r.sign(60, 26, 'RIP', 5, '#2e2834', '#b8a06a', '#f1e6c8', '#b8a06a')
      for (const x of [33, 77]) r.pane(x, 41, 10, 10, 0, '#4f2f66', '#8f889c', ['#ffe9a0', '#8a7a3a'])
      r.door(53, 42, 14, 16, 0, '#3a2f3e', false)
      r.area(59, 45, 2, 9, 2, r.beam('#c9a24a')).area(57, 47, 6, 2, 2, r.beam('#c9a24a'))
      // Cercueil exposé
      for (let y = 30; y < 58; y++) {
        const half = y < 37 ? 5 + (y - 30) * 0.5 : 8.5 - (y - 37) * 0.17
        r.area(Math.round(108 - half), y, Math.round(half * 2), 1, 10, (x) => scale(rgb('#8d5530'), Math.abs(x + 0.5 - 108) > half - 2 ? 0.62 : 0.95 + hash(x, Math.floor(y / 5)) * 0.15))
      }
      r.area(107, 35, 2, 12, 12, r.beam('#e0b040')).area(104, 38, 8, 2, 12, r.beam('#e0b040'))
      // Tombes
      const grave = (x: number, y: number) => {
        r.area(x, y, 11, 58 - y, 9, (i, j) => (j === y && (i < x + 2 || i > x + 8) ? undefined : scale(rgb('#8f9098'), 0.88 + hash(i, j, 5) * 0.2)))
        r.area(x + 5, y + 3, 1, 7, 7, () => rgb('#55565f')).area(x + 3, y + 5, 5, 1, 7, () => rgb('#55565f'))
      }
      grave(5, 42)
      if (tier >= 2) grave(17, 46)
      if (tier >= 3) r.stamp(2, 54, 14, ['.r..y..r..w..y', 'rgr.gy.g.rwgyg', '.g.gg.gg.gg.g.', 'gggggggggggggg'], { r: '#c9352c', y: '#ffd24a', w: '#f4efe2', g: '#5f7a34' })
      r.stamp(82, 11, 12, ['..kk...', '.kkkk..', 'ykkkkk.', '..kkkkk', '...k.k.'], { k: '#1c1820', y: '#d8a020' })
    },
  },
  goldMine: {
    roof: '#7a4e2c',
    draw(r, roof, tier) {
      // Colline rocheuse, en blocs de hauteurs différentes
      for (let x = 2; x < 104; x++) {
        const t = (x - 2) / 101
        const peak = 52 * Math.sin(Math.PI * t ** 0.72) ** 0.8
        const top = Math.max(2, Math.round(57 - peak - hash(Math.floor(x / 5), 1) * 5 + hash(Math.floor(x / 2), 2) * 2))
        r.area(x, top, 1, 58 - top, 0, (i, y) => {
          const row = Math.floor(y / 6)
          const n = hash(Math.floor((i + row * 5) / 9), row, 7)
          return scale(rgb(i < 40 ? '#b87848' : i < 72 ? '#a4663c' : '#8a5232'), 0.82 + n * 0.3 + ((i + y * 2) % 13 === 0 ? -0.1 : 0))
        })
        for (let y = top; y < 58; y++) {
          const row = Math.floor(y / 6)
          if ((x + row * 5) % 9 === 0 || y % 6 === 5) if (hash(Math.floor(x / 3), y, 2) > 0.45) r.put(x, y, rgb(x < 60 ? '#7d4c2e' : '#643a26'), 0)
        }
      }
      // Entrée étayée
      r.area(31, 28, 30, 30, -12, (x, y) => mix(rgb('#b8702c'), rgb('#140c0c'), clamp(Math.hypot(x - 46, y - 38) / 15)), 0.75)
      for (const x of [28, 59]) r.post(x, 27, 5, 31, 9, roof)
      r.area(24, 22, 44, 6, 12, r.boards(roof, 6, 2)).area(26, 20, 40, 2, 13, r.beam(roof))
      r.area(46, 28, 1, 5, 2, () => rgb('#2a1c18')).lantern(46, 34, 2)
      // Rails et wagonnet
      r.area(33, 56, 92, 1, 12, () => rgb('#9aa2ae'))
      for (let x = 34; x < 124; x += 6) r.area(x, 57, 4, 1, 13, r.beam('#6b4226'))
      for (let j = 0; j < 12; j++) r.area(80 + Math.floor(j / 4), 39 + j, 30 - Math.floor(j / 4) * 2, 1, 14, (x) => scale(rgb('#7b7f8a'), j === 0 ? 1.4 : (x - 80) % 7 === 3 ? 0.7 : 0.9 + hash(x, j) * 0.12))
      r.wheel(87, 53, 3, 15, '#4a4c55', '#c8ccd4').wheel(103, 53, 3, 15, '#4a4c55', '#c8ccd4')
      r.stamp(82, 31, 13, ['..........gg..............', '.....gg..gwgg...gg........', '...gwgggggggGg.gwgg..gg...', '..gggggGgwggggggggggGwgg..', '.ggGgwggggggGgggwggggggGg.', 'gggggggGggwgggggggGggggggg', 'gGgggwgggggggGgggggggwgggG', 'ggggggggGgggggggGggggggggg'], { g: '#e8b923', G: '#a87b10', w: '#fff3c4' }, 0.35)
      if (tier >= 2) for (const [x, y] of [[14, 44], [20, 32], [75, 26], [70, 42], [40, 12]]) r.stamp(x, y, 3, ['.gg.', 'gwgg', '.gGg'], { g: '#e8b923', G: '#a87b10', w: '#fff3c4' }, 0.5)
      if (tier >= 3) r.crate(114, 45)
    },
  },
  generalStore: {
    roof: '#4a3020',
    draw(r, roof, tier) {
      r.area(14, 18, 100, 40, 0, r.boards('#7a9450', 4, 3))
      r.area(12, 4, 104, 17, 4, r.boards('#5d7838', 5, 8)).area(9, 2, 110, 3, 9, r.beam(roof)).area(11, 5, 106, 1, 6, r.beam('#2e1c14')).area(11, 20, 106, 2, 7, r.beam(roof))
      r.sign(64, 6, 'MAGASIN', 7, '#f1e0c5', '#8a3a1e', '#a83a24', '#7a2418')
      // Vitrines et porte
      for (const x of [20, 80]) {
        r.pane(x, 38, 28, 14, 0).goods(x, 51, 28, -2)
        r.area(x, 44, 28, 1, -1, r.beam('#8c6a44')).goods(x, 43, 28, -2)
      }
      r.door(56, 38, 16, 20, 0, '#8a5230')
      // Store rayé, avec son festin
      for (let j = 0; j < 11; j++) {
        r.area(12 - Math.floor(j / 3), 23 + j, 104 + Math.floor(j / 3) * 2, 1, 8 + j, (x) => {
          const stripe = Math.floor((x - 8) / 7) % 2
          if (j > 8 && (x - 8) % 7 > (j === 9 ? 5 : 4)) return undefined
          return scale(rgb(stripe ? '#f4ecd8' : '#b8302a'), j === 0 ? 1.1 : j > 8 ? 0.8 : 1)
        })
      }
      r.area(8, 56, 112, 2, 15, (x, y) => scale(rgb('#b98a58'), (x % 7 === 0 ? 0.62 : 0.95) * (y === 56 ? 1.12 : 0.66)))
      r.crate(3, 46)
      if (tier >= 2) r.barrel(117, 47)
      if (tier >= 3) r.crate(5, 36, 10).barrel(105, 47)
    },
  },
  stagecoach: {
    roof: '#6d4026',
    draw(r, roof, tier) {
      if (tier >= 3) r.area(14, 0, 8, 12, -2, r.blocks('#8a5a4a', 4, 3)).area(13, 0, 10, 2, 1, r.beam('#5a3a32'))
      r.area(6, 22, 60, 36, 0, r.boards('#bd8c56', 4, 6))
      r.shingles(36, 4, 40, 72, 18, 4, roof)
      r.sign(36, 23, 'RELAIS', 6, '#f1e0c5', '#8a3a1e', '#a83a24', '#7a2418')
      r.pane(11, 41, 9, 9, 0, '#3f6a8a').pane(52, 41, 9, 9, 0, '#3f6a8a').door(29, 40, 14, 18, 0, '#7a4a2c')
      // Diligence : caisse rouge, dorures, bagages
      r.area(80, 17, 17, 7, 10, r.boards('#8d5a34', 7, 2)).area(99, 19, 13, 5, 10, r.boards('#6a4a5a', 5, 4)).area(83, 17, 2, 7, 12, r.beam(DARK)).area(92, 17, 2, 7, 12, r.beam(DARK))
      r.area(74, 24, 48, 3, 14, r.beam('#5a1414'))
      for (let y = 27; y < 47; y++) {
        const inset = y > 40 ? Math.round((y - 40) * 0.9) : 0
        r.area(76 + inset, y, 44 - inset * 2, 1, 8, (x) => scale(rgb('#a82a22'), 0.92 + hash(Math.floor(x / 6), Math.floor(y / 3)) * 0.14))
      }
      r.area(76, 38, 44, 1, 10, r.beam('#e0b040')).area(76, 27, 44, 1, 10, r.beam('#e0b040'))
      for (const x of [80, 106]) r.pane(x, 31, 9, 5, 8, '#7a2418', '#e0b040')
      r.area(93, 28, 10, 17, 9, (x, y) => (x === 93 || x === 102 || y === 44 ? rgb('#e0b040') : scale(rgb('#8f2019'), 1))).put(100, 38, rgb('#ffe07a'), 11, 1)
      r.area(72, 47, 52, 2, 9, r.beam('#e0b040')).lantern(74, 30, 9)
      r.wheel(84, 50, 7, 12, '#7a4a2c', '#e0b040').wheel(112, 50, 7, 12, '#7a4a2c', '#e0b040')
      if (tier >= 2) r.area(67, 48, 8, 10, 14, (x, y) => scale(rgb('#d8a83e'), y % 5 === 2 ? 0.6 : 0.8 + hash(x, y) * 0.4))
    },
  },
  bank: {
    roof: '#a6a4ae',
    draw(r, roof, tier) {
      r.area(14, 22, 100, 32, 0, r.blocks('#c4bba6', 9, 5, 0.8))
      // Fronton
      for (let y = 1; y < 14; y++) {
        const half = 6 + (y - 1) * 4.6
        r.area(Math.round(64 - half), y, Math.round(half * 2), 1, 6, (x) => (Math.abs(x + 0.5 - 64) > half - 6 ? scale(rgb(roof), 1.05) : scale(rgb('#d8d0bc'), 0.96 + hash(Math.floor(x / 9), Math.floor(y / 4)) * 0.08)))
      }
      r.stamp(59, 4, 10, ['...yyyy...', '.yyYYYYyy.', '.yYYkkYYy.', 'yYYkYYYYYy', 'yYYYkkYYYy', 'yYYYYYkYYy', '.yYYkkYYy.', '.yyYYYYyy.', '...yyyy...'], { y: '#a8741c', Y: '#ffd24a', k: '#8a5a10' }, 0.3)
      r.area(6, 13, 116, 2, 11, r.beam('#f0e8d4')).area(9, 15, 110, 12, 6, r.beam('#e0d8c4')).area(6, 27, 116, 2, 10, r.beam('#f0e8d4'))
      r.text(64, 16, 'BANQUE', 8, '#6a4a2a', '#3f2a1c')
      r.pane(27, 35, 8, 13, 0, undefined, '#e8e0cc', ['#bfe4f4', '#4a7a9a']).pane(93, 35, 8, 13, 0, undefined, '#e8e0cc', ['#bfe4f4', '#4a7a9a'])
      // Porte de coffre-fort
      r.area(50, 32, 28, 22, -3, r.blocks('#5f6370', 7, 6, 0.75)).wheel(64, 43, 9, 2, '#aab0bc', '#e0b040')
      // Colonnes cannelées
      for (const x of [13, 39, 81, 107]) {
        r.area(x, 31, 8, 21, 10, (i) => scale(rgb('#f0e8d4'), [1.1, 0.86, 1.05, 0.84, 0.98, 0.76, 0.86, 0.64][i - x]))
        r.area(x - 1, 29, 10, 2, 12, r.beam('#f6f0de')).area(x - 1, 51, 10, 2, 12, r.beam('#d8d0bc'))
      }
      r.area(10, 53, 108, 1, 14, r.beam('#e8e0cc')).area(7, 54, 114, 2, 16, r.beam('#d4ccb8')).area(4, 56, 120, 2, 18, r.beam('#beb6a2'))
      if (tier >= 2) for (const x of [36, 92]) r.lantern(x, 34, 6)
      if (tier >= 3) for (const x of [3, 116]) r.stamp(x, 42, 19, ['...gg....', '.gGggGg..', 'gggGgggg.', 'gGgggGgg.', '.gggGgg..', '..ttt....', '.ppppp...', '.PppPp...', '.ppppp...'], { g: '#5f8a3a', G: '#8ab054', t: '#5a3420', p: '#b8643a', P: '#d8845a' })
    },
  },
  sheriff: {
    roof: '#4a3020',
    draw(r, roof, tier) {
      r.area(14, 20, 100, 38, 0, r.blocks('#a85838', 7, 3, 0.72))
      r.area(18, 4, 92, 17, 4, r.boards('#92603a', 5, 3)).area(14, 2, 100, 3, 9, r.beam(roof)).area(17, 5, 94, 1, 6, r.beam('#2e1c14'))
      r.sign(75, 6, 'SHERIF', 7, '#f1e0c5', '#4a3020', '#5a3a22', '#33201a')
      r.stamp(29, 8, 9, STAR, { y: '#c98f1c', Y: '#ffd86a' }, 0.25)
      // Cellules à barreaux
      for (const x of [22, 88]) {
        r.area(x - 2, 35, 22, 15, 3, r.beam('#8f929c')).area(x, 37, 18, 11, -6, (i, j) => mix(rgb('#7a4a22'), rgb('#160e10'), clamp(Math.hypot(i - x - 9, j - 42) / 9)), 0.5)
        for (let i = 1; i < 18; i += 4) r.post(x + i, 37, 2, 11, 2, '#aab0bc')
      }
      r.door(56, 36, 16, 20, 0, '#6b4226')
      // Auvent, poteaux, banc
      r.shingles(64, 23, 104, 114, 7, 10, roof)
      for (const x of [9, 45, 80, 116]) r.post(x, 30, 3, 26, 12, '#9a6840')
      r.area(6, 56, 116, 2, 15, (x, y) => scale(rgb('#b98a58'), (x % 7 === 0 ? 0.62 : 0.95) * (y === 56 ? 1.12 : 0.66)))
      r.area(84, 51, 26, 2, 13, r.beam('#c49460'))
      for (const x of [86, 106]) r.area(x, 53, 2, 3, 12, r.beam('#7d4c2e'))
      r.lantern(49, 36, 4)
      if (tier >= 2) r.lantern(77, 36, 4)
      if (tier >= 3) r.barrel(18, 46)
    },
  },
  railroad: {
    roof: '#4a6a90',
    draw(r, roof, tier) {
      // Gare
      r.area(82, 22, 42, 35, 0, r.boards('#c49460', 4, 5))
      r.shingles(103, 5, 24, 50, 17, 4, roof)
      r.sign(103, 23, 'GARE', 6, '#f1e0c5', '#33485f', '#33485f', '#22303f')
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j) < 5.4) r.put(103 + i, 11 + j, rgb(Math.hypot(i, j) > 4 ? '#33201a' : '#f8f0dc'), 14, 0.4)
      r.area(103, 8, 1, 4, 15, () => rgb('#2a1614')).area(103, 11, 3, 1, 15, () => rgb('#2a1614'))
      r.pane(86, 41, 8, 9, 0).pane(112, 41, 8, 9, 0).door(97, 40, 12, 17, 0, '#7a4a2c')
      // Locomotive
      r.tube(11, 11, 6, 15, 4, '#3a3a44', false).area(8, 7, 12, 4, 7, r.beam('#4e4e5a')).area(9, 5, 10, 2, 7, r.beam('#6a6a78'))
      r.tube(28, 17, 9, 9, 4, '#e0a92e', false).area(30, 15, 5, 2, 4, r.beam('#ffe07a')).tube(41, 21, 3, 5, 4, '#e0a92e', false)
      r.tube(6, 25, 46, 18, 6, '#4a4c5a', true)
      for (const x of [16, 28, 40]) r.area(x, 25, 2, 18, 8, () => rgb('#e0b040'))
      r.tube(3, 27, 4, 14, 8, '#6a6c7a', true).area(0, 31, 4, 6, 10, (x) => rgb(x < 2 ? '#fff8d8' : '#ffd24a'), 1)
      r.area(50, 12, 26, 32, 7, r.boards('#a82a22', 8, 3)).area(47, 8, 32, 4, 13, r.beam('#6a1a18')).pane(56, 17, 14, 10, 7, undefined, '#e0b040').area(50, 32, 26, 1, 9, r.beam('#e0b040')).area(50, 41, 26, 1, 9, r.beam('#e0b040'))
      r.area(4, 43, 74, 4, 9, r.beam('#b83026'))
      for (let j = 0; j < 11; j++) r.area(Math.max(0, 5 - Math.floor(j * 0.6)), 47 + j, 6 + Math.floor(j * 0.3), 1, 12, (x) => scale(rgb('#b83026'), x % 3 === 0 ? 0.6 : 1.05))
      for (const x of [21, 38]) r.wheel(x, 50, 7, 12, '#3a3a44', '#d8584a')
      r.wheel(62, 51, 6, 12, '#3a3a44', '#d8584a').area(21, 50, 42, 2, 16, r.beam('#c8ccd4'))
      r.area(0, 57, 80, 1, 11, () => rgb('#9aa2ae'))
      if (tier >= 2) r.lantern(95, 38, 4)
      if (tier >= 3) r.crate(77, 46)
    },
  },
}

/** Couleur du toit selon le palier visuel : sépia à 100 unités, or à 200. */
const roofColor = (art: BuildingArt, tier: number) => (tier >= 5 ? '#e0ae32' : tier >= 4 ? '#c9a97e' : art.roof)

export const BUILDING_SPRITE_IDS = Object.keys(BUILDING_ART)

export function buildingCanvas(id: string, tier: number): Canvas {
  const art = BUILDING_ART[id]
  const relief = new Relief()
  art.draw(relief, roofColor(art, tier), tier)
  return relief.finish()
}
