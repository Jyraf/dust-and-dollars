import type { BossLook } from '../../content/bosses'
import type { SkinId } from '../../content/skins'
import { hash, INK, type Canvas } from './canvas'
import { LAVA } from './costumes'
import { Sheet, tone, type Material } from './sheet'

/**
 * Gros plans sur le regard de Billy, un par tenue, pour l'entrée en scène d'une légende (GDD §9.11).
 * Même cadrage pour tous (96 × 24) : le front, les yeux, le haut du nez. `squint` : les yeux se plissent.
 */
const [W, H] = [96, 24]
export type CostumeGaze = Exclude<SkinId, 'gold'>

interface Look {
  skin: Material
  /** Cheveux sur les côtés, et sourcils. */
  hair: Material
  brow?: Material
  /** Forme des sourcils : décalage vertical, de la tempe (0) au nez (1). */
  arch?: (t: number, side: 0 | 1) => number
  thick?: number
  iris: string
  /** Hauteur de l'œil ouvert. */
  open?: number
  /** Bas du front dans l'ombre d'un chapeau. */
  shadow?: number
  /** Moustache qui dépasse en bas du cadre. */
  moustache?: boolean
  /** Ce qui passe sous les yeux, puis par-dessus tout. */
  under?: (s: Sheet) => void
  over?: (s: Sheet, squint: boolean) => void
}

const each = (s: Sheet, color: (x: number, y: number) => string | null | undefined) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = color(x, y); if (c) s.px(x, y, c) }
}
/** Bord de chapeau vu de face, sur toute la largeur. */
const brim = (s: Sheet, felt: Material, rows = 4) => each(s, (x, y) => (y < rows - 1 ? tone(felt, y === 0 ? 0 : hash(x, y, 3) > 0.9 ? 2 : 1) : y === rows - 1 ? INK : null))
/** Mèches qui tombent sur le front. */
const fringe = (s: Sheet, hair: Material, depth: number) => each(s, (x, y) => {
  const end = depth + Math.round(2.5 * Math.sin(x / 3.1) + 2 * Math.sin(x / 7.3 + 1))
  return y < end ? tone(hair, (x + y) % 5 === 0 ? 0 : x % 4 === 3 ? 2 : 1) : y === end ? INK : null
})
/** Foulard remonté jusqu'à la ligne `top`. */
const scarf = (s: Sheet, cloth: Material, top: number) => each(s, (x, y) => {
  const edge = top + Math.round(((x - 47.5) / 48) ** 2 * 3)
  return y === edge ? INK : y > edge ? (y === edge + 1 ? tone(cloth, 0) : tone(cloth, (x + y * 2) % 13 < 2 ? 2 : 1)) : null
})
/** Visage au fond d'un trou de déguisement : `fill` remplit tout ce qui est autour. */
const hood = (s: Sheet, fill: (x: number, y: number) => string) => each(s, (x, y) => {
  const d = ((x - 47.5) / 34) ** 2 + ((y - 14.5) / 11.5) ** 2
  return d > 1.12 ? fill(x, y) : d > 0.98 ? INK : null
})

