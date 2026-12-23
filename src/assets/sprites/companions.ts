import { INK, type Canvas } from './canvas'
import { outline } from './horse'
import { keys, Sheet, tone, type Material } from './sheet'

/** Compagnons (GDD §6.7), de profil, tournés vers la droite : au repos, puis en pleine attaque. Pieds au bas du dessin. */
type Point = readonly [number, number]

const blob = (s: Sheet, points: readonly Point[], material: Material, shade = 1): Sheet => s.shape(outline(points), material, { shade })
/** Repeint l'intérieur d'une forme (jamais le contour). */
function glaze(s: Sheet, inside: (x: number, y: number) => boolean, color: string): Sheet {
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (inside(x, y) && s.get(x, y) !== undefined && s.get(x, y) !== INK) s.px(x, y, color)
  return s
}
const oval = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
const eye = (s: Sheet, x: number, y: number): Sheet => s.rect(x, y, 2, 2, INK).px(x, y, '#ffffff')
/** Pattes : du haut vers le sol, celles du fond d'abord (dans l'ombre). */
function legs(s: Sheet, xs: readonly number[], top: number, ground: number, radius: number, material: Material, back = false): Sheet {
  for (const x of xs) s.limb([[x, top], [x, ground - 1]], radius, material, { shade: back ? 9 : 1 })
  return s
}

function armadillo(): Sheet {
  const s = new Sheet(40, 24)
  s.limb([[9, 15], [4, 19], [1, 20]], 1, 'pink', { shade: 0 })
  legs(s, [14, 26], 16, 22, 1.4, 'pink', true)
  legs(s, [11, 23], 16, 22, 1.6, 'pink')
  blob(s, [[26, 10], [30, 8], [33, 11], [38, 15], [38, 17], [33, 18], [28, 18], [25, 15]], 'pink')
  blob(s, [[28, 9], [27, 3], [30, 3], [31, 8]], 'pink').px(29, 5, tone('pink', 2)).px(29, 6, tone('pink', 2))
  blob(s, [[5, 17], [6, 10], [12, 4], [19, 3], [25, 6], [28, 12], [28, 17], [17, 18]], 'tan', 2)
  for (const x of [11, 15, 19, 23]) for (let y = 4; y < 17; y++) {
    const dx = Math.round((x - 17) * (1 + (y - 10) * 0.05))
    if (s.get(17 + dx, y) !== INK && s.get(17 + dx, y)) s.px(17 + dx, y, tone('brown', 2)).px(16 + dx, y, tone('tan', 0))
  }
  glaze(s, (x, y) => y === 16 && x > 5 && x < 28, tone('tan', 2))
  return eye(s, 32, 12).px(38, 15, INK).px(38, 16, INK).px(35, 17, tone('pink', 2)).px(34, 17, tone('pink', 2))
}
function armadilloBall(): Sheet {
  const s = new Sheet(24, 24)
  s.disc(11.5, 11.5, 10, 10, 'tan', { shade: 2 })
  // Bandes de la carapace, en éventail autour de la tête repliée
  for (let a = 0; a < 7; a++) for (let r = 4; r < 9.4; r += 0.5) {
    const angle = 0.5 + a * 0.75
    s.px(Math.round(11.5 + Math.cos(angle + r * 0.05) * r), Math.round(11.5 + Math.sin(angle + r * 0.05) * r), tone('brown', 2))
  }
  s.disc(12, 12, 3, 2.6, 'pink', { shade: 1 })
  return s.px(12, 11, INK).px(13, 11, INK)
}

