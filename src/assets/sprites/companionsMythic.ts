import type { Ramp } from './anatomy'
import { INK, type Canvas } from './canvas'
import { COMPANION_ART } from './companions'
import { Sheet, tone, type Material } from './sheet'

/**
 * Compagnons mythiques (GDD §6.7) : le même animal, une robe de légende et une tenue bien à lui.
 * On repeint le dessin d'origine teinte par teinte, puis on l'habille ; `dx`, `dy` des tenues sont ceux du dessin d'origine.
 */
type Pose = '' | '.attack' | '.after' | '.night'
type Wear = (s: Dressed) => void
interface Look {
  /** Teintes d'origine → teintes de légende. */
  coat?: readonly (readonly [Ramp, Ramp])[]
  wear: Partial<Record<Pose, Wear>>
}

/** Marge ajoutée autour du dessin, pareille des deux côtés : l'animal reste centré, ses pieds restent en bas. */
const SIDE = 6, TOP = 12

/** Une toile où l'on dessine avec les repères de l'animal d'origine. */
class Dressed extends Sheet {
  private at(x: number, y: number): [number, number] { return [Math.round(x) + SIDE, Math.round(y) + TOP] }
  row(y: number, l: number, r: number, color: string): this { const [a, b] = this.at(l, y); return this.rect(a, b, Math.round(r) - Math.round(l) + 1, 1, color) as this }
  /** Chapeau posé sur la tête : `y` est la ligne du bord. `r` : demi-largeur du bord. */
  hat(kind: 'cowboy' | 'top' | 'bowler' | 'straw', x: number, y: number, r: number, felt: Material, band: Material): this {
    const [cx, by] = this.at(x, y), c = Math.max(3, Math.round(r * (kind === 'top' || kind === 'bowler' ? 0.62 : 0.5))), h = kind === 'top' ? Math.round(r * 1.15) : kind === 'bowler' ? Math.round(r * 0.75) : Math.round(r * 0.8)
    if (kind === 'top') this.spans([[by - h, cx - c, cx + c], [by, cx - c + 1, cx + c - 1]], felt)
    else if (kind === 'bowler') this.spans([[by - h, cx - c + 2, cx + c - 2], [by - h + 2, cx - c, cx + c], [by, cx - c, cx + c]], felt)
    else {
      this.spans([[by - h, cx - c + 1, cx + c - 1], [by - 1, cx - c, cx + c], [by, cx - c - 1, cx + c + 1]], felt)
      this.px(cx, by - h, tone(felt, 2)).px(cx, by - h - 1, INK).px(cx, by - h + 1, tone(felt, 2))
    }
    this.rect(cx - c, by - 2, c * 2 + 1, 2, tone(band)).rect(cx - c, by - 2, 2, 1, tone(band, 0)).rect(cx + c, by - 2, 1, 2, tone(band, 2))
    this.spans([[by, cx - r, cx + r], [by + 1, cx - r + 1, cx + r - 1]], felt)
    // Le bord remonte aux deux bouts
    if (kind === 'cowboy') for (const side of [-1, 1]) this.px(cx + side * r, by - 1, tone(felt, 0)).px(cx + side * r, by - 2, INK).px(cx + side * (r + 1), by - 1, INK)
    return this
  }
  /** Foulard : un tour de cou entre deux points, et sa pointe. */
  scarf([x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], cloth: Material, point = 6): this {
    const a = this.at(x0, y0), b = this.at(x1, y1)
    this.limb([a, b], 1.6, cloth, { shade: 1 })
    if (point > 0) this.spans([[b[1], b[0] - point * 0.7, b[0] + 2], [b[1] + point, b[0] - 1, b[0]]], cloth, { shade: 1 })
    return this
  }
  star(x: number, y: number): this {
    const [a, b] = this.at(x, y)
    return this.stamp(a - 3, b - 3, ['...k...', '..kyk..', 'kkywykk', 'kywyyok', '.kyyok.', 'kyokyok', 'kk...kk'], { k: INK, y: tone('gold', 0), w: '#fff8dc', o: tone('gold', 1) }) as this
  }
  art(x: number, y: number, rows: readonly string[], palette: Record<string, string>): this { const [a, b] = this.at(x, y); return this.stamp(a, b, rows, palette) as this }
}