function gaze(look: Look, squint: boolean): Canvas {
  const { skin, hair, brow = hair, arch = (t) => 7 + t * 2.4, thick = 3, iris, open = 3, shadow = 6, moustache } = look
  const s = new Sheet(W, H)
  each(s, (x, y) => tone(skin, y < shadow || (y < shadow + 2 && (x + y) % 2) ? 2 : 1))
  for (const side of [0, 1] as const) {
    const at = (x: number) => (side ? W - 1 - x : x)
    for (let y = 0; y < H; y++) for (let x = 0; x < 11; x++) s.px(at(x), y, x > 9 ? INK : tone(hair, x % 4 === 3 ? 2 : (x + (y >> 2)) % 4 === 1 ? 0 : 1))
    // Tempe dans l'ombre, pommette éclairée
    for (let y = 10; y < H; y++) s.px(at(11), y, tone(skin, 2))
    for (let x = 24; x < 34; x++) s.px(at(x), 21, tone(skin, 0))
    for (let x = 20; x < 42; x++) {
      const y = Math.round(arch((x - 20) / 21, side)) + (squint ? 1 : 0)
      for (let k = 0; k < thick; k++) s.px(at(x), y + k, k === thick - 1 && thick > 1 ? INK : tone(brow, k === 0 ? 0 : 1))
    }
    const tall = squint ? 1 : open
    for (let x = 23; x < 40; x++) for (let k = 0; k < tall + 2; k++) {
      const edge = k === 0 || k === tall + 1 || x < 24 || x > 38, pupil = x > 29 && x < 35
      s.px(at(x), 13 + k, edge ? INK : pupil ? (x === (side ? 33 : 31) && k === 1 ? '#fffbe6' : iris) : '#f4ecd8')
    }
    for (const [x, y] of squint ? [[26, 17], [28, 18], [30, 18], [32, 18], [34, 18], [36, 17], [20, 13], [19, 12]] : [[27, 19], [29, 19], [31, 19], [33, 19], [35, 19]]) s.px(at(x), y, tone(skin, 2))
    // Arête et aile du nez
    for (let y = 11; y < H; y++) s.px(at(43 - (y > 19 ? y - 19 : 0)), y, tone(skin, 2))
  }
  for (let y = 11; y < 23; y++) s.px(46, y, tone(skin, 0)).px(47, y, tone(skin, 0))
  if (moustache) each(s, (x, y) => (y > 21 + Math.abs(x - 47.5) / 16 && Math.abs(x - 47.5) < 26 ? tone(hair, x % 3 ? 1 : 2) : null))
  look.under?.(s)
  look.over?.(s, squint)
  return s
}

const BILLY: Look = { skin: 'skin', hair: 'hair', iris: '#4a2a1a', moustache: true }
/** Chapeau de chaque niveau, mêmes matières que dans billy.ts. */
const HATS: readonly (Material | null)[] = [null, 'straw', 'worn', 'felt', 'black', 'gold', 'leather']

/** Regard de Billy dans sa tenue normale : son chapeau change avec son niveau. */
export const billyGaze = (hatLevel: number, squint: boolean): Canvas => {
  const felt = HATS[hatLevel]
  return gaze({ ...BILLY, over: (s) => (felt ? brim(s, felt) : fringe(s, 'hair', 4)) }, squint)
}

const SPECTRE = { dark: '#23405e', deep: '#3f6f95', mid: '#74abc9', light: '#b4dcea', white: '#f2fdff' }

