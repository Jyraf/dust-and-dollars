import { Canvas, hash, INK } from './canvas'
import { Sheet, tone, type Material } from './sheet'

/** Les deux ennemis du siège en coop (GDD §9.12), tournés vers la gauche : le fort des bandits et le chariot du gang, de plus en plus abîmés d'étape en étape. */
export const RAID_ART_SIZE = { width: 214, height: 168 } as const
const GROUND = RAID_ART_SIZE.height - 1

/** Point faible : une cible, ou le bord d'où surgit un bandit (`pop`). */
export interface RaidSpot { x: number; y: number; pop?: boolean }
const pop = (x: number, y: number): RaidSpot => ({ x, y, pop: true })
const spot = (x: number, y: number): RaidSpot => ({ x, y })
/** Une liste par étape : on vise ce qui doit céder. */
export const RAID_SPOTS: Record<'fort' | 'gang', readonly (readonly RaidSpot[])[]> = {
  fort: [
    [pop(84, 84), pop(148, 86), pop(120, 84), pop(103, 136), spot(60, 122)],
    [pop(33, 52), pop(183, 40), pop(183, 108), pop(103, 136), pop(152, 128)],
    [pop(103, 136), spot(84, 118), pop(152, 128), spot(122, 150), pop(33, 122)],
    [spot(103, 90), pop(33, 122), spot(103, 116), pop(183, 116), pop(152, 128)],
  ],
  gang: [
    [spot(56, 150), spot(180, 138), spot(82, 136), spot(154, 152)],
    [spot(58, 120), spot(150, 124), spot(92, 112), spot(190, 116), spot(117, 119)],
    [spot(54, 64), spot(24, 78), spot(62, 86), spot(40, 80)],
    [spot(116, 42), spot(78, 62), spot(116, 68), spot(154, 62), spot(184, 82)],
  ],
}
/** Bouches à feu, par étape ; à la fin, le chef tire lui-même. */
export const RAID_MUZZLES: Record<'fort' | 'gang', readonly (readonly (readonly [number, number])[])[]> = {
  fort: [[[2, 88], [62, 70]], [[2, 88], [36, 152]], [[36, 152], [82, 131]], [[36, 152], [80, 118]]],
  gang: [[[12, 78], [22, 116]], [[12, 78], [22, 116]], [[12, 78], [22, 116]], [[22, 116], [92, 60]]],
}
/** Sans ses roues, le chariot est posé par terre. */
export const WAGON_DROP = 23
/** Ce qui fume, par étape. */
export const RAID_SMOKE: Record<'fort' | 'gang', readonly (readonly (readonly [number, number])[])[]> = {
  fort: [[], [[60, 112], [150, 108]], [[24, 108], [186, 106], [150, 108]], [[24, 108], [186, 106], [74, 104], [134, 104]]],
  gang: [[], [[166, 138]], [[166, 138], [88, 108]], [[166, 138], [88, 108], [42, 78]]],
}

