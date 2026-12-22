/** Ce qui est creusé dans la montagne : l'entrée du tunnel et la mine d'or, en relief dans la roche. */
import { hash, INK, mix, rgb, scale, toHex, type Canvas } from '../sprites/canvas'
import { keys, Sheet, tone } from '../sprites/sheet'

/** Teintes de la roche, [au soleil, à l'ombre] : celles de la montagne de la ville. */
export type Rock = readonly [string, string]

/**
 * Bloc rocheux qui dépasse de la montagne : soleil en haut à gauche, facettes, ombre à droite et dessous.
 * `edge` donne la ligne du haut ; en bas, la roche se fond dans la montagne.
 */
function boulder(s: Sheet, rock: Rock, x0: number, x1: number, y1: number, edge: (x: number) => number, seed: number) {
  const [light, dark] = [rgb(rock[0]), rgb(rock[1])]
  for (let x = x0; x <= x1; x++) for (let y = Math.round(edge(x)); y <= y1; y++) {
    if (y < 0 || y >= s.height) continue
    const top = y - Math.round(edge(x)), side = (x - x0) / (x1 - x0)
    // Facettes : des blocs décalés, tous éclairés du même côté
    const row = Math.floor((y + x * 0.25) / 7), col = Math.floor((x + row * 5) / 9), tilt = hash(col, row, seed), u = (x + row * 5) % 9, v = (y + x * 0.25) % 7
    let k = side * 0.75 + (tilt - 0.5) * 0.4 + top / 90
    if (u < 1 || v < 1) k -= 0.22
    if (u > 7.5 || v > 5.8) k += 0.38
    k = Math.round(Math.max(0, Math.min(1.1, k)) * 4) / 4
    let c = scale(mix(light, dark, Math.min(1, k)), k > 1 ? 0.8 : 1)
    if (top === 0) c = scale(light, side < 0.7 ? 1.3 : 0.95)
    else if (top === 1) c = scale(light, side < 0.7 ? 1.14 : 0.85)
    if (x >= x1 - 1) c = scale(dark, 0.62)
    s.px(x, y, toHex(c))
  }
}
const ridge = (points: readonly (readonly [number, number])[], seed: number) => (x: number) => {
  const i = Math.max(1, points.findIndex(([px]) => px >= x)), [[ax, ay], [bx, by]] = [points[i - 1], points[i]]
  return ay + ((by - ay) * (x - ax)) / (bx - ax) + (hash(Math.floor(x / 3), seed) - 0.5) * 2.4
}