function raccoon(run: boolean): Sheet {
  const s = new Sheet(46, 32)
  // Queue annelée
  const tail: Point[] = run ? [[13, 18], [7, 13], [1, 12], [1, 17], [6, 19], [12, 24]] : [[13, 22], [7, 20], [6, 12], [2, 6], [1, 13], [3, 22], [11, 28]]
  s.shape(outline(tail), 'grey', { shade: 1, tint: (x, y) => ((run ? x : y) % 6 < 3 ? 'black' : 'silver') })
  if (run) {
    s.limb([[17, 23], [12, 28], [9, 27]], 1.6, 'black').limb([[31, 23], [37, 27], [40, 26]], 1.6, 'black')
    s.limb([[20, 24], [16, 30]], 1.6, 'black').limb([[28, 24], [32, 30]], 1.6, 'black')
  } else {
    legs(s, [18, 30], 23, 30, 1.6, 'black', true)
    legs(s, [15, 27], 23, 30, 1.8, 'black')
  }
  blob(s, [[11, 23], [13, 16], [20, 13], [28, 14], [33, 18], [32, 25], [22, 27], [14, 27]], 'grey', 2)
  glaze(s, oval(20, 16, 6, 1.6), tone('grey', 0))
  // Tête : oreilles, masque, museau
  s.disc(28.5, 6, 2.6, 2.8, 'grey', { shade: 1 }).disc(37.5, 6, 2.6, 2.8, 'grey', { shade: 1 }).px(28, 6, tone('black')).px(29, 6, tone('black')).px(37, 6, tone('black')).px(38, 6, tone('black'))
  blob(s, [[25, 13], [27, 8], [33, 6], [39, 8], [42, 13], [45, 16], [42, 19], [34, 20], [27, 18]], 'grey')
  glaze(s, oval(36, 18, 8, 2.4), tone('silver', 0))
  glaze(s, (x, y) => y >= 9 && y <= 10 && x > 27 && x < 42, tone('silver', 0))
  glaze(s, (x, y) => y >= 11 && y <= 14 && x > 26 && x < 42, tone('black'))
  s.rect(31, 12, 2, 2, '#ffffff').px(32, 13, INK).rect(38, 12, 2, 2, '#ffffff').px(39, 13, INK)
  s.rect(43, 15, 2, 2, INK).px(40, 18, INK).px(41, 18, INK)
  // Son butin entre les dents, pris dans la poche du bandit
  if (run) s.stamp(38, 18, ['.kkkkkkk', 'klllllmk', 'klmwwmmk', 'klmwwmmk', 'kllmmmdk', '.kkkkkkk'], { ...keys('green'), w: '#f4e8c8' })
  return s
}

function opossum(shooting: boolean): Sheet {
  const s = new Sheet(46, 34)
  // La queue nue tient le revolver
  const tail: Point[] = shooting ? [[12, 24], [5, 22], [3, 14], [8, 8], [16, 6]] : [[12, 25], [5, 25], [2, 19], [4, 13], [8, 12]]
  s.limb(tail, 1.1, 'pink', { shade: 1 })
  const [gx, gy] = tail[tail.length - 1]
  s.stamp(gx - 2, gy - 6, ['...k.........k.', '..kkkkkkkkkkkkk', '.klllllllllllmk', '.kmdmdmkkkkkkk.', 'kwwkmdmk.......', 'kwwkkkk........', 'kwwk...........', '.kk............'], keys('steel', { w: tone('wood') }))
  legs(s, [18, 30], 25, 32, 1.4, 'pink', true)
  legs(s, [15, 27], 25, 32, 1.5, 'pink')
  blob(s, [[11, 26], [12, 19], [19, 15], [28, 16], [33, 20], [32, 27], [22, 29], [14, 29]], 'silver', 2)
  for (const [x, y] of [[16, 20], [20, 18], [24, 20], [18, 24], [23, 25], [28, 19], [27, 24]]) s.px(x, y, tone('grey')).px(x - 1, y + 1, tone('grey'))
  s.disc(30, 11, 2.4, 2.8, 'black', { shade: 1 }).disc(35, 10, 2.4, 2.8, 'black', { shade: 1 }).px(30, 11, tone('pink')).px(35, 10, tone('pink'))
  blob(s, [[27, 19], [29, 14], [34, 12], [38, 15], [45, 20], [44, 22], [37, 24], [30, 24]], 'white')
  glaze(s, (x, y) => Math.abs(y - 16) < 2 && x > 33 && x < 38, tone('silver', 1))
  s.rect(35, 16, 2, 3, INK).px(35, 16, '#ffffff').rect(43, 19, 2, 2, tone('pink')).px(44, 19, INK)
  for (const x of [38, 40, 42]) s.px(x, 22, INK).px(x + 1, 23, INK)
  return s
}
/** L'opossum fait le mort, langue pendante, après chaque tir. */
function opossumDead(): Sheet {
  const s = new Sheet(46, 34)
  s.limb([[12, 28], [6, 30], [2, 27]], 1.1, 'pink', { shade: 1 })
  for (const x of [15, 19, 27, 31]) s.limb([[x, 25], [x + 1, 17]], 1.4, 'pink')
  blob(s, [[10, 28], [13, 23], [22, 22], [31, 23], [34, 28], [31, 32], [21, 33], [13, 32]], 'silver', 2)
  s.disc(33, 32, 2.4, 1.6, 'black', { shade: 1 })
  blob(s, [[30, 28], [34, 24], [40, 25], [45, 28], [44, 30], [38, 32], [32, 32]], 'white')
  for (const [x, y] of [[36, 26], [38, 26], [37, 27], [36, 28], [38, 28]]) s.px(x, y, INK)
  return s.rect(41, 30, 2, 3, tone('red', 0)).px(44, 28, tone('pink', 2))
}