/** Mur de rondins, pointus en haut. `top` : hauteur du sommet, un peu irrégulière. */
function logs(s: Sheet, x0: number, x1: number, top: number, bottom: number, material: Material, pointed = true) {
  const w = 8
  for (let x = x0, i = 0; x < x1; x += w, i++) {
    const y = top + (pointed ? Math.floor(hash(i, x0, 2) * 5) : 0), right = Math.min(x1, x + w - 1)
    s.spans(pointed ? [[y, x + 3, right - 3], [y + 5, x, right], [bottom, x, right]] : [[y, x, right], [bottom, x, right]], material, { shade: 2 })
    // Veines et nœuds du bois
    for (let j = y + 8; j < bottom - 1; j++) if (hash(x, j >> 2, 5) > 0.72) s.px(x + 2 + Math.floor(hash(x, j >> 3) * 3), j, tone(material, 2))
    const knot = y + 14 + Math.floor(hash(i, 9) * 40)
    if (knot < bottom - 4) s.px(x + 3, knot, INK).px(x + 4, knot, tone(material, 2)).px(x + 3, knot + 1, tone(material, 2))
  }
}
/** Rondins éclatés : chacun casse à sa hauteur, le bout noirci. */
function stumps(s: Sheet, x0: number, x1: number, high: number, low: number, material: Material) {
  const w = 8
  for (let x = x0, i = 0; x < x1; x += w, i++) {
    const y = Math.round(high + hash(i, x0, 7) * (low - high)), right = Math.min(x1, x + w - 1), lean = hash(i, 3) > 0.5 ? 0 : 3
    s.spans([[y, x + 1 + lean, x + 2 + lean], [y + 5, x, right - 2], [y + 8, x, right], [GROUND, x, right]], material, { shade: 2 })
    s.px(x + 5 - lean, y + 3, tone(material, 1)).px(x + 5 - lean, y + 2, INK)
    for (let j = 0; j < 9; j++) for (let k = 0; k < 6; k++) if (hash(x + k, j, 8) > 0.35 + j * 0.07) s.px(x + 1 + k, y + 5 + j, j < 4 ? '#2a1a18' : tone(material, 2))
    if (hash(i, 11) > 0.45) s.px(x + 3, y + 7, '#ff8a3a').px(x + 4, y + 8, '#ffd24a')
  }
}
/** Planches et gravats au sol. */
function debris(s: Sheet, x0: number, x1: number, seed: number) {
  for (let x = x0, i = 0; x < x1; x += 11, i++) {
    const tilt = Math.round((hash(i, seed, 1) - 0.5) * 12), len = 9 + hash(i, seed, 2) * 8
    s.limb([[x, GROUND - 3 - Math.max(0, tilt)], [Math.min(x1, x + len), GROUND - 3 - Math.max(0, -tilt)]], 1.8, i % 2 ? 'wood' : 'brown', { shade: 1 })
  }
}
function beam(s: Sheet, x0: number, x1: number, y: number, material: Material = 'wood', thick = 5) {
  s.spans([[y, x0, x1], [y + thick, x0, x1]], material, { shade: 1 })
  for (let x = x0 + 4; x < x1 - 2; x += 12) s.px(x, y + 2, INK).px(x + 1, y + 2, tone('steel', 0))
}
function hole(s: Sheet, x: number, bottom: number, w: number, h: number) {
  s.rect(x - w / 2 - 1, bottom - h - 1, w + 2, h + 2, INK).rect(x - w / 2, bottom - h, w, h, '#1c0f10')
  for (let y = bottom - h; y < bottom; y += 2) for (let i = 0; i < w; i += 4) s.px(x - w / 2 + i + ((y >> 1) % 2), y, '#33201c')
}
function cannon(s: Sheet, [mx, my]: readonly [number, number], length: number, tilt: number) {
  s.limb([[mx + 6, my], [mx + length, my + tilt]], 6, 'slate', { shade: 0 })
  for (const d of [0.35, 0.7]) s.limb([[mx + length * d + 1, my + tilt * d - 6], [mx + length * d - 1, my + tilt * d + 6]], 1.3, 'gold', { shade: 0 })
  s.disc(mx + 2, my, 3.6, 7.6, 'gold', { shade: 1 }).disc(mx + 1, my, 2.2, 5, 'dark', { shade: 0 })
}
const SKULL = ['..kkkkkkk..', '.kwwwwwwwk.', 'kwwwwwwwwsk', 'kwkkwwkkwsk', 'kwkkwwkkwsk', 'kwwwkkwwwsk', '.kwwwwwwsk.', '..kwkwkwk..', '..kwkwkwk..', '...kkkkk...']
const BONE = { k: INK, w: '#fff6e0', s: '#cbb894' }

/** Tour de guet : rondins, plateforme ouverte, toit de planches. */
function tower(s: Sheet, x: number, sill: number, roof: number, broken = false) {
  if (broken) {
    stumps(s, x - 21, x + 21, 112, 130, 'wood')
    // Le toit est tombé devant, d'un bloc
    s.shape((px, py) => { const d = py - (GROUND - 18) - (px - x) * 0.22; return Math.abs(px - x) < 25 && d > 0 && d < 12 }, 'rust', { shade: 3 })
    for (let i = -22; i < 23; i++) for (const r of [4, 8]) s.px(x + i, Math.round(GROUND - 18 + i * 0.22 + r), tone('rust', 2))
    return
  }
  logs(s, x - 21, x + 21, sill + 8, GROUND, 'wood', false)
  // Fond sombre de la guérite, poteaux, parapet
  hole(s, x, sill + 2, 38, sill - roof - 14)
  for (const dx of [-23, 19]) s.spans([[roof + 12, x + dx, x + dx + 4], [sill + 6, x + dx, x + dx + 4]], 'brown', { shade: 1 })
  for (let i = 0; i < 5; i++) s.spans([[sill, x - 25 + i * 10, x - 16 + i * 10], [sill + 12, x - 25 + i * 10, x - 16 + i * 10]], i % 2 ? 'wood' : 'felt', { shade: 1 })
  beam(s, x - 27, x + 27, sill + 12, 'brown', 4)
  s.spans([[roof, x - 6, x + 6], [roof + 14, x - 29, x + 29]], 'rust', { shade: 7 })
  for (let r = 3; r < 14; r += 4) for (let i = -28; i < 29; i++) if (Math.abs(i) < 5 + (r * 23) / 14) s.px(x + i, roof + r, tone('rust', 2))
  for (const d of [0, 1]) s.limb([[x - 17 + d * 34, sill + 22], [x + 17 - d * 34, sill + 48]], 1.6, 'brown', { shade: 0 })
}