const BLACK: Ramp = ['#8d8a9c', '#5b5869', '#403d4c', '#2d2a37', '#211e29', '#17151d']
const WHITE: Ramp = ['#ffffff', '#f5efe6', '#dcd2c8', '#b8aca6', '#8d8280', '#655b5c']
const GILT: Ramp = ['#fff2ae', '#ffd75e', '#e8ae30', '#b87f1e', '#835617', '#573a18']
const SILVER: Ramp = ['#f2f4f8', '#cdd3dc', '#a2a9b8', '#787f92', '#545a6c', '#393d4c']
const RUST: Ramp = ['#f2b27c', '#d0783e', '#a65528', '#7c3a1e', '#572818', '#3b1c14']

/** Teintes d'origine, telles qu'écrites dans `companions.ts`. */
const FROM = {
  armadillo: ['#f0dcb8', '#d2b48a', '#ae8e68', '#87694e', '#5e4738', '#402f2a'],
  greyfur: ['#d6d0c8', '#b0a8a2', '#8c8480', '#6a6262', '#4c464a', '#342f36'],
  opossum: ['#f2eee6', '#ccc6be', '#a29c98', '#7a7476', '#565158', '#3a363e'],
  giraffe: ['#d08a50', '#b06a38', '#8e5028', '#6c3a20', '#4c281a', '#341c16'],
  hide: ['#c4926a', '#9a6c4c', '#774f38', '#583a2b', '#3e2922', '#2b1d1a'],
  wool: ['#7c5a44', '#573c2e', '#412c24', '#30211d', '#231917', '#191212'],
  saddle: ['#d4c2a6', '#a6937c', '#7d6c5c', '#5c4d44', '#423731', '#2e2624'],
  tawny: ['#f4cf9c', '#dba968', '#b98549', '#8e6238', '#64432b', '#442d21'],
  raven: ['#a9c0ee', '#6078b0', '#3b476c', '#282d43', '#1c1e2c', '#14151e'],
  plum: ['#c49a72', '#96704f', '#70503a', '#523a2c', '#3a2923', '#291e1c'],
  mule: ['#d8b896', '#b08e70', '#8a6c54', '#684f3e', '#4a372d', '#332622'],
  turtle: ['#e6c878', '#c29a50', '#94703a', '#6c4f2c', '#4a3622', '#33261c'],
  horn: ['#8a6a44', '#664c32', '#4a3626', '#36281e', '#281e18', '#1c1614'],
  sand: ['#f4dcaa', '#d8b67c', '#b08c58', '#86683f', '#5f4a30', '#433526'],
  back: ['#b07c4c', '#8a5a36', '#684026', '#4c2e1e', '#362218', '#281a14'],
  beaver: ['#d49a64', '#a87042', '#82522f', '#603b25', '#442a1e', '#301f19'],
  grizzly: ['#d8a468', '#ab7644', '#825432', '#5f3c27', '#432b20', '#2f201a'],
} as const satisfies Record<string, Ramp>