/** La girafe échappée du cirque ; `bonk` : le cou s'abat vers l'avant. */
function giraffe(bonk: boolean): Sheet {
  const s = new Sheet(bonk ? 104 : 62, 128)
  const coat = 'straw', ground = 126
  const patch = (x: number, y: number) => {
    // Taches irrégulières séparées par un filet clair
    const u = x + ((Math.floor(y / 7) % 2) * 4), v = y + ((Math.floor(x / 9) % 2) * 2)
    return ((u % 8) + 8) % 8 > 1.4 && ((v % 7) + 7) % 7 > 1.6
  }
  const spots = { tint: (x: number, y: number): Material => (patch(x, y) ? 'suede' : coat), shade: 2 }
  s.limb([[8, 72], [4, 82], [4, 92]], 1, coat, { shade: 0 }).disc(4, 94, 1.8, 3, 'hair', { shade: 1 })
  const leg = (x: number, back: boolean) => {
    s.limb([[x, 84], [x + 0.5, 104], [x, ground - 3]], 2, coat, { shade: back ? 9 : 1, tint: (_, y) => (y < 98 && patch(x, y) ? 'suede' : coat) })
    s.spans([[ground - 4, x - 2, x + 2], [ground, x - 2, x + 3]], 'dark')
  }
  leg(16, true); leg(36, true)
  s.shape(outline([[7, 84], [8, 72], [16, 68], [28, 66], [38, 60], [42, 66], [42, 80], [36, 88], [22, 89], [12, 90]]), coat, spots)
  leg(11, false); leg(33, false)
  // Le haut des pattes se fond dans le corps
  for (const x of [11, 33]) for (let y = 81; y < 87; y++) for (let i = x - 3; i <= x + 3; i++) if (s.get(i, y) === INK) s.px(i, y, tone(coat))
  const neck: Point[] = bonk ? [[32, 70], [32, 58], [46, 46], [66, 44], [84, 50], [82, 57], [64, 53], [50, 56], [43, 66], [42, 74]] : [[31, 72], [34, 54], [38, 32], [41, 17], [47, 17], [47, 34], [45, 54], [43, 74]]
  s.shape(outline(neck), coat, spots)
  for (let y = 57; y < 77; y++) for (let x = 32; x < (bonk ? 42 : 43); x++) if (s.get(x, y) === INK && s.get(x - 1, y) && s.get(x + 1, y) && s.get(x, y - 1) && s.get(x, y + 1)) s.px(x, y, tone(patch(x, y) ? 'suede' : coat))
  // Crinière et collerette de cirque
  if (bonk) s.limb([[33, 56], [46, 45], [66, 43], [80, 47]], 1, 'hair', { shade: 0 })
  else s.limb([[32, 62], [35, 46], [38, 30], [40, 18]], 1, 'hair', { shade: 0 })
  const ruff: Point[] = bonk ? [[74, 42], [79, 44], [76, 59], [71, 57]] : [[36, 22], [51, 22], [51, 27], [36, 27]]
  s.shape(outline(ruff), 'red', { shade: 1, tint: (x, y) => ((bonk ? y : x) % 4 < 2 ? 'red' : 'white') })
  // Tête
  const [hx, hy] = bonk ? [80, 47] : [40, 8]
  s.limb([[hx + 3, hy + 1], [hx + 2, hy - 5]], 0.8, coat, { shade: 0 }).limb([[hx + 7, hy + 1], [hx + 7, hy - 5]], 0.8, coat, { shade: 0 })
  s.disc(hx + 2, hy - 6, 1.4, 1.2, 'hair', { shade: 0 }).disc(hx + 7, hy - 6, 1.4, 1.2, 'hair', { shade: 0 })
  blob(s, [[hx + 1, hy + 2], [hx - 5, hy], [hx - 5, hy + 3], [hx + 1, hy + 5]], coat)
  blob(s, [[hx, hy + 1], [hx + 7, hy], [hx + 13, hy + 4], [hx + 20, hy + 8], [hx + 20, hy + 12], [hx + 12, hy + 12], [hx + 3, hy + 11], [hx, hy + 6]], coat)
  glaze(s, (x, y) => x > hx + 14 && y > hy, tone('cream', 0))
  s.rect(hx + 8, hy + 3, 2, 3, INK).px(hx + 8, hy + 3, '#ffffff').px(hx + 7, hy + 2, INK).px(hx + 10, hy + 2, INK)
  return s.px(hx + 18, hy + 7, INK).px(hx + 17, hy + 10, INK).px(hx + 16, hy + 10, INK).px(hx + 18, hy + 10, INK)
}