/** `hurt` : étapes passées. 1 palissade, 2 tours, 3 porte. */
function fort(hurt: number): Canvas {
  const s = new Sheet(RAID_ART_SIZE.width, RAID_ART_SIZE.height)
  if (hurt < 1) {
    // Canon du chemin de ronde, derrière la palissade
    cannon(s, [62, 70], 40, 8)
    logs(s, 52, 164, 80, GROUND, 'felt')
    beam(s, 54, 162, 96, 'brown')
  } else {
    // Il ne reste que des chicots de part et d'autre du portail
    stumps(s, 54, 70, 118, 138, 'felt')
    stumps(s, 138, 164, 124, 142, 'felt')
  }
  tower(s, 33, 52, 12, hurt > 1)
  tower(s, 183, 40, 0, hurt > 1)
  if (hurt < 2) {
    hole(s, 183, 108, 26, 25)
    beam(s, 168, 198, 109, 'brown', 4)
  }
  if (hurt < 3) {
    // Grande porte à deux battants, ferrures, guichet
    if (hurt) for (const x of [66, 136]) s.spans([[92, x, x + 6], [GROUND, x, x + 6]], 'brown', { shade: 2 })
    s.spans([[102, 70, 137], [GROUND, 70, 137]], 'dark', { shade: 1 })
    for (let i = 0; i < 6; i++) s.spans([[106, 74 + i * 10, 83 + i * 10], [GROUND, 74 + i * 10, 83 + i * 10]], i % 2 ? 'brown' : 'worn', { shade: 1 })
    for (const y of [114, 152]) { s.spans([[y, 73, 134], [y + 5, 73, 134]], 'slate', { shade: 1 }); for (let x = 77; x < 133; x += 8) s.px(x, y + 2, tone('steel', 0)).px(x + 1, y + 3, INK) }
    s.rect(103, 106, 1, GROUND - 106, INK)
    hole(s, 103, 142, 26, 22)
    beam(s, 88, 118, 142, 'slate', 4)
    if (hurt) beam(s, 62, 146, 97, 'brown', 6)
    // Enseigne de travers, crâne et os
    s.shape((x, y) => x > 78 && x < 130 && Math.abs(y - 94 - (x - 104) * 0.05) < 7.5, 'straw', { shade: 2 }).stamp(98, 88, SKULL, BONE)
    for (const [x, d] of [[86, 1], [115, -1]] as const) for (let i = 0; i < 8; i++) s.px(x + i, 94 + (d * (i - 4)) / 2 | 0, INK).px(x + i, 95 + (d * (i - 4)) / 2 | 0, INK)
  } else {
    // Le portail béant, un battant arraché, l'autre qui pend
    s.rect(70, 104, 68, GROUND - 104, '#1c0f10')
    for (let y = 104; y < GROUND; y += 2) for (let x = 70 + ((y >> 1) % 2) * 2; x < 138; x += 4) s.px(x, y, '#33201c')
    for (const x of [64, 137]) s.spans([[94, x, x + 7], [GROUND, x, x + 7]], 'brown', { shade: 2 })
    s.shape((x, y) => y > 97 + (x - 60) * 0.09 && y < 104 + (x - 60) * 0.09 && x > 60 && x < 122, 'brown', { shade: 1 })
    s.shape((x, y) => x > 126 && x < 139 && y > 112 + (139 - x) * 0.7 && y < 158 + (139 - x) * 0.5, 'worn', { shade: 2 })
    debris(s, 66, 84, 5)
    debris(s, 122, 142, 6)
  }
  if (hurt < 2) {
    // Canon de la tour, par une meurtrière
    hole(s, 27, 100, 22, 22)
    cannon(s, [2, 88], 28, 2)
  } else if (hurt === 2) cannon(s, [82, 131], 22, 1)
  if (hurt) {
    debris(s, 140, 206, 2)
    // Canon traîné devant les ruines, sur son affût
    s.limb([[52, 156], [72, 163]], 2.6, 'brown', { shade: 1 })
    cannon(s, [36, 152], 32, 2)
    s.disc(56, 159, 7.6, 7.6, 'wood', { shade: 1 }).disc(56, 159, 2, 2, 'gold', { shade: 0 })
  } else {
    // Avis « défense d'entrer », pieux
    s.stamp(146, 116, ['kkkkkkkkkkkk', 'kpppppppppdk', 'kpkkkpkkkpdk', 'kpppppppppdk', 'kpkkpkkpkpdk', 'kpppppppppdk', 'kprrrrrrrpdk', 'kpppppppppdk', 'kkkkkkkkkkkk'], { k: INK, p: tone('paper', 1), d: tone('paper', 2), r: tone('red', 1) })
    for (const x of [2, 12, 206]) s.limb([[x + 4, GROUND - 1], [x, GROUND - 20]], 2.4, 'wood', { shade: 1 })
    // Tonneau de poudre
    s.spans([[146, 146, 160], [152, 144, 162], [160, 144, 162], [GROUND, 146, 160]], 'red', { shade: 3 })
    for (const y of [150, 161]) s.rect(145, y, 17, 2, tone('steel', 1)).rect(145, y, 17, 1, tone('steel', 0))
    s.stamp(150, 154, ['k.k.k', 'kkkkk', '.kkk.', 'k...k'], { k: INK })
  }
  // Impacts
  for (const [x, y] of [[60, 118], [66, 134], [150, 140], [42, 140], [20, 124], [172, 134], [194, 146]].slice(hurt * 3)) s.stamp(x, y, ['.k.', 'kKk', '.k.'], { k: tone('dark', 1), K: INK })
  return s
}