/** Entrée du tunnel. Le bord droit de l'ouverture (où le train disparaît) est en x = 38, les rails en y = 54. */
export const TUNNEL = { width: 82, height: 60, mouth: 38, rails: 54 } as const
export function tunnelCanvas(rock: Rock): Canvas {
  // La façade est enchâssée dans un éperon, qui la déborde de tous les côtés
  const cliff = new Sheet(TUNNEL.width, TUNNEL.height), s = new Sheet(66, 50)
  boulder(cliff, rock, 1, 80, 59, ridge([[1, 52], [4, 34], [9, 23], [16, 12], [28, 5], [42, 1], [54, 3], [64, 11], [72, 24], [80, 44]], 3), 5)
  // Ombre portée de la façade sur la roche, à droite
  for (let x = 56; x < 66; x++) for (let y = 24 + (x - 56) * 2; y < 58; y++) { const c = cliff.get(x, y); if (c) cliff.px(x, y, toHex(scale(rgb(c), 0.68))) }
  const stone = keys('worn')
  // Façade tournée vers le train, qui arrive de la gauche ; elle fuit vers l'arrière
  const top = (x: number) => Math.round(18 - (x - 6) * 0.28)
  for (let x = 6; x <= 28; x++) for (let y = top(x); y <= 47; y++) {
    const v = y + (x - 6) * 0.28, row = Math.floor(v / 5), joint = v % 5 < 1 || (x + (row % 2) * 4) % 8 === 0
    s.px(x, y, joint ? stone.d : hash(x >> 2, row, 2) > 0.62 ? stone.l : stone.m)
  }
  // Ouverture : paroi du fond éclairée à gauche, puis le noir
  const [cx, rx] = [16.5, 7.5]
  const arch = (x: number, grow: number) => { const u = (x - cx) / (rx + grow); return Math.abs(u) > 1 ? 99 : Math.round(31 - (x - cx) * 0.25 - (12 + grow) * Math.sqrt(1 - u * u)) }
  for (let x = 6; x <= 28; x++) for (let y = 0; y <= 47; y++) {
    if (y >= arch(x, 0)) {
      const depth = x - 9
      s.px(x, y, depth < 1 ? '#6e5140' : depth < 3 ? (y % 5 === 0 ? '#2e1c18' : '#523a30') : depth < 5 ? (y % 5 === 2 ? '#1c100e' : '#35231e') : '#170c0c')
    } else if (y >= arch(x, 3)) {
      // Claveaux
      const a = Math.atan2(y - 31, x - cx), wedge = Math.floor((a + Math.PI) / 0.42)
      s.px(x, y, y < 31 ? (Math.abs(a + Math.PI - wedge * 0.42) < 0.07 ? INK : wedge % 2 ? '#e2cfae' : '#c4ab88') : y % 5 === 1 ? INK : x < cx ? '#d6c09c' : '#a58a6c')
    }
  }
  for (let x = 7; x <= 27; x++) { const y = arch(x, 3) - 1; if (y > 0 && y < 47 && y > top(x)) s.px(x, y, INK) }
  // Clé de voûte
  s.stamp(14, 12, ['kkkkk', 'kllmk', 'kllmk', 'klmdk', '.kmdk', '.kkk.'], { ...keys('cream') })
  // Flanc face à nous, à l'ombre, renforcé d'un contrefort
  for (let x = 29; x <= 41; x++) for (let y = 13 + Math.round((x - 29) * 0.35); y <= 48; y++) {
    const buttress = x >= 35 && y > 24 + (x - 35) * 0.5, row = Math.floor(y / 5), joint = y % 5 === 0 || (x + (row % 2) * 3) % 7 === 0
    s.px(x, y, buttress ? (x === 35 ? '#a58a6c' : x > 40 ? '#3a2a22' : joint ? '#4a372c' : '#7a614a') : x === 34 ? '#3a2a22' : joint ? '#3f2e26' : hash(x >> 2, row, 4) > 0.6 ? '#6c5542' : '#5c4738')
  }
  for (let y = 13; y <= 48; y++) s.px(28, y, '#efdcba').px(42, y > 20 ? y : 48, INK)
  // Corniche qui dépasse, et son ombre
  for (let x = 4; x <= 43; x++) {
    const y = x <= 29 ? top(x) - 3 : 9 + Math.round((x - 29) * 0.35)
    s.px(x, y - 1, INK).px(x, y, x <= 29 ? '#f6e6c6' : '#b89c7c').px(x, y + 1, x <= 29 ? '#d2b894' : '#8c7058').px(x, y + 2, x <= 29 ? '#a58a6c' : '#5c4738').px(x, y + 3, INK)
  }
  // Lanterne sur le piédroit, éboulis au pied du flanc
  s.stamp(25, 23, ['.kkk.', 'kyyyk', 'kywyk', 'kyyyk', '.kkk.'], { k: INK, y: '#ffc23a', w: '#fffbe0' })
  for (const [x, y, r] of [[44, 47, 4], [50, 48, 3], [38, 49, 2.4]] as const) s.disc(x, y, r, r * 0.8, 'suede', { shade: 2 })
  // Herbes au-dessus de la corniche
  for (const [x, y] of [[8, 11], [22, 5]]) s.stamp(x, y, ['l..l.', '.lml.', '.mmd.'], keys('green'))
  return cliff.paste(14, 10, s) as Sheet
}