function coyote(pose: 'stand' | 'leap' | 'howl'): Sheet {
  const s = new Sheet(54, 42)
  const leap = pose === 'leap', howl = pose === 'howl'
  const tail: Point[] = leap ? [[12, 20], [6, 15], [1, 14], [1, 18], [6, 22], [12, 25]] : [[13, 21], [8, 23], [3, 32], [2, 37], [6, 36], [10, 30], [14, 27]]
  s.shape(outline(tail), 'brown', { shade: 1, tint: (x, y) => (leap ? (x < 5 ? 'black' : 'brown') : y > 32 ? 'black' : 'brown') })
  if (leap) {
    s.limb([[16, 24], [10, 30], [5, 33]], 1.6, 'tan', { shade: 9 }).limb([[35, 24], [42, 30], [50, 29]], 1.6, 'tan', { shade: 9 })
    s.limb([[18, 25], [13, 32], [8, 36]], 1.7, 'tan')
  } else {
    legs(s, [19, 34], 26, 40, 1.5, 'tan', true)
    legs(s, [16, 31], 26, 40, 1.7, 'tan')
    for (const x of [16, 19, 31, 34]) s.px(x + 2, 39, tone('tan', 0)).px(x + 2, 40, INK)
  }
  blob(s, [[12, 25], [13, 20], [20, 17], [29, 16], [36, 14], [39, 19], [37, 27], [30, 29], [22, 26], [15, 30]], 'tan', 2)
  glaze(s, (x, y) => y < 19 + (x < 20 ? 2 : 0) && x > 12 && x < 36, tone('brown'))
  glaze(s, oval(35, 25, 3.6, 3), tone('cream', 0))
  if (howl) {
    blob(s, [[32, 18], [33, 11], [37, 8], [42, 1], [45, 2], [44, 8], [42, 14], [39, 20]], 'tan')
    blob(s, [[33, 12], [29, 8], [30, 6], [36, 9]], 'brown').px(39, 8, INK).px(38, 8, INK).px(44, 2, INK).px(45, 2, INK)
    s.limb([[43, 9], [46, 6]], 1, 'cream', { shade: 0 })
  } else {
    blob(s, [[33, 12], [32, 3], [35, 3], [38, 9]], 'brown').px(34, 7, tone('pink'))
    blob(s, [[38, 10], [39, 2], [42, 4], [42, 10]], 'brown').px(40, 6, tone('pink')).px(40, 7, tone('pink'))
    blob(s, [[33, 18], [34, 11], [40, 9], [45, 12], [52, 15], [51, 18], [44, 20], [37, 22]], 'tan')
    glaze(s, (x, y) => y > 17 && y < 22 && x > 38, tone('cream', 0))
    s.rect(41, 12, 2, 2, '#f8d048').px(42, 13, INK).px(41, 11, INK).px(42, 11, INK).px(40, 11, INK).rect(51, 14, 2, 2, INK)
    if (leap) s.limb([[44, 20], [49, 21]], 0.8, 'cream', { shade: 0 }).px(47, 18, '#ffffff').px(49, 18, '#ffffff').limb([[34, 27], [40, 33], [47, 33]], 1.7, 'tan')
    else for (const x of [45, 46, 47, 48]) s.px(x, 18, tone('brown', 2))
  }
  // Foulard
  const [nx, ny] = howl ? [34, 17] : [33, 18]
  blob(s, [[nx, ny], [nx + 7, ny + 1], [nx + 6, ny + 4], [nx + 3, ny + 9], [nx, ny + 4]], 'red')
  return s.px(nx + 3, ny + 3, '#ffffff').px(nx + 2, ny + 5, '#ffffff')
}