const flag = (): Canvas => {
  const s = new Sheet(38, 34)
  s.limb([[3, 2], [3, 32]], 1.2, 'wood', { shade: 0 })
  s.shape((x, y) => x > 4 && x < 36 - Math.abs(y - 11) * 0.3 && y > 2 + Math.sin(x / 5) * 1.6 && y < 20 + Math.sin(x / 5) * 1.6, 'black', { shade: 2 })
  return s.stamp(13, 6, SKULL, BONE)
}

function wheel(s: Sheet, x: number, y: number, r: number) {
  s.disc(x, y, r, r, 'slate', { shade: 2 }).disc(x, y, r - 3.4, r - 3.4, 'red', { shade: 2 }).disc(x, y, r - 7, r - 7, 'dark', { shade: 0, ink: false })
  for (let a = 0; a < 8; a++) s.limb([[x, y], [x + Math.cos((a * Math.PI) / 4) * (r - 5), y + Math.sin((a * Math.PI) / 4) * (r - 5)]], 1.2, 'red', { shade: 0 })
  s.disc(x, y, 5, 5, 'gold', { shade: 1 }).disc(x, y, 1.6, 1.6, 'dark', { shade: 0, ink: false })
}

/** Chariot blindé : tôles rivetées, mitrailleuse à manivelle à l'avant, caisse de dynamite à l'arrière. Le chef et la bande sont posés dessus. `hurt` : 1 roues, 2 blindage, 3 mitrailleuse. */
function wagon(hurt: number): Canvas {
  const s = new Sheet(RAID_ART_SIZE.width, RAID_ART_SIZE.height)
  // Timon et canon de flanc
  s.limb([[46, 138], [14, hurt ? 142 : 150]], 3, 'brown', { shade: 1 })
  cannon(s, [22, 116], 34, 2)
  // Caisse blindée
  s.spans([[100, 40, 204], [104, 36, 206], [134, 40, 204], [140, 44, 200]], 'slate', { shade: 6 })
  for (const x of [68, 100, 132, 164]) s.rect(x, 103, 1, 35, INK).rect(x + 1, 103, 1, 35, tone('slate', 0))
  for (let x = 42; x < 202; x += 8) s.px(x, 106, tone('steel', 0)).px(x + 1, 107, INK).px(x, 133, tone('steel', 0)).px(x + 1, 134, INK)
  for (let n = 0; n < 40; n++) s.px(44 + Math.floor(hash(n, 4) * 152), 108 + Math.floor(hash(n, 6) * 24), tone('rust', hash(n) > 0.5 ? 1 : 2))
  if (hurt < 2) s.shape((x, y) => x > 104 && x < 130 && y > 107 && y < 132, 'red', { shade: 2 }).stamp(112, 114, SKULL, BONE)
  for (const x of [78, 142, 174]) s.rect(x, 113, 16, 6, INK).rect(x + 1, 114, 14, 4, '#1c0f10').rect(x, 119, 16, 1, tone('slate', 0))
  if (hurt > 1) {
    // Tôles arrachées : l'ossature de bois et le noir derrière, bords tordus
    for (const [cx, cy, rx, ry] of [[60, 119, 13, 12], [112, 120, 21, 14], [180, 120, 17, 13]]) {
      const torn = (k: number) => (x: number, y: number) => Math.hypot((x - cx) / (rx * k), (y - cy) / (ry * k)) < 0.82 + (hash(x >> 2, y >> 2, cx) - 0.5) * 0.5
      s.shape(torn(1.16), 'steel', { shade: 1 }).shape(torn(1), 'dark', { shade: 0 })
      for (const dx of [-0.45, 0.4]) s.rect(Math.round(cx + dx * rx) - 1, cy - ry + 5, 4, ry * 2 - 9, tone('wood', 1)).rect(Math.round(cx + dx * rx) + 2, cy - ry + 5, 1, ry * 2 - 9, tone('wood', 2))
    }
    // Deux paires d'yeux inquiets
    for (const [x, y] of [[108, 117], [176, 118]]) s.stamp(x, y, ['ww.ww', 'wk.wk'], { w: '#fff6e0', k: INK })
    s.shape((x, y) => x > 126 && x < 146 && Math.abs(y - 128 - (x - 126) * 0.55) < 5, 'slate', { shade: 2 })
  }
  // Plancher du toit, garde-corps
  beam(s, 32, 208, 96, 'wood', 6)
  if (hurt < 3) {
    // Mitrailleuse à six canons sur son affût
    s.limb([[58, 96], [52, 82]], 2.4, 'brown', { shade: 1 }).limb([[42, 96], [50, 82]], 2.4, 'brown', { shade: 1 })
    for (const dy of [-5, 0, 5]) s.limb([[14, 78 + dy * 0.7], [46, 79 + dy]], 1.8, 'steel', { shade: 0 })
    for (const x of [17, 32]) s.spans([[71, x, x + 3], [86, x, x + 3]], 'gold', { shade: 1 })
    s.spans([[69, 44, 64], [72, 42, 66], [86, 42, 66], [89, 44, 64]], 'gold', { shade: 3 }).spans([[58, 50, 57], [69, 50, 57]], 'slate', { shade: 1 })
    s.limb([[66, 80], [73, 80], [73, 88]], 1.4, 'steel', { shade: 0 }).disc(73, 90, 2.2, 2.2, 'red', { shade: 0 })
  } else {
    // Canons en fleur, culasse éventrée
    s.limb([[58, 96], [54, 88]], 2.4, 'brown', { shade: 1 }).limb([[40, 96], [48, 88]], 2.4, 'brown', { shade: 1 })
    for (const [x, y, bend] of [[22, 70, -6], [18, 90, 8], [26, 80, 12]]) s.limb([[46, 86], [34, 84], [x, y + bend / 3]], 1.8, 'steel', { shade: 0 })
    s.shape((x, y) => x > 41 && x < 66 && y > 78 + (hash(x >> 1, 9) * 8) && y < 94, 'gold', { shade: 3 })
    for (let n = 0; n < 14; n++) s.px(45 + Math.floor(hash(n, 1) * 18), 84 + Math.floor(hash(n, 2) * 7), hash(n, 3) > 0.6 ? '#ff8a3a' : '#2a1a18')
  }
  // Dynamite
  s.spans([[80, 168, 200], [95, 168, 200]], 'straw', { shade: 3 })
  for (let i = 0; i < 5; i++) { s.spans([[69, 170 + i * 6, 174 + i * 6], [80, 170 + i * 6, 174 + i * 6]], 'red', { shade: 1 }); s.px(172 + i * 6, 67, tone('rope', 0)).px(173 + i * 6, 66, tone('rope', 1)).px(173 + i * 6, 65, '#ffd24a') }
  s.stamp(178, 85, ['rrr.r..r.rrr', '.r..rr.r..r.', '.r..r.rr..r.', '.r..r..r..r.', '.r..r..r..r.'], { r: tone('red', 2) }).rect(168, 81, 33, 1, tone('straw', 0))
  if (!hurt) {
    wheel(s, 70, 145, 22)
    wheel(s, 166, 145, 22)
  } else {
    // Une roue couchée, l'autre en morceaux : le sol est ici, le chariot est tombé dessus (WAGON_DROP)
    s.disc(76, 140, 24, 5, 'slate', { shade: 2 }).disc(76, 139, 19, 3, 'red', { shade: 1 }).disc(76, 138, 4, 2, 'gold', { shade: 1 })
    s.shape((x, y) => { const d = Math.hypot(x - 170, y - 144); return d > 17 && d < 22 && y < 143 && (x < 160 || x > 172) }, 'slate', { shade: 2 })
    for (const [x, y] of [[152, 130], [164, 138], [184, 132]]) s.limb([[170, 142], [x, y]], 1.3, 'red', { shade: 0 })
    s.disc(170, 141, 4.5, 4, 'gold', { shade: 1 })
  }
  return s
}

