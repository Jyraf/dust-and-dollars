import { hash, INK } from '../../assets/sprites/canvas'
import { Sheet, tone } from '../../assets/sprites/sheet'
import { BOARD_H, BOARD_W } from './paint'

/** Dessins du rodéo (GDD §6.7) : l'enclos, et Billy en selle, un bras en l'air. */
export const GROUND = BOARD_H - 12

/** Où Billy s'assoit sur chaque animal, dans son dessin ordinaire ; `sink` : on ne voit pas ses pattes jusqu'en bas. */
export const SEAT: Record<string, readonly [x: number, y: number, sink?: number]> = {
  armadillo: [19, 6], raccoon: [23, 10], opossum: [22, 16], giraffe: [18, 68, 26], buffalo: [21, 19], coyote: [24, 16], raven: [15, 14], vulture: [16, 16],
  skunk: [26, 20], rattlesnake: [20, 22], turtle: [24, 4], beaver: [22, 19], mule: [28, 25], grizzly: [29, 15], hen: [19, 22],
}

let pen: Sheet | undefined
export const corral = (): Sheet => (pen ??= (() => {
  const s = new Sheet(BOARD_W, BOARD_H), far = GROUND - 34
  const sky = ['#f0b45c', '#f4c070', '#f6cc86', '#f8d89e']
  for (let y = 0; y < far; y++) s.rect(0, y, BOARD_W, 1, sky[Math.min(3, Math.floor((y / far) * 4))]!)
  // Deux buttes au loin
  s.spans([[far - 40, 14, 40], [far - 34, 10, 46], [far, 2, 56]], 'orange', { ink: false, shade: 6 }).spans([[far - 28, 122, 160], [far - 22, 118, 166], [far, 108, 178]], 'orange', { ink: false, shade: 6 })
  for (let y = far; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) s.px(x, y, hash(x >> 2, y, 7) > 0.88 ? '#b9713c' : hash(x >> 1, y, 3) > 0.94 ? '#e8a868' : y < far + 3 ? '#b9713c' : '#d08a50')
  // La barrière de l'enclos, derrière
  for (const y of [far - 14, far - 3]) s.shape((_, j) => j >= y && j < y + 5, 'wood', { shade: 0 })
  for (let x = 8; x < BOARD_W; x += 40) s.shape((i, j) => i >= x && i < x + 6 && j >= far - 20 && j < far + 8, 'wood', { shade: 2 })
  return s
})())

/** Billy assis, de profil : (17, 33) est le fond de son pantalon. */
export const RIDER = { x: 17, y: 33 } as const
let rider: Sheet | undefined
export const cowboy = (): Sheet => (rider ??= (() => {
  const s = new Sheet(40, 50)
  // Bras levé, derrière la tête
  s.limb([[14, 20], [8, 15], [6, 7]], 2, 'cream', { shade: 1 }).disc(6, 4.6, 2, 2, 'skin', { shade: 1 })
  // Torse et gilet
  s.spans([[17, 12, 21], [25, 12, 21], [32, 13, 21]], 'cream').spans([[18, 12, 17], [31, 13, 17]], 'leather', { shade: 1 })
  // Jambe et botte, talon en bas
  s.limb([[17, 33], [25, 34], [24, 42]], 2.8, 'denim').spans([[41, 21, 27], [46, 21, 27], [48, 21, 31]], 'dark', { shade: 1 }).px(20, 46, tone('gold', 0)).px(19, 47, tone('gold', 0))
  s.rect(13, 30, 9, 2, tone('dark', 1)).rect(20, 30, 2, 2, tone('gold', 0))
  // L'autre main tient la corde
  s.limb([[18, 20], [23, 26], [29, 27]], 1.9, 'cream', { shade: 1 }).disc(30.4, 27, 1.8, 1.8, 'skin', { shade: 1 })
  // Tête, foulard, chapeau
  s.spans([[8, 13, 22], [13, 13, 22], [15, 14, 21]], 'skin').rect(20, 10, 1, 2, INK).rect(18, 13, 4, 1, tone('hair', 2)).spans([[15, 12, 21], [17, 13, 19]], 'red', { shade: 1 })
  return s.spans([[1, 14, 20], [6, 13, 21]], 'brown').rect(13, 5, 9, 1, tone('red', 1)).spans([[7, 8, 26], [8, 9, 25]], 'brown')
})())