function buffalo(charge: boolean): Sheet {
  const s = new Sheet(66, 48)
  const ground = 46, dy = charge ? 5 : 0
  s.limb(charge ? [[8, 20], [3, 15], [1, 12]] : [[8, 20], [5, 27], [5, 33]], 0.9, 'brown', { shade: 0 }).disc(charge ? 2 : 5, charge ? 11 : 35, 1.6, 2.4, 'hair', { shade: 1 })
  const leg = (x: number, foot: number, back: boolean) => {
    s.limb([[x, 30], [(x + foot) / 2, 37], [foot, ground - 2]], back ? 1.9 : 2.2, 'brown', { shade: back ? 9 : 1 })
    s.spans([[ground - 3, foot - 2, foot + 2], [ground, foot - 2, foot + 2]], 'black', { shade: 1 })
  }
  leg(18, charge ? 23 : 18, true); leg(42, charge ? 50 : 42, true)
  leg(13, charge ? 7 : 13, false); leg(37, charge ? 33 : 37, false)
  // Croupe basse, bosse énorme
  blob(s, [[7, 30], [8, 20], [16, 16], [24, 14], [32, 7], [41, 5], [49, 10], [52, 20], [48, 33], [38, 36], [26, 34], [14, 34]], 'brown', 2)
  glaze(s, oval(15, 20, 5, 2), tone('brown', 0))
  // Toison sombre des épaules
  s.shape(outline([[28, 11], [34, 6], [41, 5], [49, 10], [52, 20], [48, 33], [42, 38], [37, 35], [35, 38], [31, 32], [28, 22]]), 'hair', { shade: 1 })
  for (const [x, y] of [[33, 13], [38, 10], [43, 13], [36, 19], [41, 21], [34, 26], [40, 28], [45, 18]]) s.stamp(x, y, ['l.', '.l', 'd.'], keys('hair'))
  // Tête basse, barbe et cornes
  blob(s, [[45, 32 + dy], [54, 32 + dy], [52, 42 + dy * 0.6], [49, 43 + dy * 0.6]], 'black')
  blob(s, [[42, 18 + dy], [48, 13 + dy], [56, 15 + dy], [60, 22 + dy], [63, 28 + dy], [61, 33 + dy], [54, 34 + dy], [46, 31 + dy]], 'hair')
  s.disc(49, 15 + dy, 5.4, 3.4, 'black', { shade: 1 })
  s.shape(outline([[45, 16 + dy], [42, 11 + dy], [44, 5 + dy], [46, 6 + dy], [46, 10 + dy], [49, 14 + dy]]), 'cream', { shade: 1 })
  s.shape(outline([[53, 15 + dy], [58, 12 + dy], [58, 6 + dy], [60, 6 + dy], [62, 12 + dy], [58, 18 + dy]]), 'cream', { shade: 1 })
  glaze(s, (x, y) => x > 57 && y > 26 + dy, tone('slate', 0))
  s.rect(54, 21 + dy, 2, 2, charge ? '#e0523c' : '#ffffff').px(55, 22 + dy, INK).px(53, 20 + dy, INK).px(54, 20 + dy, INK)
  return s.px(61, 28 + dy, INK).px(60, 28 + dy, INK).px(59, 32 + dy, INK).px(58, 32 + dy, INK)
}