/** Une médaille : pour le compteur, la fiche de victoire et la Garde-robe. */
const medal = (): Canvas => {
  const s = new Sheet(18, 24)
  s.stamp(3, 0, ['kkkkkkkkkkkk', 'krrwwbbwwrrk', 'krrwwbbwwrrk', 'krrwwbbwwrrk', '.krrwbbwrrk.', '.krrwbbwrrk.', '..krrbbrrk..', '...krbbrk...', '....kkkk....'], { k: INK, r: tone('red', 1), w: '#fff6e0', b: tone('blue', 1) })
  s.disc(8.5, 15.5, 7.4, 7.4, 'gold', { shade: 2 }).disc(8.5, 15.5, 5, 5, 'amber', { shade: 0, ink: false })
  return s.stamp(5, 12, ['...l...', '...l...', 'lllllll', '.lllll.', '..lll..', '.ll.ll.', '.l...l.'], { l: '#fff3b0' })
}

/** Cible posée sur le point faible. */
const target = (): Canvas => {
  const s = new Sheet(23, 23)
  for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) {
    const d = Math.hypot(x - 11, y - 11), cross = (x === 11 || y === 11) && d > 4 && d < 11.4
    if (cross || (d > 6.6 && d < 8.6)) s.px(x, y, '#ffe14a')
    else if ((d >= 8.6 && d < 9.6) || (d > 5.6 && d <= 6.6) || ((Math.abs(x - 11) === 1 || Math.abs(y - 11) === 1) && d > 8.6 && d < 11.4)) s.px(x, y, INK)
  }
  return s.px(11, 11, '#ff4a30')
}
/** Gueule de canon qui crache, vers la gauche. */
const blast = (): Canvas => {
  const s = new Sheet(40, 28)
  const flame = (k: number) => (x: number, y: number) => {
    const t = (39 - x) / (39 * k), r = 12.5 * k * Math.sin(Math.min(1, t) ** 0.6 * Math.PI) + (hash(x >> 1, y >> 1, 4) - 0.5) * 4
    return t < 1 && Math.abs(y - 14) < r
  }
  s.shape(flame(1), 'red', { shade: 0 }).shape(flame(0.8), 'orange', { shade: 0, ink: false }).shape(flame(0.5), 'gold', { shade: 0, ink: false })
  for (let y = 10; y < 19; y++) for (let x = 28; x < 38; x++) if (Math.hypot((x - 33) / 5, (y - 14) / 4) < 1) s.px(x, y, '#fffbe0')
  return s
}
const ball = (): Canvas => new Sheet(13, 13).disc(6, 6, 5.6, 5.6, 'dark', { shade: 3 }).px(4, 3, '#cdbfc8').px(3, 4, '#cdbfc8').px(4, 4, '#cdbfc8')
/** Étoile qui tourne au-dessus d'un tireur sonné. */
const dizzy = (): Canvas => new Sheet(11, 11).stamp(0, 0, ['....kkk....', '....klk....', '...klllk...', 'kkkklllkkkk', 'klllllllllk', '.kklllllkk.', '..klllllk..', '..kllklmk..', '.kllkkkmmk.', '.kkk...kkk.'], { k: INK, l: '#ffe14a', m: '#e0a020' })

export const RAID_ART: Record<string, () => Canvas> = { ...Object.fromEntries([0, 1, 2, 3].flatMap((hurt) => [[`raid.fort.${hurt}`, () => fort(hurt)], [`raid.gang.${hurt}`, () => wagon(hurt)]])), 'raid.flag': flag, 'raid.medal': medal, 'raid.target': target, 'raid.blast': blast, 'raid.ball': ball, 'raid.dizzy': dizzy }