const LOOKS: Record<CostumeGaze, Look> = {
  // Grands yeux doux et cils interminables, sous un chapeau trop petit
  giraffe: {
    skin: 'cream', hair: 'suede', brow: 'suede', iris: '#2a160e', thick: 1, open: 5, shadow: 0, arch: (t) => 9 + t * 0.6,
    under: (s) => {
      for (const [cx, cy, rx, ry] of [[17, 7, 5, 4], [27, 6, 4, 2.4], [38, 6, 5, 3], [48, 9, 4, 4], [58, 6, 5, 3], [69, 6, 4, 2.4], [79, 7, 5, 4], [15, 18, 3, 4], [81, 18, 3, 4], [47, 19, 3, 3]] as const) each(s, (x, y) => {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + hash(x >> 1, y >> 1, 12) * 0.35
        return d < 0.75 ? tone('suede', 1) : d < 1.1 ? tone('suede', 2) : null
      })
    },
    over: (s, squint) => {
      for (const flip of [false, true]) for (const [x, y] of [[21, 12], [20, 11], [24, 11], [23, 10], [28, 11], [27, 10], [32, 11], [32, 10], [36, 11], [37, 10], [19, 13]] as const) s.px(flip ? W - 1 - x : x, y + (squint ? 1 : 0), INK)
      for (let x = 34; x < 62; x++) for (let y = 0; y < 4; y++) s.px(x, y, y === 3 ? INK : tone('felt', y === 0 ? 0 : 1))
      for (const x of [24, 66]) s.rect(x, 0, 6, 3, tone('cream', 0)).rect(x + 4, 0, 2, 3, tone('cream', 2)).rect(x - 1, 0, 1, 4, INK).rect(x + 6, 0, 1, 4, INK).rect(x, 3, 6, 1, INK)
    },
  },
  // Deux fentes sous un bord de chapeau, barbe naissante et poussière : il attend que tu bouges
  drifter: {
    skin: 'tawny', hair: 'dark', iris: '#3f6f78', open: 2, thick: 4, shadow: 10, arch: (t) => 7 + t * 2.6,
    over: (s) => {
      each(s, (x, y) => (y < 7 ? (y === 6 ? INK : y === 4 || y === 5 ? tone('tan', 2) : tone('tan', hash(x, y, 3) > 0.88 ? 2 : y ? 1 : 0)) : null))
      const line = tone('tawny', 2)
      for (const flip of [false, true]) for (const [x, y] of [[20, 15], [19, 14], [18, 13], [17, 12], [20, 17], [19, 18], [18, 19], [17, 20], [25, 19], [27, 20], [29, 20], [31, 20], [33, 20], [35, 19], [41, 12], [41, 13], [41, 14]] as const) s.px(flip ? W - 1 - x : x, y, line)
      each(s, (x, y) => (x < 12 || x > 83 || y < 8 ? null : y > 19 && Math.abs(x - 47) > 11 && hash(x, y, 7) > 0.5 ? tone('dark', 0) : hash(x, y, 17) > 0.975 ? tone('duster', 0) : null))
    },
  },
  // Pas de visage : du noir, des fissures, et deux brasiers sous un bord de chapeau qui se consume
  ember: {
    skin: 'black', hair: 'black', iris: '#000000',
    over: (s, squint) => each(s, (x, y) => {
      const m = Math.min(x, 95 - x), edge = 4 + Math.round(hash(x >> 1, 3) * 1.6)
      if (y < edge) return tone('black', y === 0 ? 0 : 1)
      if (y === edge) return LAVA[hash(x, 5) > 0.4 ? 1 : 2]
      if (y === edge + 1) return LAVA[3]
      // Deux yeux en amande, inclinés vers le nez, plus blancs au cœur
      const cy = 14 + (m - 31) * 0.16, d = ((m - 31) / 10.5) ** 2 + ((y - cy) / (squint ? 1.7 : 3.6)) ** 2
      if (d < 0.3) return '#fffbe6'
      if (d < 0.62) return LAVA[1]
      if (d < 1) return LAVA[2]
      if (d < 1.5) return LAVA[3]
      // Des flammèches qui s'échappent vers les tempes
      if (m < 24 && m > 8 && Math.abs(y - (10 + (m - 24) * 0.25 + Math.sin(m * 0.9) * 1.2)) < (m - 6) / 14) return LAVA[m > 17 ? 2 : 3]
      // Peau de charbon fendue
      const crack = Math.abs(((x * 0.37 + Math.sin(y * 0.8) * 1.6 + y * 0.5) % 9) - 4.5)
      if (y > 17 && crack < 0.22) return LAVA[y > 20 ? 2 : 3]
      return hash(x >> 1, y >> 1, 4) > 0.86 ? '#2c2428' : '#1a1418'
    }),
  },
  // Tempes argentées, regard droit, ruban d'argent
  marshal: {
    skin: 'skin', hair: 'silver', iris: '#4f82b0', moustache: true, thick: 3, shadow: 7, arch: (t) => 7 + t * 1.8,
    over: (s) => {
      brim(s, 'black', 5)
      for (let x = 0; x < W; x++) s.px(x, 2, tone('silver', x % 7 ? 1 : 0))
      s.stamp(44, 0, ['...l...', 'k..l..k', 'lllllll', '.lllll.', '..lll..', '.ll.ll.'], { l: tone('gold', 0), k: INK })
    },
  },
  // Deux hublots braisés dans une tête en cuivre ; les volets se ferment
  steam: {
    skin: 'bronze', hair: 'steel', iris: '#000000',
    over: (s, squint) => {
      each(s, (x, y) => (y < 4 ? tone('slate', y ? 1 : 0) : y === 4 ? INK : y === 6 || y === 20 ? tone('bronze', 2) : tone('bronze', hash(x >> 1, y, 5) > 0.9 ? 0 : 1)))
      for (let x = 4; x < W; x += 8) for (const y of [8, 22]) s.px(x, y, tone('gold', 0)).px(x + 1, y, tone('gold', 1)).px(x, y + 1, INK).px(x + 1, y + 1, INK)
      for (const x of [31, 64]) {
        s.disc(x, 14, 12.5, 8.6, 'gold', { shade: 3 }).disc(x, 14, 10, 6.6, 'dark', { shade: 0 })
        each(s, (px, y) => {
          const d = Math.hypot((px - x) / 1.4, y - 14)
          return d < 2 ? '#fffbe0' : d < 3.6 ? '#ffd24a' : d < 5.2 ? '#f0702a' : null
        })
        if (squint) each(s, (px, y) => (Math.abs(px - x) < 11 && Math.hypot((px - x) / 10.5, (y - 14) / 7) < 1 && (y < 13 || y > 15) ? (y === 12 || y === 16 ? INK : tone('steel', y % 2 ? 1 : 2)) : null))
      }
      each(s, (x, y) => (Math.abs(x - 47.5) < 3 && y > 4 ? tone('gold', x < 46 ? 0 : x > 48 ? 2 : 1) : Math.abs(x - 47.5) < 4 && y > 4 ? INK : null))
    },
  },
  // Grands yeux verts, cils, taches de rousseur
  redhead: {
    skin: 'skin', hair: 'ginger', iris: '#3f8f4a', open: 4, thick: 2, shadow: 4, arch: (t) => 9 - 2.5 * Math.sin(t * 2.6) + t * 1.4,
    over: (s, squint) => {
      brim(s, 'white')
      for (const flip of [false, true]) {
        const at = (x: number) => (flip ? W - 1 - x : x)
        for (const [x, y] of [[22, 13], [21, 12], [20, 11], [22, 14], [21, 13], [25, 12], [24, 11]]) s.px(at(x), y + (squint ? 1 : 0), INK)
        for (const [x, y] of [[18, 20], [21, 22], [24, 20], [38, 21], [41, 19], [40, 23], [27, 23]]) s.px(at(x), y, tone('ginger', 0))
        for (let x = 14; x < 21; x++) s.px(at(x), 18, '#e58a72').px(at(x + 1), 19, '#e58a72')
      }
    },
  },
  // La casserole, et un sourcil qui n'y croit pas
  potato: {
    ...BILLY, open: 4, arch: (t, side) => (side ? 6 + t : 9 - t * 0.5),
    over: (s, squint) => {
      each(s, (x, y) => (y < 5 ? (y === 4 ? INK : y === 3 ? tone('steel', 2) : x > 18 && x < 30 && y === 1 ? '#ffffff' : tone('steel', (x * 7) % 23 === 0 ? 2 : y ? 1 : 0)) : null))
      // Barbe de trois jours, et une goutte de sueur
      each(s, (x, y) => (y > 18 && x > 12 && x < 83 && Math.abs(x - 47) > 10 && hash(x, y, 5) > 0.8 ? tone('hair', 0) : null))
      const drop = squint ? 12 : 8
      s.stamp(15, drop, ['.w.', 'wbb', 'wbb', '.b.'], { w: '#eaf8ff', b: '#7fc4e8' })
    },
  },
  // Paille tressée, cicatrice, regard calme
  ronin: {
    skin: 'skin', hair: 'black', iris: '#2a1c18', open: 2, thick: 2, shadow: 8, arch: (t) => 9 + t * 2,
    over: (s) => {
      each(s, (x, y) => (y < 6 ? (y === 5 ? INK : tone('straw', (x + (y % 2 ? 2 : 0)) % 4 === 0 ? 2 : y % 2 ? 1 : 0)) : null))
      for (let y = 7; y < 23; y++) { const x = 66 + Math.round((y - 7) / 4); if (y < 13 || y > 16) s.px(x, y, '#e8a08a').px(x + 1, y, tone('skin', 2)) }
    },
  },
  // Teint de papier mâché, yeux cernés
  undertaker: {
    skin: 'pale', hair: 'grey', brow: 'black', iris: '#8a93a8', thick: 1, open: 3, arch: (t) => 9 + t * 1.2,
    under: (s) => each(s, (x, y) => {
      const d = ((Math.min(x, 95 - x) - 31) / 13) ** 2 + ((y - 16) / 5) ** 2
      return d < 1 && !(y > 12 && y < 18 && Math.min(x, 95 - x) > 22 && Math.min(x, 95 - x) < 40) ? (d > 0.7 && (x + y) % 2 ? null : '#83758a') : null
    }),
    over: (s) => { brim(s, 'black'); for (let x = 14; x < 82; x++) if (x % 9 < 5) s.px(x, 5, tone('red', 1)) },
  },
  // Les yeux de Billy au fond du cactus
  cactus: {
    ...BILLY, open: 4, arch: (t) => 9 - t * 1.6, shadow: 5,
    over: (s) => {
      hood(s, (x, y) => tone('green', x % 8 === 0 ? 2 : x % 8 === 4 ? 0 : hash(x, y, 9) > 0.93 ? 2 : 1))
      for (const [x, y] of [[4, 5], [11, 13], [4, 20], [18, 3], [27, 1], [91, 5], [84, 13], [91, 20], [77, 3], [68, 1]]) s.stamp(x - 1, y - 1, ['w.w', '.w.', 'w.w'], { w: '#f7f3d0' })
      s.stamp(42, 0, ['ppplppp..ppp', '.pplpppppp..', '...ppp.p....'], { p: tone('pink', 1), l: tone('gold', 0) })
    },
  },
  // Entre le chapeau et le foulard rouge
  masked: {
    skin: 'skin', hair: 'hair', iris: '#3a2418', thick: 4, shadow: 9, arch: (t) => 6 + t * 4,
    over: (s) => {
      brim(s, 'worn', 5)
      scarf(s, 'red', 18)
      for (const [x, y] of [[16, 23], [30, 22], [44, 21], [58, 22], [72, 23]]) s.px(x, y, '#ffffff').px(x + 1, y, '#ffffff')
    },
  },
  // Cagoule de plumes, bec sur le front : il n'est pas convaincu
  chicken: {
    ...BILLY, open: 5, thick: 2, shadow: 5, arch: (t) => 10 - t * 3,
    over: (s) => {
      // Plumes en écailles : des arrondis, décalés d'une rangée à l'autre
      hood(s, (x, y) => {
        const row = Math.floor(y / 5), dx = Math.abs(((x + (row % 2) * 5) % 10) - 4.5), edge = dx < 2 ? 4 : dx < 4 ? 3 : 1
        return tone('white', y % 5 === edge ? 2 : y % 5 === edge - 1 ? 1 : 0)
      })
      s.stamp(38, 0, ['koooooooooooooooook', '.kolllllooooooook.', '..kkooooooooodkk..', '....kkoooodkk.....', '......kkkkk.......'], { k: INK, o: tone('orange', 0), l: '#ffd08a', d: tone('orange', 2) })
      for (const x of [17, 76]) s.disc(x + 0.5, 3.5, 2.6, 2.6, 'white').px(x, 3, INK).px(x + 1, 3, INK).px(x, 4, INK).px(x + 1, 4, INK)
    },
  },
  // Monocle cerclé d'or, avec sa chaîne et son reflet
  banker: {
    skin: 'skin', hair: 'grey', iris: '#4f82b0', arch: (t, side) => (side ? 5 + t : 9 + t), open: 3,
    over: (s, squint) => {
      brim(s, 'slate')
      each(s, (x, y) => {
        const d = Math.hypot((x - 64) / 1.25, y - 14.5)
        return d > 8.2 && d < 9.3 ? tone('gold', x < 64 ? 0 : 1) : d >= 9.3 && d < 10 ? INK : null
      })
      for (let k = 0; k < 6; k++) s.px((squint ? 66 : 57) + k, 11 - k + (squint ? 7 : 3), '#ffffff').px((squint ? 67 : 58) + k, 11 - k + (squint ? 7 : 3), '#ffffff')
      for (let y = 17; y < H; y++) s.px(76 + ((y >> 1) % 2), y, tone('gold', y % 2 ? 0 : 2))
    },
  },
  // Orbites creuses : une lueur qui se rétrécit
  ghost: {
    skin: 'white', hair: 'white', iris: '#000000',
    over: (s, squint) => each(s, (x, y) => {
      const m = Math.min(x, 95 - x), d = ((m - 31) / 11) ** 2 + ((y - 14) / (squint ? 4 : 6.5)) ** 2
      if (y < 5) return y === 4 ? SPECTRE.dark : y ? (hash(x, y, 2) > 0.8 ? SPECTRE.deep : SPECTRE.mid) : SPECTRE.light
      if (d < 1) return Math.hypot(m - 32, (y - 14) * (squint ? 3 : 1)) < 2.3 ? '#ffffff' : Math.hypot(m - 32, (y - 14) * (squint ? 2 : 1)) < 3.6 ? '#8ff0ff' : d > 0.75 ? SPECTRE.dark : '#0d1a2c'
      if (d < 1.3) return SPECTRE.deep
      if (m < 10) return m === 9 ? SPECTRE.deep : (x + (y >> 2)) % 4 ? SPECTRE.mid : SPECTRE.light
      if (Math.abs(x - 47.5) < 4 && y > 17 && y > 17 + Math.abs(x - 47.5)) return SPECTRE.dark
      return y < 7 || hash(x >> 1, y >> 1, 4) > 0.9 ? SPECTRE.light : (y > 20 && (x + y) % 2) ? SPECTRE.light : SPECTRE.white
    }),
  },
}