/** La mine d'or. Elle grandit avec le palier : wagonnet (25), chevalement (50), filons (100), dorures (200), lampions (300), tas d'or (400), cadre en or (500). */
export const MINE_SIZE = { width: 72, height: 66 } as const
export function mineCanvas(tier: number, rock: Rock): Canvas {
  const s = new Sheet(MINE_SIZE.width, MINE_SIZE.height)
  const gold = tier >= 5, beam = tier >= 8 ? 'gold' : 'wood'
  // Chevalement : la grande roue qui remonte le minerai
  if (tier >= 3) {
    s.limb([[46, 60], [52, 12]], 1.2, 'wood', { shade: 1 }).limb([[66, 60], [58, 12]], 1.2, 'wood', { shade: 1 })
    for (const [y, a, b] of [[24, 51, 60], [36, 49, 62], [48, 48, 64]]) s.limb([[a, y], [b, y]], 0.8, 'wood', { shade: 0 }).limb([[a - 1, y + 11], [b, y + 1]], 0.4, 'leather', { shade: 0 })
    s.rect(55, 14, 1, 44, INK)
    s.disc(55, 11, 8, 8, gold ? 'gold' : 'rust', { shade: 2 })
    for (let y = 3; y < 20; y++) for (let x = 47; x < 64; x++) { const d = Math.hypot(x - 55, y - 11); if (d < 5.6 && d > 1.6 && Math.abs(x - 55) > 0.6 && Math.abs(y - 11) > 0.6 && Math.abs(Math.abs(x - 55) - Math.abs(y - 11)) > 0.6) s.px(x, y, undefined) }
    s.disc(55, 11, 1.4, 1.4, 'steel', { shade: 1 })
  }
  // Éperon rocheux creusé par la galerie
  boulder(s, rock, 1, tier >= 3 ? 52 : 58, 60, ridge([[1, 40], [6, 27], [14, 19], [26, 14], [38, 18], [46, 28], [52, 42], [58, 54]], 8), 11)
  // Renfoncement : la roche s'assombrit vers l'entrée
  s.shape((x, y) => y <= 60 && Math.hypot((x - 24) / 18, (y - 46) / 20) <= 1 && y > 27, 'dark', { shade: 0 })
  s.shape((x, y) => y <= 60 && x >= 13 && x <= 35 && y >= 33, 'black', { shade: 0, ink: false })
  for (let y = 33; y <= 60; y++) for (let x = 13; x <= 35; x++) {
    const d = Math.hypot((x - 24) / 11, (y - 44) / 15)
    s.px(x, y, d < 0.35 ? '#8a4a1c' : d < 0.6 ? '#5c2e16' : d < 0.85 ? '#371b12' : '#1c0e0c')
  }
  // Second cadre, plus loin dans la galerie
  s.stamp(17, 37, ['kkkkkkkkkkkkkkk', 'kmmmmmmmmmmmmdk', 'kkkkkkkkkkkkkkk'], keys('leather'))
  for (let y = 40; y < 58; y++) s.stamp(17, y, ['kmk.........kdk'], keys('leather'))
  s.stamp(22, 39, ['..k..', '.kkk.', 'kyyyk', 'kywyk', 'kyyyk', '.kkk.'], { k: INK, y: '#ffc23a', w: '#fffbe0' })
  // Cadre de l'entrée : gros poteaux, linteau qui dépasse, étais
  for (const x of [9, 34]) {
    s.spans([[31, x, x + 4], [60, x, x + 4]], beam, { shade: 1 })
    for (let y = 35; y < 58; y += 6) s.px(x + 2, y, tone(beam, 2)).px(x + 1, y + 2, tone(beam, 2)).px(x + 2, y + 3, tone(beam, 2))
  }
  s.limb([[14, 39], [19, 34]], 1, 'wood', { shade: 0 }).limb([[33, 39], [28, 34]], 1, 'wood', { shade: 0 })
  s.spans([[28, 5, 42], [32, 5, 42]], beam, { shade: 2 }).stamp(5, 29, ['dld', 'ldl', 'dld'], keys(beam)).stamp(15, 30, ['dddd..ddd....dddd'], keys(beam))
  for (const x of [11, 36]) s.px(x, 30, INK)
  // Enseigne
  s.rect(11, 17, 27, 10, INK).rect(12, 18, 25, 8, gold ? tone('gold', 0) : tone('cream', 0)).rect(12, 25, 25, 1, gold ? tone('gold') : tone('cream', 2))
  s.stamp(14, 19, ['m...m.m.m...m.mmmm', 'mm.mm.m.mm..m.m...', 'm.m.m.m.m.m.m.mmm.', 'm...m.m.m..mm.m...', 'm...m.m.m...m.mmmm'].map((r) => r.replaceAll('m', 'R')), { R: '#7d1c1e' })
  s.px(14, 27, INK).px(35, 27, INK)
  // Corniche de planches et rails qui sortent
  s.spans([[59, 2, 60], [62, 2, 58]], 'wood', { shade: 2 })
  for (let x = 6; x < 58; x += 6) s.rect(x, 60, 1, 3, tone('wood', 2))
  for (const x of [8, 24, 40, 54]) s.rect(x, 64, 3, 2, tone('leather', 2))
  s.rect(3, 58, 56, 1, tone('steel', 0)).rect(3, 59, 56, 1, INK)
  // Wagonnet plein de pépites
  if (tier >= 2) {
    s.stamp(16, 44, ['......yy..y.....', '...yywyyyywy....', '..ywyyggyyyyyg..', '.yygyywyygyywyy.', 'kkkkkkkkkkkkkkkk', 'klllllllllllllmk', '.kmdmmmmdmmmmdk.', '.kmdmmmmdmmmmdk.', '..kdmmmmdmmmdk..', '..kkkkkkkkkkkk..', '..kllk....kllk..', '..kldk....kldk..', '...kk......kk...'], { ...keys(gold ? 'gold' : 'steel'), y: tone('gold', 0), g: tone('gold', 2), w: '#fffbe0' })
  } else s.stamp(38, 47, ['....kk......', '...kllk.....', '..kkllkk....', '.kyywyyyk...', 'kyywyygyyk..', 'kygyyyyygk..'], { ...keys('wood'), y: tone('gold'), w: tone('gold', 0), g: tone('gold', 2) })
  // Filons dans la roche
  const veins = [[5, 44], [4, 52], [43, 40], [45, 50], [8, 27], [40, 25]]
  for (const [x, y] of veins.slice(0, tier >= 4 ? 6 : 2)) s.stamp(x, y, ['.wy.', 'yyg.', '.yyg', '..g.'], { w: '#fffbe0', y: tone('gold', 0), g: tone('gold', 2) })
  // Lampions le long du linteau et du chevalement (les deux jaunes brillent la nuit)
  if (tier >= 6) {
    for (let i = 0; i < 7; i++) s.stamp(5 + i * 6, 33 + (i % 2), ['yy', 'yw'], { y: '#ffc23a', w: '#fffbe0' })
    for (const [x, y] of [[52, 22], [58, 22], [50, 34], [61, 34], [49, 46], [63, 46]]) s.stamp(x, y, ['yy', 'yw'], { y: '#ffc23a', w: '#fffbe0' })
  }
  // Tas d'or devant la galerie
  if (tier >= 7) s.stamp(42, 48, ['..........w.........', '........wyyy........', '.......yyywyg.......', '.....wyyygyyyy......', '....yyygyyywygg.....', '..wyyywyyyyyyygyy...', '.yyygyyyyygyyywyygg.', 'yywyyyygyywyyygyyygg', 'kkkkkkkkkkkkkkkkkkkk'], { k: INK, w: '#fffbe0', y: tone('gold', 0), g: tone('gold', 2) })
  return s
}