const LOOKS: Record<string, Look> = {
  // Carapace d'or : la boule de bowling de luxe
  armadillo: { coat: [[FROM.armadillo, GILT]], wear: { '': (s) => s.hat('bowler', 37, 9, 7, 'black', 'red'), '.attack': () => {} } },
  // Gentleman cambrioleur
  raccoon: { coat: [[FROM.greyfur, BLACK]], wear: { '': (s) => s.scarf([36, 13], [36, 21], 'red', 5).hat('top', 42, 5, 7, 'black', 'gold'), '.attack': (s) => s.scarf([36, 13], [37, 21], 'red', 5).hat('top', 42, 5, 7, 'black', 'gold') } },
  // Feu Barnabé, en tenue d'enterrement : le sien
  opossum: { wear: { '': (s) => s.hat('top', 42, 11, 7, 'black', 'purple').scarf([36, 17], [36, 27], 'purple', 0), '.attack': (s) => s.hat('top', 42, 11, 7, 'black', 'purple').scarf([36, 17], [36, 27], 'purple', 0), '.after': (s) => s.hat('top', 50, 30, 6, 'black', 'purple') } },
  giraffe: { coat: [[FROM.giraffe, BLACK]], wear: { '': (s) => s.hat('cowboy', 46, 6, 11, 'white', 'red'), '.attack': (s) => s.hat('cowboy', 85, 40, 11, 'white', 'red') } },
  // Le bison blanc
  buffalo: { coat: [[FROM.hide, WHITE], [FROM.wool, SILVER]], wear: { '': (s) => s.hat('cowboy', 58, 9, 11, 'black', 'gold'), '.attack': (s) => s.hat('cowboy', 62, 14, 11, 'black', 'gold') } },
  coyote: { coat: [[FROM.saddle, BLACK], [FROM.tawny, SILVER]], wear: { '': (s) => s.hat('cowboy', 45, 9, 9, 'black', 'red'), '.attack': (s) => s.hat('cowboy', 46, 9, 9, 'black', 'red'), '.night': (s) => s.hat('cowboy', 36, 12, 8, 'black', 'red') } },
  raven: { coat: [[FROM.raven, BLACK]], wear: { '': (s) => s.hat('top', 27, 5, 6, 'purple', 'gold'), '.attack': (s) => s.hat('top', 41, 14, 6, 'purple', 'gold') } },
  vulture: { coat: [[FROM.plum, SILVER]], wear: { '': (s) => s.hat('bowler', 33, 3, 7, 'black', 'gold'), '.attack': (s) => s.hat('bowler', 51, 14, 7, 'black', 'gold') } },
  skunk: { wear: { '': (s) => s.hat('straw', 40, 17, 8, 'cream', 'pink'), '.attack': (s) => s.hat('straw', 13, 17, 8, 'cream', 'pink') } },
  rattlesnake: { coat: [[FROM.sand, WHITE], [FROM.back, RUST]], wear: { '': (s) => s.hat('cowboy', 34, 5, 8, 'black', 'gold'), '.attack': (s) => s.hat('cowboy', 57, 6, 8, 'black', 'gold') } },
  turtle: { coat: [[FROM.turtle, GILT], [FROM.horn, BLACK]], wear: { '': (s) => s.scarf([40, 14], [45, 17], 'red', 5).hat('cowboy', 48, 5, 7, 'white', 'red'), '.attack': () => {} } },
  beaver: { coat: [[FROM.beaver, RUST]], wear: { '': (s) => s.hat('bowler', 38, 5, 9, 'gold', 'dark'), '.attack': (s) => s.hat('bowler', 38, 5, 9, 'gold', 'dark') } },
  mule: { coat: [[FROM.mule, BLACK]], wear: { '': (s) => s.hat('straw', 59, 7, 10, 'straw', 'red'), '.attack': (s) => s.hat('straw', 21, 15, 10, 'straw', 'red') } },
  grizzly: { coat: [[FROM.grizzly, BLACK]], wear: { '': (s) => s.scarf([57, 13], [62, 30], 'red', 8).hat('cowboy', 67, 7, 12, 'white', 'gold'), '.attack': (s) => s.scarf([27, 28], [44, 33], 'red', 9).star(28, 48).hat('cowboy', 39, 10, 12, 'white', 'gold') } },
  // Elle reste en or : on ne touche pas à la perfection
  hen: { wear: { '': (s) => s.hat('cowboy', 30, 8, 8, 'black', 'gold').star(24, 26), '.attack': (s) => s.hat('cowboy', 30, 8, 8, 'black', 'gold').star(24, 26) } },
}

function dress(draw: () => Canvas, { coat = [] }: Look, wear: Wear | undefined): Canvas {
  const from = draw(), s = new Dressed(from.width + SIDE * 2, from.height + TOP), dyes = new Map(coat.flatMap(([a, b]) => a.map((color, i) => [color, b[i]!] as const)))
  from.cells.forEach((color, n) => color && s.px((n % from.width) + SIDE, Math.floor(n / from.width) + TOP, dyes.get(color) ?? color))
  wear?.(s)
  return s
}

export const COMPANION_MYTHIC_ART: Record<string, () => Canvas> = Object.fromEntries(
  Object.entries(LOOKS).flatMap(([id, look]) => (['', '.attack', '.after', '.night'] as const)
    .filter((pose) => COMPANION_ART[`companion.${id}${pose}`])
    .map((pose) => [`companion.${id}.mythic${pose}`, () => dress(COMPANION_ART[`companion.${id}${pose}`]!, look, look.wear[pose])])),
)