export const costumeGaze = (id: CostumeGaze, squint: boolean): Canvas => gaze(LOOKS[id], squint)

/** Regard de chaque allure de chef ; boss.ts le recolore pour chacun, comme son dessin en pied. */
const BOSS_LOOKS: Record<BossLook, Look> = {
  // Cache-œil, balafre et cartouches au ruban
  outlaw: {
    skin: 'skin', hair: 'black', iris: '#3a2418', moustache: true, thick: 4, shadow: 7, arch: (t) => 6 + t * 3.4,
    over: (s) => {
      brim(s, 'black', 5)
      for (let x = 5; x < W; x += 11) s.stamp(x, 1, ['lm', 'md'], { l: tone('steel', 0), m: tone('steel', 1), d: tone('steel', 2) })
      each(s, (x, y) => {
        const d = ((x - 64) / 13) ** 2 + ((y - 14) / 7) ** 2, strap = Math.abs(y - (5 + (x - 8) * 0.13)) < 1 && x < 60
        return d < 1 || (strap && y > 4) || (x > 74 && Math.abs(y - (14 - (x - 74) * 0.35)) < 1) ? (d < 0.75 && x < 62 && y < 12 ? '#3c343e' : '#1c181e') : null
      })
      for (let y = 6; y < 23; y++) if (y < 11 || y > 17) s.px(27 + (y >> 2), y, '#f6cdb0').px(28 + (y >> 2), y, tone('skin', 2))
    },
  },
  // Sourcils et barbe en broussaille, dents d'ours
  trapper: {
    skin: 'skin', hair: 'ginger', iris: '#4a3018', thick: 5, open: 2, shadow: 7, arch: (t) => 6 + t * 1.6,
    over: (s) => {
      brim(s, 'worn', 5)
      for (let x = 6; x < W; x += 9) s.stamp(x, 4, ['www', 'wws', '.w.'], { w: '#fff8ea', s: '#c8bca8' })
      each(s, (x, y) => (y > 18 + Math.max(0, 14 - Math.abs(x - 47.5)) / 4 + (x % 3) * 0.6 ? tone('ginger', x % 5 === 0 ? 0 : (x + y) % 3 ? 1 : 2) : null))
      for (const x of [22, 27, 33, 38, 57, 62, 68, 73]) s.px(x, 6, tone('ginger', 0)).px(x + 1, 5, tone('ginger', 0))
    },
  },
  // Cils, grain de beauté, rose au chapeau
  widow: {
    skin: 'skin', hair: 'ginger', brow: 'black', iris: '#3f8a4a', thick: 1, open: 4, shadow: 6, arch: (t) => 9 - 3 * Math.sin(t * 2.4) + t * 2,
    over: (s, squint) => {
      brim(s, 'black')
      for (let x = 0; x < W; x++) s.px(x, 1, tone('purple', x % 6 ? 1 : 0))
      for (const flip of [false, true]) {
        const at = (x: number) => (flip ? W - 1 - x : x)
        for (const [x, y] of [[22, 13], [21, 12], [20, 11], [19, 10], [22, 14], [25, 12], [24, 11], [28, 12], [27, 11]]) s.px(at(x), y + (squint ? 1 : 0), INK)
        for (let x = 24; x < 39; x++) s.px(at(x), 12, tone('purple', 0))
      }
      s.px(70, 21, INK).px(71, 21, INK)
      s.stamp(74, 0, ['..rrrr..', '.rRRrRr.', 'rRrrRrRr', 'rRrRRrrr', '.rrRrrgg', '..rrgggg'], { r: tone('red', 0), R: tone('red', 2), g: tone('green', 1) })
    },
  },
  // Cordon doré, yeux d'acier
  colonel: {
    skin: 'skin', hair: 'silver', iris: '#5a86b8', thick: 3, shadow: 7, arch: (t, side) => (side ? 5 + t * 2 : 7 + t * 2), moustache: true,
    over: (s) => {
      brim(s, 'black', 5)
      for (let x = 0; x < W; x++) s.px(x, 2 + ((x >> 1) % 2), tone('gold', x % 4 ? 1 : 0))
    },
  },
  // Joues creuses, regard fixe et cerné
  preacher: {
    skin: 'pale', hair: 'silver', brow: 'black', iris: '#5f9ac0', thick: 2, open: 4, shadow: 8, arch: (t) => 8 + t * 2.4,
    under: (s) => each(s, (x, y) => {
      const m = Math.min(x, 95 - x), d = ((m - 31) / 13) ** 2 + ((y - 15) / 6) ** 2
      return d < 1 && !(m > 22 && m < 40 && y > 12 && y < 19) ? (d > 0.7 && (x + y) % 2 ? null : tone('pale', 2)) : null
    }),
    over: (s) => brim(s, 'black', 5),
  },
}
export const bossGaze = (look: BossLook, squint: boolean): Canvas => gaze(BOSS_LOOKS[look], squint)
