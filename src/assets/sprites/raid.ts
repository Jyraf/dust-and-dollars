import { Canvas, hash, INK } from './canvas'
import { Sheet, tone, type Material } from './sheet'

/** Les deux ennemis du combat en coop (GDD §9.12), tournés vers la gauche : le fort des bandits et le chariot du gang. */
export const RAID_ART_SIZE = { width: 214, height: 168 } as const
const GROUND = RAID_ART_SIZE.height - 1

/** Ouvertures du fort où surgit un bandit : milieu et bord bas. */
export const FORT_HOLES = [[33, 52], [183, 40], [138, 86], [183, 108], [103, 136]] as const
/** Points faibles : la tête du bandit qui surgit, ou les pièces du chariot (chef, roues, dynamite, mitrailleuse). */
export const RAID_SPOTS = {
  fort: FORT_HOLES.map(([x, y]) => [x, y - 12] as const),
  gang: [[116, 44], [70, 145], [166, 145], [184, 84], [46, 80]],
} as const
/** Bouches à feu. */
export const RAID_MUZZLES = { fort: [[2, 88], [62, 70]], gang: [[12, 78], [22, 116]] } as const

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
function tower(s: Sheet, x: number, sill: number, roof: number) {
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

function fort(): Canvas {
  const s = new Sheet(RAID_ART_SIZE.width, RAID_ART_SIZE.height)
  // Canon du chemin de ronde, derrière la palissade
  cannon(s, RAID_MUZZLES.fort[1], 40, 8)
  logs(s, 52, 164, 80, GROUND, 'felt')
  beam(s, 54, 162, 96, 'brown')
  tower(s, 33, 52, 12)
  tower(s, 183, 40, 0)
  hole(s, 183, 108, 26, 25)
  beam(s, 168, 198, 109, 'brown', 4)
  // Grande porte à deux battants, ferrures, guichet
  s.spans([[102, 70, 137], [GROUND, 70, 137]], 'dark', { shade: 1 })
  for (let i = 0; i < 6; i++) s.spans([[106, 74 + i * 10, 83 + i * 10], [GROUND, 74 + i * 10, 83 + i * 10]], i % 2 ? 'brown' : 'worn', { shade: 1 })
  for (const y of [114, 152]) { s.spans([[y, 73, 134], [y + 5, 73, 134]], 'slate', { shade: 1 }); for (let x = 77; x < 133; x += 8) s.px(x, y + 2, tone('steel', 0)).px(x + 1, y + 3, INK) }
  s.rect(103, 106, 1, GROUND - 106, INK)
  hole(s, 103, 142, 26, 22)
  beam(s, 88, 118, 142, 'slate', 4)
  // Enseigne de travers, crâne et os
  s.shape((x, y) => x > 78 && x < 130 && Math.abs(y - 94 - (x - 104) * 0.05) < 7.5, 'straw', { shade: 2 }).stamp(98, 88, SKULL, BONE)
  for (const [x, d] of [[86, 1], [115, -1]] as const) for (let i = 0; i < 8; i++) s.px(x + i, 94 + (d * (i - 4)) / 2 | 0, INK).px(x + i, 95 + (d * (i - 4)) / 2 | 0, INK)
  // Canon de la tour, par une meurtrière
  hole(s, 27, 100, 22, 22)
  cannon(s, RAID_MUZZLES.fort[0], 28, 2)
  // Avis « défense d'entrer », impacts, pieux et tonneau de poudre
  s.stamp(146, 116, ['kkkkkkkkkkkk', 'kpppppppppdk', 'kpkkkpkkkpdk', 'kpppppppppdk', 'kpkkpkkpkpdk', 'kpppppppppdk', 'kprrrrrrrpdk', 'kpppppppppdk', 'kkkkkkkkkkkk'], { k: INK, p: tone('paper', 1), d: tone('paper', 2), r: tone('red', 1) })
  for (const [x, y] of [[60, 118], [66, 134], [150, 140], [42, 140], [20, 124], [172, 134], [194, 146]] as const) s.stamp(x, y, ['.k.', 'kKk', '.k.'], { k: tone('dark', 1), K: INK })
  s.spans([[146, 146, 160], [152, 144, 162], [160, 144, 162], [GROUND, 146, 160]], 'red', { shade: 3 })
  for (const y of [150, 161]) s.rect(145, y, 17, 2, tone('steel', 1)).rect(145, y, 17, 1, tone('steel', 0))
  s.stamp(150, 154, ['k.k.k', 'kkkkk', '.kkk.', 'k...k'], { k: INK })
  for (const x of [2, 12, 206]) s.limb([[x + 4, GROUND - 1], [x, GROUND - 20]], 2.4, 'wood', { shade: 1 })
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

/** Chariot blindé : tôles rivetées, mitrailleuse à manivelle à l'avant, caisse de dynamite à l'arrière. Le chef et la bande sont posés dessus. */
function wagon(): Canvas {
  const s = new Sheet(RAID_ART_SIZE.width, RAID_ART_SIZE.height)
  // Timon et canon de flanc
  s.limb([[46, 138], [14, 150]], 3, 'brown', { shade: 1 })
  cannon(s, RAID_MUZZLES.gang[1], 34, 2)
  // Caisse blindée
  s.spans([[100, 40, 204], [104, 36, 206], [134, 40, 204], [140, 44, 200]], 'slate', { shade: 6 })
  for (const x of [68, 100, 132, 164]) s.rect(x, 103, 1, 35, INK).rect(x + 1, 103, 1, 35, tone('slate', 0))
  for (let x = 42; x < 202; x += 8) s.px(x, 106, tone('steel', 0)).px(x + 1, 107, INK).px(x, 133, tone('steel', 0)).px(x + 1, 134, INK)
  for (let n = 0; n < 40; n++) s.px(44 + Math.floor(hash(n, 4) * 152), 108 + Math.floor(hash(n, 6) * 24), tone('rust', hash(n) > 0.5 ? 1 : 2))
  s.shape((x, y) => x > 104 && x < 130 && y > 107 && y < 132, 'red', { shade: 2 }).stamp(112, 114, SKULL, BONE)
  for (const x of [78, 142, 174]) s.rect(x, 113, 16, 6, INK).rect(x + 1, 114, 14, 4, '#1c0f10').rect(x, 119, 16, 1, tone('slate', 0))
  // Plancher du toit, garde-corps
  beam(s, 32, 208, 96, 'wood', 6)
  // Mitrailleuse à six canons sur son affût
  s.limb([[58, 96], [52, 82]], 2.4, 'brown', { shade: 1 }).limb([[42, 96], [50, 82]], 2.4, 'brown', { shade: 1 })
  for (const dy of [-5, 0, 5]) s.limb([[14, 78 + dy * 0.7], [46, 79 + dy]], 1.8, 'steel', { shade: 0 })
  for (const x of [17, 32]) s.spans([[71, x, x + 3], [86, x, x + 3]], 'gold', { shade: 1 })
  s.spans([[69, 44, 64], [72, 42, 66], [86, 42, 66], [89, 44, 64]], 'gold', { shade: 3 }).spans([[58, 50, 57], [69, 50, 57]], 'slate', { shade: 1 })
  s.limb([[66, 80], [73, 80], [73, 88]], 1.4, 'steel', { shade: 0 }).disc(73, 90, 2.2, 2.2, 'red', { shade: 0 })
  // Dynamite
  s.spans([[80, 168, 200], [95, 168, 200]], 'straw', { shade: 3 })
  for (let i = 0; i < 5; i++) { s.spans([[69, 170 + i * 6, 174 + i * 6], [80, 170 + i * 6, 174 + i * 6]], 'red', { shade: 1 }); s.px(172 + i * 6, 67, tone('rope', 0)).px(173 + i * 6, 66, tone('rope', 1)).px(173 + i * 6, 65, '#ffd24a') }
  s.stamp(178, 85, ['rrr.r..r.rrr', '.r..rr.r..r.', '.r..r.rr..r.', '.r..r..r..r.', '.r..r..r..r.'], { r: tone('red', 2) }).rect(168, 81, 33, 1, tone('straw', 0))
  wheel(s, 70, 145, 22)
  wheel(s, 166, 145, 22)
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

export const RAID_ART: Record<string, () => Canvas> = { 'raid.fort': fort, 'raid.wagon': wagon, 'raid.flag': flag, 'raid.medal': medal, 'raid.target': target, 'raid.blast': blast, 'raid.ball': ball, 'raid.dizzy': dizzy }