function raven(flying: boolean): Sheet {
  if (flying) {
    const s = new Sheet(42, 30)
    blob(s, [[20, 16], [16, 8], [8, 1], [10, 8], [6, 7], [10, 13], [8, 14], [15, 19]], 'slate')
    blob(s, [[2, 18], [4, 23], [12, 21], [10, 17]], 'black')
    blob(s, [[9, 18], [16, 14], [26, 13], [32, 15], [31, 20], [22, 23], [13, 22]], 'black', 2)
    blob(s, [[17, 17], [14, 9], [18, 1], [21, 6], [23, 3], [25, 9], [27, 8], [27, 17]], 'black')
    for (const [x, y] of [[18, 6], [20, 9], [22, 12], [24, 11]]) s.px(x, y, tone('navy', 0)).px(x, y + 1, tone('navy'))
    blob(s, [[33, 15], [41, 18], [39, 20], [33, 20]], 'grey')
    s.disc(30, 15, 3.6, 3.4, 'black', { shade: 1 }).rect(31, 14, 2, 2, '#ffffff').px(32, 15, INK)
    return s.limb([[18, 23], [16, 27]], 0.6, 'grey', { shade: 0 }).limb([[22, 23], [20, 27]], 0.6, 'grey', { shade: 0 })
  }
  const s = new Sheet(30, 28)
  s.limb([[13, 21], [13, 26]], 0.6, 'grey', { shade: 0 }).limb([[17, 21], [17, 26]], 0.6, 'grey', { shade: 0 })
  s.rect(12, 26, 4, 1, tone('grey', 2)).rect(16, 26, 4, 1, tone('grey', 2))
  blob(s, [[8, 16], [1, 21], [2, 24], [10, 22]], 'black')
  blob(s, [[6, 19], [9, 12], [16, 8], [22, 10], [22, 17], [18, 21], [11, 22]], 'black', 2)
  blob(s, [[7, 19], [10, 13], [15, 12], [16, 16], [12, 19]], 'slate').px(11, 16, tone('navy', 0)).px(13, 14, tone('navy', 0)).px(12, 17, tone('navy', 0))
  blob(s, [[23, 5], [29, 8], [27, 10], [23, 10]], 'grey')
  s.disc(20, 7, 4.4, 4.2, 'black', { shade: 1 }).rect(21, 5, 2, 2, '#ffffff').px(22, 6, INK)
  return s.px(17, 5, tone('navy', 0)).px(18, 4, tone('navy', 0))
}

function vulture(flying: boolean): Sheet {
  if (flying) {
    const s = new Sheet(58, 38)
    blob(s, [[24, 20], [16, 12], [8, 2], [11, 11], [5, 8], [10, 17], [6, 18], [15, 25]], 'dark')
    blob(s, [[4, 24], [2, 29], [7, 31], [15, 28], [14, 23]], 'black')
    blob(s, [[11, 24], [20, 18], [32, 18], [39, 22], [36, 28], [24, 30], [14, 28]], 'hair', 2)
    blob(s, [[21, 22], [17, 12], [21, 1], [25, 7], [28, 2], [31, 9], [35, 6], [35, 21]], 'brown')
    for (const [x, y] of [[22, 6], [27, 8], [31, 12], [25, 14]]) s.stamp(x, y, ['d.', '.d', '.d'], keys('brown'))
    s.disc(39, 21, 4.4, 4, 'cream', { shade: 1 }).limb([[41, 21], [45, 17], [48, 17]], 1.6, 'pink', { shade: 1 })
    blob(s, [[45, 14], [50, 12], [54, 15], [52, 19], [47, 20]], 'pink')
    blob(s, [[52, 15], [57, 17], [56, 22], [54, 19], [51, 19]], 'amber')
    s.limb([[24, 30], [28, 35]], 0.8, 'amber', { shade: 0 }).limb([[30, 29], [34, 35]], 0.8, 'amber', { shade: 0 })
    return eye(s, 50, 14)
  }
  const s = new Sheet(42, 40)
  for (const x of [17, 23]) s.limb([[x, 30], [x, 37]], 0.8, 'amber', { shade: 0 }).rect(x - 1, 38, 5, 1, tone('amber', 2))
  blob(s, [[10, 25], [4, 34], [7, 37], [14, 31]], 'black')
  blob(s, [[7, 27], [8, 16], [15, 9], [24, 9], [30, 16], [28, 27], [21, 33], [12, 33]], 'hair', 2)
  blob(s, [[7, 28], [9, 15], [16, 11], [21, 18], [18, 28], [12, 34]], 'brown')
  for (const [x, y] of [[12, 16], [15, 20], [11, 23], [14, 26]]) s.stamp(x, y, ['d.', '.d', '.d'], keys('brown'))
  s.disc(27, 14, 5, 4, 'cream', { shade: 1 }).limb([[29, 13], [32, 9], [31, 6]], 1.7, 'pink', { shade: 1 })
  blob(s, [[27, 4], [31, 1], [36, 3], [36, 8], [30, 9]], 'pink')
  blob(s, [[34, 4], [40, 6], [40, 12], [37, 9], [33, 9]], 'amber')
  s.px(31, 3, INK).px(32, 3, INK)
  return eye(s, 32, 4)
}
const anvil = (): Sheet => new Sheet(20, 13).stamp(0, 0, ['.kkkkkkkkkkkkkkkkkk.', 'klllllllllllllllllmk', '.kmmmmmmmmmmmmmmmdk.', '..kkkkmmmmmmmmdkkk..', '......kmmmmmdk......', '......kmmmmmdk......', '.....kmmmmmmmdk.....', '....kmmmmmmmmmdk....', '...klmmmmmmmmmmdk...', '...kdddddddddddddk..', '...kkkkkkkkkkkkkkk..'], keys('slate'))

/** La moufette ; `spray` : elle tourne le dos et lève la queue. */
function skunk(spray: boolean): Sheet {
  const s = new Sheet(46, 36)
  const f = (points: readonly Point[]): Point[] => (spray ? points.map(([x, y]) => [45 - x, y]) : [...points])
  const X = (x: number) => (spray ? 45 - x : x)
  // Queue en panache, rayée de blanc
  blob(s, f(spray ? [[13, 25], [6, 20], [3, 10], [7, 1], [15, 2], [17, 9], [13, 13], [16, 22]] : [[12, 26], [5, 23], [2, 13], [5, 3], [13, 1], [17, 7], [12, 13], [15, 22]]), 'black', 2)
  s.limb(f([[10, 21], [7, 13], [9, 5]]), 1.8, 'white', { shade: 1, ink: false })
  legs(s, [X(18), X(31)], 27, 34, 1.5, 'black', true)
  legs(s, [X(15), X(28)], 27, 34, 1.7, 'black')
  blob(s, f([[11, 28], [12, 20], [19, 16], [29, 17], [34, 22], [32, 29], [22, 31], [14, 31]]), 'black', 2)
  s.limb(f([[14, 20], [20, 18], [29, 18]]), 1.4, 'white', { shade: 1, ink: false })
  s.disc(X(32), 14, 2.2, 2.4, 'black', { shade: 1 }).px(X(32), 14, tone('pink'))
  blob(s, f([[29, 23], [30, 16], [35, 14], [40, 17], [45, 22], [43, 25], [36, 26]]), 'black')
  s.limb(f([[32, 15], [37, 16], [41, 20]]), 0.7, 'white', { shade: 0, ink: false })
  s.px(X(44), 21, tone('pink')).px(X(44), 22, tone('pink', 2))
  s.rect(spray ? X(38) : 37, 18, 2, 2, '#ffffff').px(X(38), 19, INK)
  return s
}
function stink(): Sheet {
  const s = new Sheet(28, 22)
  s.shape((x, y) => [[7, 13, 5], [13, 8, 6], [20, 11, 6], [14, 14, 6]].some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) <= r), 'green', { shade: 1 })
  // Volutes
  for (const [x, y] of [[9, 7], [18, 8], [6, 13], [14, 14]]) s.stamp(x, y, ['.lll', 'l..l', '..l.'], keys('green'))
  return s
}

function hen(flap: boolean): Sheet {
  const s = new Sheet(38, 36)
  for (const x of [16, 21]) s.limb([[x, 27], [x, 33]], 0.8, 'orange', { shade: 0 }).rect(x - 1, 34, 5, 1, tone('orange', 2))
  blob(s, [[9, 20], [2, 15], [1, 7], [6, 9], [7, 4], [11, 9], [14, 15]], 'gold')
  blob(s, [[7, 20], [11, 15], [19, 16], [24, 10], [29, 10], [31, 17], [28, 25], [20, 30], [12, 28]], 'gold', 2)
  if (flap) blob(s, [[12, 21], [8, 11], [10, 3], [14, 8], [17, 5], [19, 11], [22, 20], [17, 24]], 'straw')
  else blob(s, [[10, 19], [16, 18], [22, 21], [19, 26], [12, 25]], 'straw')
  for (const [x, y] of flap ? [[13, 11], [16, 14], [15, 18]] : [[13, 21], [16, 22], [15, 24]]) s.px(x, y, tone('gold', 2)).px(x + 1, y + 1, tone('gold', 2))
  blob(s, [[23, 6], [22, 1], [25, 3], [27, 0], [29, 3], [32, 2], [31, 7]], 'red')
  s.disc(27, 9, 4.6, 4.4, 'gold', { shade: 1 })
  blob(s, [[31, 8], [37, 10], [31, 12]], 'orange')
  blob(s, [[29, 12], [32, 12], [32, 17], [29, 16]], 'red')
  // Éclats
  for (const [x, y] of [[13, 17], [25, 20]]) s.px(x, y, '#ffffff').px(x + 1, y, '#fff6d0').px(x, y + 1, '#fff6d0')
  return eye(s, 28, 7)
}
const egg = (): Sheet => new Sheet(12, 14).disc(5.5, 7, 4.2, 5.4, 'gold', { shade: 2 }).px(4, 4, '#ffffff').px(3, 5, '#ffffff').px(4, 5, '#fff6d0') as Sheet

export const COMPANION_ART: Record<string, () => Canvas> = {
  'companion.armadillo': armadillo, 'companion.armadillo.attack': armadilloBall,
  'companion.raccoon': () => raccoon(false), 'companion.raccoon.attack': () => raccoon(true),
  'companion.opossum': () => opossum(false), 'companion.opossum.attack': () => opossum(true), 'companion.opossum.after': opossumDead,
  'companion.giraffe': () => giraffe(false), 'companion.giraffe.attack': () => giraffe(true),
  'companion.coyote': () => coyote('stand'), 'companion.coyote.attack': () => coyote('leap'), 'companion.coyote.night': () => coyote('howl'),
  'companion.buffalo': () => buffalo(false), 'companion.buffalo.attack': () => buffalo(true),
  'companion.raven': () => raven(false), 'companion.raven.attack': () => raven(true),
  'companion.vulture': () => vulture(false), 'companion.vulture.attack': () => vulture(true), 'companion.vulture.shot': anvil,
  'companion.skunk': () => skunk(false), 'companion.skunk.attack': () => skunk(true), 'companion.skunk.shot': stink,
  'companion.hen': () => hen(false), 'companion.hen.attack': () => hen(true), 'companion.hen.shot': egg,
}
