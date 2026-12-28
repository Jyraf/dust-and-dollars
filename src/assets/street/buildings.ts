/**
 * Bâtiments de la rue, chacun dans son repère (façade vers nous, centrée en x = 0).
 * Paliers visuels (GDD §14.3) : 2 drapeau, 3 étage, lanternes ou annexe, 4 toit sépia, 5 toit et moulures dorés,
 * 6 guirlandes de lampions, 7 agrandissement (tours, dôme, moulin…), 8 façade de luxe et statue dorée de Billy.
 */
import { Builder, startIds, type Group, type V } from './engine'

type Place = readonly [x: number, z: number, yaw: number]
/** Les deux rangées de la grand-rue : façades alignées, à peine ouvertes vers le joueur. Du plus proche au plus lointain, avec le vide laissé avant chacun. */
const ROW = { x: 9.3, z: 13, angle: 1.38, gap: 0.35 } as const
const LEFT = [['generalStore', 3.1, 0], ['bank', 2.9, 0], ['undertaker', 2.8, 1.6]] as const
const RIGHT = [['sheriff', 3.1, 0], ['stagecoach', 2.9, 0], ['ranch', 2.9, 1.9]] as const
function row(buildings: readonly (readonly [id: string, half: number, before: number])[], side: -1 | 1): Record<string, Place> {
  let along = 0
  return Object.fromEntries(buildings.map(([id, half, before]) => {
    const d = along + before + half
    along = d + half + ROW.gap
    return [id, [side * (ROW.x - Math.cos(ROW.angle) * d), ROW.z + Math.sin(ROW.angle) * d, -side * ROW.angle]]
  }))
}
/** Emplacement : pied de façade, orientation. Deux rangées face à face, le saloon ferme la rue. */
export const PLACES: Record<string, Place> = { ...row(LEFT, -1), ...row(RIGHT, 1), saloon: [0, 38, 0], prospector: [-3.75, 25, ROW.angle], telegraph: [5.6, 26.3, -ROW.angle], dynamite: [-9.7, 47, 0] }
/** Enseignes suspendues au-dessus du trottoir, face au joueur : de biais, celles des façades ne se lisent pas. */
const HANGING: Record<string, readonly [text: string, x: number, y: number, width: number, height: number, back: string, ink: string]> = {
  bank: ['BANQUE', -2.95, 3.6, 2.1, 0.85, '#efe5cc', '#5a3a22'], undertaker: ['RIP', -1.6, 3.5, 1.3, 0.95, '#2e2834', '#f1dfae'],
  stagecoach: ['RELAIS', 1.9, 3.45, 2, 0.85, '#7a2a1c', '#ffd98a'], ranch: ['RANCH', 1.6, 3.5, 2.25, 1, '#f4e8d0', '#a02c22'],
  telegraph: ['MORSE', 0.9, 2.15, 1.9, 0.8, '#26506a', '#ffe9a8'],
}
/** Où commence l'enseigne : contre le mur, ou plus loin quand une colonne ou un toit voisin la cacherait. */
const HANGING_FROM: Record<string, number> = { bank: -1.35, ranch: -0.85, telegraph: -0.55 }
/** Demi-largeur et hauteur, pour l'échafaudage. */
export const SIZES: Record<string, readonly [half: number, height: number]> = {
  generalStore: [3, 6.8], bank: [2.8, 7], undertaker: [2.6, 7.4], sheriff: [3, 6.4], stagecoach: [2.7, 6.8], ranch: [2.6, 7.1], saloon: [6.2, 9], prospector: [2.6, 3.2], telegraph: [1.3, 4.4], dynamite: [3.4, 14],
}
/** Poteaux du télégraphe le long du trottoir de droite : place dans le repère de la cabane, du plus proche au plus lointain. */
const POLES = [16, 8.3, 1.75, -8.4] as const
/** Un poteau : ses traverses et ses isolateurs de verre. */
function pole(b: Builder, x: number, z: number, h: number, arms: number, trim: string) {
  b.box(x - 0.1, x + 0.1, 0, h, z - 0.1, z + 0.1, 'wood', '#a06a40')
  for (let i = 0; i < arms; i++) {
    const y = h - 0.45 - i * 0.7
    b.box(x - 0.08, x + 0.08, y, y + 0.16, z - 0.85, z + 0.85, 'wood', trim)
    for (const d of [-0.72, -0.3, 0.3, 0.72]) b.box(x - 0.07, x + 0.07, y + 0.16, y + 0.4, z + d - 0.07, z + d + 0.07, 'plain', '#8fe0d0')
  }
}
/** Fils qui pendent d'un poteau au suivant, et leurs lampions au grand luxe. */
function wires(b: Builder, z: number, h: number, tier: number) {
  POLES.slice(1).forEach((to, i) => {
    const from = POLES[i]!, n = 9
    for (const d of [-0.72, 0.72]) for (let k = 0; k < n; k++) {
      const at = (v: number) => h - 0.1 - Math.sin(v * Math.PI) * 0.55, u = (k + 0.5) / n, x = from + (to - from) * u, half = Math.abs(to - from) / n / 2
      b.box(x - half, x + half, at(u) - 0.035, at(u) + 0.035, z + d - 0.03, z + d + 0.03, 'plain', '#2a1c18')
      if (tier >= 6 && d < 0 && k % 2 === 0) b.box(x - 0.13, x + 0.13, at(u) - 0.32, at(u) - 0.06, z + d - 0.13, z + d + 0.13, 'lamp', ['#ffd860', '#ff8a5a', '#a8e07a', '#7ac8f0'][(k / 2 + i) % 4]!)
    }
  })
}

interface Look { tier: number; roof: (color: string) => string; trim: (color: string) => string; /** Couleur des murs : `lux` au tout dernier palier. */ wall: (color: string, lux: string) => string }
const look = (tier: number): Look => ({ tier, roof: (c) => (tier >= 5 ? '#eab53a' : tier >= 4 ? '#c9a97e' : c), trim: (c) => (tier >= 5 ? '#ffd968' : c), wall: (c, lux) => (tier >= 8 ? lux : c) })

const WOOD = '#c08a54', PALE = '#e6cf9c'

const DRAW: Record<string, (b: Builder, look: Look) => void> = {
  saloon(b, { tier, roof, trim, wall }) {
    const up = tier >= 3 ? 0 : -2.45
    b.box(-5.6, 5.6, 0, 7.6 + up, 0, 6, 'boardsH', wall('#b0713f', '#9c2634')).box(-5.7, -5.4, 0, 7.6 + up, -0.08, 0, 'wood', PALE).box(5.4, 5.7, 0, 7.6 + up, -0.08, 0, 'wood', PALE)
    b.gable(-5.5, 5.5, 7.5 + up, 10.6 + up, 0, 6, 'z', 'boardsV', wall('#c4824a', '#b03040')).roof(-6.5, 6.5, 7.1 + up, 10.9 + up, -0.9, 6, roof('#7a4030'), trim(PALE))
    b.disc(0, 9.4 + up, -0.2, 0.62, 0.15, 'z', 'wheel', '#f0c060').disc(0, 9.4 + up, -0.05, 0.62, 0.04, 'z', 'plain', '#4a2418')
    for (const y of up ? [2.75] : [2.75, 5.2]) {
      b.box(-6.1, 6.1, y, y + 0.2, -1.5, 0, 'boardsV', '#a06a40').box(-6.15, 6.15, y - 0.16, y, -1.5, -1.3, 'wood', trim(PALE))
      b.box(-6.1, 6.1, y + 0.2, y + 1.05, -1.46, -1.38, 'rail', trim('#e0b27a'))
    }
    if (tier >= 2) b.flag(-5, 8 + up).flag(4.4, 8 + up)
    b.walk(-6.2, 6.2, 1.5, [-6, -3.1, -1.6, 1.6, 3.1, 6], 2.7, '#c98f58')
    for (const x of [-6, -3.1, 3.1, 6]) b.box(x - 0.08, x + 0.08, 2.9, 7.2 + up, -1.48, -1.34, 'wood', '#c98f58')
    for (const x of [-4.4, 4.4]) b.window(x, 0.75, 1.7, 1.4, 'shop').window(x, 3.35, 1, 1.4, 'curtain')
    if (!up) for (const x of [-4.4, -2.2, 2.2, 4.4]) b.window(x, 5.75, 0.95, 1.2, 'curtain')
    for (const x of [-2.2, 2.2]) b.window(x, 3.35, 0.9, 1.4, 'curtain')
    b.door(0, 1.1, 2, '#8a4a2a', PALE, 3)
    // Portes battantes sur la salle éclairée
    b.box(-1.35, 1.35, 0.2, 2.5, -0.1, 0, 'wood', PALE).box(-1.15, 1.15, 0.2, 2.35, -0.12, 0, 'shop', '#ffcf6a', '#a5352c')
    for (const s of [-1, 1]) b.box(s > 0 ? 0.04 : -1.12, s > 0 ? 1.12 : -0.04, 0.55, 1.7, -0.3, -0.2, 'boardsH', '#c23a2a').box(s > 0 ? 0.04 : -1.12, s > 0 ? 1.12 : -0.04, 1.6, 1.76, -0.32, -0.18, 'plain', '#f0b860')
    for (const x of [-1.6, 1.6]) b.lantern(x, 1.9, -1.2)
    if (tier >= 3) for (const x of [-3.1, 3.1]) b.lantern(x, 4.3, -1.2)
    if (tier >= 2) b.barrel(-5.4, -1).barrel(5.3, -1)
    b.box(-1.2, 1.2, 0, 0.1, -1.9, -1.5, 'boardsV', '#c89a66')
  },
  generalStore(b, { tier, roof, trim, wall }) {
    const up = tier >= 3 ? 0 : -1.9
    b.box(-2.9, 2.9, 0, 5.4 + up, 0, 5, 'boardsH', wall('#7f9c50', '#2f7a58')).box(-3, 3, 5.2 + up, 7 + up, -0.12, 0.2, 'boardsH', wall('#66853e', '#256648'))
    for (const x of [-2.9, 2.9]) b.box(x - 0.14, x + 0.14, 0, 7 + up, -0.2, 0.1, 'wood', trim(PALE))
    b.cornice(-3, 3, 7 + up, roof('#6d4026'), '#3a2218', -0.05)
    b.box(-2.3, 2.3, 5.55 + up, 6.75 + up, -0.3, -0.1, 'sign', '#f6e6c4', '#a8301f', 'MAGASIN')
    if (!up) { b.cornice(-3, 3, 5.2, roof('#6d4026'), '#3a2218'); for (const x of [-1.75, 0, 1.75]) b.window(x, 3.55, 0.85, 1.2, 'curtain', { cloth: '#e8dcc0', shutters: '#b8402c' }) }
    if (tier >= 2) b.flag(-0.6, 7.1 + up)
    b.window(-1.75, 0.75, 1.75, 1.6, 'shop').window(1.75, 0.75, 1.75, 1.6, 'shop').door(0, 1.05, 2.1, '#9a5630')
    b.slope(-3.1, 3.1, 2.75, 3.25, 1.6, 0.08, 'stripes', '#f6ecd6', '#c8342a').box(-3.1, 3.1, 2.38, 2.76, -1.66, -1.56, 'stripes', '#f6ecd6', '#c8342a').box(-3.1, 3.1, 2.3, 2.4, -1.64, -1.58, 'plain', '#e8c070')
    b.walk(-3.1, 3.1, 1.5, [-2.95, -0.85, 0.85, 2.95], 2.7, '#c98f58').lantern(-0.75, 1.75, -0.35).lantern(0.75, 1.75, -0.35)
    b.crate(1.7, -0.75, 0.6)
    if (tier >= 2) b.barrel(2.5, -0.8).barrel(-2.3, -0.9)
    if (tier >= 3) b.crate(1.75, -0.7, 0.42, 0.8)
  },
  bank(b, { tier, roof, trim, wall }) {
    const S = wall('#d9cfb8', '#f8f2e4'), L = '#f4ecd8', C = wall(L, '#f0bc40')
    b.box(-2.4, 2.4, 0, 5.6, 0, 5, 'stone', S).box(-2.7, 2.7, 4.5, 5.5, -1.25, 0.1, 'stone', L).box(-2.85, 2.85, 5.45, 5.65, -1.4, 0.2, 'plain', L).box(-2.85, 2.85, 4.4, 4.55, -1.35, 0.1, 'plain', L)
    b.gable(-2.85, 2.85, 5.65, 7.3, -1.2, 5, 'z', 'stone', S).roof(-3, 3, 5.6, 7.55, -1.4, 5, roof('#8f94a6'), trim(L))
    b.disc(0, 6.25, -1.32, 0.5, 0.12, 'z', 'plain', '#b87f1e').disc(0, 6.25, -1.38, 0.38, 0.06, 'z', 'plain', '#ffd24a').box(-0.05, 0.05, 6, 6.5, -1.42, -1.38, 'plain', '#8a5a10')
    b.box(-0.55, 2.5, 4.6, 5.42, -1.32, -1.25, 'sign', '#efe5cc', '#5a3a22', 'BANQUE')
    b.box(-2.8, 2.8, 0, 0.22, -1.9, 0, 'stone', '#cfc4a8').box(-2.7, 2.7, 0.2, 0.42, -1.5, 0, 'stone', '#e4dac0')
    for (const x of [-2.3, -1, 1, 2.3]) b.cone(x, -1, 0.6, 4.2, 0.25, 0.21, 'column', C).box(x - 0.32, x + 0.32, 0.42, 0.62, -1.32, -0.68, 'plain', L).box(x - 0.32, x + 0.32, 4.18, 4.42, -1.32, -0.68, 'plain', L)
    for (const x of [-1.65, 1.65]) b.window(x, 1.4, 0.7, 2, 'glass', { frame: L })
    b.box(-0.85, 0.85, 0.42, 3.4, -0.1, 0, 'stone', '#7b8090').disc(0, 1.9, -0.25, 0.72, 0.15, 'z', 'plain', '#aab0bc').disc(0, 1.9, -0.32, 0.5, 0.07, 'z', 'wheel', '#f0c050').disc(0, 1.9, -0.27, 0.5, 0.02, 'z', 'plain', '#5f6672')
    if (tier >= 2) b.flag(-0.45, 7.4)
    if (tier >= 3) {
      b.lantern(-1, 2.6, -1.4).lantern(1, 2.6, -1.4)
      for (const x of [-1.7, 1.7]) b.cone(x, -1.55, 0.22, 0.75, 0.22, 0.32, 'plain', '#b8643a').cone(x, -1.55, 0.75, 1.5, 0.42, 0.1, 'straw', '#7fa84a')
    }
  },
  undertaker(b, { tier, roof, trim, wall }) {
    const L = '#b9aecb'
    b.box(-2.3, 2.3, 0, 5, 0, 5, 'boardsH', wall('#7d7094', '#4c3580')).gable(-2.3, 2.3, 5, 7.6, 0, 5, 'z', 'boardsV', wall('#6d6184', '#5a4094')).roof(-2.8, 2.8, 4.7, 8, -0.5, 5, roof('#4a4460'), trim(L))
    for (const x of [-2.3, 2.3]) b.box(x - 0.12, x + 0.12, 0, 5, -0.1, 0.1, 'wood', L)
    b.disc(0, 5.9, -0.16, 0.62, 0.16, 'z', 'plain', L).disc(0, 5.9, -0.2, 0.46, 0.05, 'z', 'curtain', '#e2b0ff', '#7a48a8').box(-0.04, 0.04, 5.45, 6.35, -0.24, -0.2, 'plain', '#2e2834').box(-0.45, 0.45, 5.86, 5.94, -0.24, -0.2, 'plain', '#2e2834')
    b.box(-1.1, 1.1, 3.9, 4.75, -0.16, 0, 'sign', '#2e2834', '#f1dfae', 'RIP')
    for (const x of [-1.5, 1.5]) b.window(x, 1, 0.8, 1.35, 'curtain', { frame: L, cloth: '#5a3676' })
    b.door(0, 1, 2.1, '#3f3348', L).slope(-2.6, 2.6, 2.75, 3.3, 1.2, 0.14, 'shingles', roof('#4a4460')).box(-2.6, 2.6, 2.6, 2.76, -1.24, -1.14, 'wood', L)
    b.walk(-2.6, 2.6, 1.15, [-2.45, -0.8, 0.8, 2.45], 2.62, '#8f84a4')
    if (tier >= 2) b.flag(-0.4, 7.8)
    if (tier >= 3) {
      b.lantern(0.8, 1.6, -0.9).lantern(-0.8, 1.6, -0.9)
      for (const x of [-3.4, -4.3]) b.box(x - 0.3, x + 0.3, 0, 0.9, -0.6, -0.4, 'stone', '#9a9ba6').disc(x, 0.9, -0.6, 0.3, 0.2, 'z', 'plain', '#a8a9b4')
    }
    // Cercueil exposé
    b.box(1.75, 2.35, 0.2, 2, -0.55, -0.3, 'wood', '#a5683a').box(2.01, 2.09, 0.9, 1.7, -0.6, -0.54, 'plain', '#f0c050').box(1.88, 2.22, 1.3, 1.38, -0.6, -0.54, 'plain', '#f0c050')
  },
  sheriff(b, { tier, roof, wall }) {
    b.box(-2.9, 2.9, 0, 5, 0, 5, 'brick', wall('#b8643e', '#3c5c94')).box(-3, 3, 4.7, 6.6, -0.12, 0.2, 'boardsH', wall('#a06a40', '#2e4a7c'))
    for (const x of [-2.9, 2.9]) b.box(x - 0.14, x + 0.14, 0, 6.6, -0.2, 0.1, 'wood', '#d8a868')
    b.cornice(-3, 3, 6.6, roof('#7a4a2c'), '#3a2218', -0.05).cornice(-3, 3, 4.7, roof('#7a4a2c'), '#3a2218')
    if (tier >= 2) b.flag(-0.4, 6.7)
    b.box(-2.7, 1.1, 5.08, 6.24, -0.3, -0.1, 'sign', '#4a2c1e', '#ffd45a', 'SHERIF')
    // Étoile : deux triangles, en losanges croisés
    b.disc(1.95, 5.65, -0.32, 0.46, 0.2, 'z', 'plain', '#b87f1e').disc(1.95, 5.65, -0.36, 0.34, 0.05, 'z', 'plain', '#ffd860').disc(1.95, 5.65, -0.4, 0.13, 0.05, 'z', 'plain', '#b87f1e')
    for (const x of [-1.75, 1.75]) b.window(x, 0.95, 1.45, 1.25, 'cell', { frame: '#a8a8b2' })
    b.door(0, 1.05, 2.1, '#7a4426', '#d8a868')
    b.slope(-3.1, 3.1, 2.75, 3.5, 1.6, 0.14, 'shingles', roof('#8a4a34')).box(-3.1, 3.1, 2.6, 2.78, -1.66, -1.54, 'wood', '#d8a868')
    b.walk(-3.1, 3.1, 1.5, [-2.95, -0.85, 0.85, 2.95], 2.62, '#c98f58')
    if (tier >= 3) b.lantern(-0.85, 1.6, -1.25).lantern(0.85, 1.6, -1.25).box(1.6, 2.2, 5, 8.2, 1.6, 2.2, 'brick', '#a05a3c').box(1.5, 2.3, 8.1, 8.3, 1.5, 2.3, 'plain', '#5a3a32')
    b.box(-0.98, -0.62, 1.2, 1.7, -0.06, 0, 'poster', '#f0e0b8').box(0.66, 1, 1.25, 1.7, -0.06, 0, 'poster', '#f0e0b8')
    b.box(-2.6, -1.2, 0.58, 0.68, -0.75, -0.3, 'wood', WOOD).box(-2.6, -1.2, 0.8, 1.1, -0.32, -0.26, 'wood', WOOD)
    for (const x of [-2.5, -1.3]) b.box(x - 0.05, x + 0.05, 0.2, 0.6, -0.7, -0.35, 'wood', '#7d4c2e')
    if (tier >= 2) b.barrel(2.45, -0.8).barrel(-2.75, -1)
  },
  stagecoach(b, { tier, roof, trim, wall }) {
    b.box(-2.4, 2.4, 0, 4.6, 0, 5, 'boardsH', wall('#cf9a5c', '#2e8088')).gable(-2.4, 2.4, 4.6, 6.9, 0, 5, 'z', 'boardsV', wall('#bd8850', '#3a949a')).roof(-3, 3, 4.2, 7.3, -0.6, 5, roof('#a8523a'), trim(PALE))
    if (tier >= 2) b.flag(-0.4, 7.1)
    if (tier >= 3) b.box(1.2, 1.9, 5, 8, 1.6, 2.2, 'brick', '#9a5a44').box(1.1, 2, 7.9, 8.1, 1.5, 2.3, 'plain', '#5a3a32')
    for (const x of [-2.4, 2.4]) b.box(x - 0.12, x + 0.12, 0, 4.6, -0.1, 0.1, 'wood', PALE)
    b.box(-2.3, 0.6, 3.42, 4.32, -0.18, 0, 'sign', '#7a2a1c', '#ffd98a', 'RELAIS').window(0, 5, 0.8, 0.9, 'curtain', { cloth: '#3f6a8a' })
    for (const x of [-1.55, 1.55]) b.window(x, 1, 0.85, 1.35, 'curtain', { cloth: '#3f6a8a', shutters: '#4f7a8a' })
    b.door(0, 1, 2.1, '#8a4a2a').slope(-2.6, 2.6, 2.75, 3.25, 1.2, 0.14, 'shingles', roof('#a8523a')).box(-2.6, 2.6, 2.6, 2.76, -1.24, -1.14, 'wood', PALE)
    b.walk(-2.6, 2.6, 1.15, [-2.45, -0.8, 0.8, 2.45], 2.62, '#c98f58')
    if (tier >= 3) b.lantern(-0.8, 1.6, -0.9).lantern(0.8, 1.6, -0.9)
    b.box(1.5, 2.3, 0.2, 0.75, -0.8, -0.3, 'straw', '#e0b048').box(1.6, 2.2, 0.75, 1.2, -0.8, -0.3, 'straw', '#e0b048').crate(-2, -0.7, 0.6)
  },
  ranch(b, { tier, roof, trim, wall }) {
    const W = '#f4e8d0'
    b.box(-2.4, 2.4, 0, 4.4, 0, 5, 'boardsV', wall('#b83c2c', '#f6ecd8')).gable(-2.4, 2.4, 4.4, 7.2, 0, 5, 'z', 'boardsV', wall('#b83c2c', '#f6ecd8')).roof(-2.95, 2.95, 4, 7.6, -0.5, 5, roof('#6b3230'), trim(W))
    if (tier >= 2) b.flag(-0.4, 7.4)
    if (tier >= 3) b.cone(3.9, 1.5, 0, 6.2, 1.1, 1.1, 'column', '#b8b2a8', 12).cone(3.9, 1.5, 6.2, 7.6, 1.25, 0.1, 'shingles', roof('#6b3230'), 12)
    for (const x of [-2.4, 2.4]) b.box(x - 0.13, x + 0.13, 0, 4.4, -0.1, 0.1, 'wood', W)
    b.box(-0.85, 0.85, 4.7, 6.1, -0.1, 0, 'wood', W).box(-0.68, 0.68, 4.85, 5.95, -0.13, 0, 'plain', '#3a1c14').box(-0.68, 0.68, 4.85, 5.35, -0.2, 0, 'straw', '#e8b848').box(-0.08, 0.08, 6.1, 6.3, -0.9, 0, 'wood', '#5a3626')
    b.box(-1.55, 1.55, 3.5, 4.4, -0.14, 0, 'sign', '#f4e8d0', '#a02c22', 'RANCH')
    b.box(-1.4, 1.4, 0, 3.2, -0.1, 0, 'wood', W)
    for (const s of [-1, 1]) {
      b.box(s > 0 ? 0.05 : -1.25, s > 0 ? 1.25 : -0.05, 0.1, 3.05, -0.14, 0, 'boardsV', '#96281e')
      for (let i = 0; i < 8; i++) { const x = 0.12 + i * 0.14; for (const y of [0.15 + i * 0.35, 2.65 - i * 0.35]) b.box(s > 0 ? x : -x - 0.16, s > 0 ? x + 0.16 : -x, y, y + 0.36, -0.18, -0.1, 'plain', W) }
    }
    for (const x of [-1.9, 1.9]) b.window(x, 1.4, 0.5, 0.9, 'curtain', { cloth: '#ffe08a', frame: W })
    b.box(-2.5, -1.6, 0, 0.7, -1.1, -0.4, 'straw', '#e0b048').box(1.6, 2.5, 0, 0.7, -1.1, -0.4, 'straw', '#e0b048')
  },
  telegraph(b, { tier, roof, trim, wall }) {
    // Une cabane de planches bleues, son guichet éclairé et le poteau d'où part la ligne
    b.box(-1.1, 1.1, 0, 2.9, 0, 1.9, 'boardsV', wall('#4f86a0', '#f4ead0')).gable(-1.1, 1.1, 2.9, 3.8, 0, 1.9, 'z', 'boardsV', wall('#457890', '#e6d8b4')).roof(-1.4, 1.4, 2.65, 4.05, -0.4, 1.9, roof('#7a3a34'), trim(PALE))
    for (const x of [-1.1, 1.1]) b.box(x - 0.08, x + 0.08, 0, 2.9, -0.08, 0.08, 'wood', trim(PALE))
    b.box(-1.3, 1.3, 0, 0.2, -0.9, 0, 'boardsV', '#b98a58').window(-0.35, 1.15, 0.95, 1, 'shop').box(-0.95, 0.25, 0.92, 1.06, -0.4, 0, 'wood', trim('#e0b27a')).box(0.35, 0.95, 0.2, 2.1, -0.1, 0, 'door', '#8a4a2a', '#ffd87a')
    // L'éclair, emblème du métier
    b.box(-0.02, 0.24, 3.25, 3.62, -0.1, 0, 'plain', '#ffd24a').box(-0.24, 0.02, 2.98, 3.33, -0.1, 0, 'plain', '#ffd24a')
    pole(b, POLES[2], 0.4, tier >= 7 ? 7.6 : 6.4, tier >= 3 ? 2 : 1, trim('#c98f58'))
    if (tier >= 2) b.flag(0.4, 3.9)
    if (tier >= 3) b.lantern(0.65, 2.3, -0.3).crate(-1.6, -0.2, 0.5, 0)
    if (tier >= 4) b.cone(-1.7, 0.9, 0, 0.55, 0.42, 0.42, 'barrel', '#a5683a').cone(-1.7, 0.9, 0.55, 0.62, 0.3, 0.3, 'plain', '#2a1c18')
  },
  dynamite(b, { tier, roof, trim, wall }) {
    // Derrière le saloon, au cas où : un hangar de brique, son enseigne et ses cheminées qui dépassent des toits
    const brick = wall('#a8503a', '#5a2a50')
    b.box(-3.2, 3.2, 0, 8.4, 0, 5, 'boardsH', brick).box(-3.4, 3.4, 8.3, 8.7, -0.15, 5, 'wood', trim(PALE))
    for (const x of [-2.1, 0, 2.1]) b.gable(x - 1.05, x + 1.05, 8.7, 10, 0, 5, 'z', 'boardsV', brick).roof(x - 1.15, x + 1.15, 8.6, 10.2, -0.3, 5, roof('#5a4a52'), trim(PALE))
    for (const x of [-1, 2.6]) b.box(x - 0.1, x + 0.1, 8.7, 13, 0.1, 0.3, 'wood', '#7a4a2c')
    b.box(-1.4, 3, 12.6, 14.2, -0.1, 0.1, 'sign', '#ffd24a', '#7d1c1e', 'BOUM')
    for (const x of tier >= 3 ? [-3, 3] : [-3]) {
      b.cone(x, 1.6, 8.6, 16.4, 0.62, 0.46, 'column', wall('#c8684a', '#f0bc40'), 10).cone(x, 1.6, 16.4, 16.9, 0.66, 0.66, 'plain', trim('#5a2a22'), 10)
    }
    if (tier >= 2) b.flag(0, 10.2)
    // Un bâton géant sur le toit, mèche en l'air
    if (tier >= 4) b.cone(0, 1.4, 10.1, 17.4, 0.7, 0.7, 'plain', '#d8402c', 12).cone(0, 1.4, 15.2, 16, 0.74, 0.74, 'plain', '#f7e8c4', 12).cone(0, 1.4, 17.4, 18.2, 0.1, 0.1, 'plain', '#f7e8c4').cone(0, 1.4, 18.2, 18.8, 0.22, 0.05, 'lamp', '#ffd34a')
  },
  prospector(b, { tier, roof, trim, wall }) {
    // Chariot bâché garé le long du trottoir, l'arrière ouvert vers le joueur
    const cloth = wall(roof('#f2e8d0'), '#d8483a'), wood = '#a8683a'
    for (const x of [-1.25, 1.35]) for (const z of [-0.12, 1.75]) b.disc(x, 0.72, z, 0.72, 0.12, 'z', 'wheel', trim('#d8a468')).disc(x, 0.72, z - 0.03, 0.17, 0.18, 'z', 'plain', '#5a3420')
    b.box(-2, 2, 0.85, 1.02, 0, 1.75, 'boardsH', '#7a4a2c').box(-2.05, 2.05, 1, 1.6, 0.02, 1.73, 'boardsH', wood).box(-2.1, 2.1, 1.55, 1.68, -0.04, 1.79, 'wood', trim('#e0b27a'))
    b.tunnel(-2, 2, 1.6, 0.87, 0.92, 1.5, cloth)
    for (const x of [-2.02, -0.7, 0.62, 1.94]) b.tunnel(x, x + 0.1, 1.6, 0.87, 0.96, 1.55, trim('#c9b48a'))
    b.tunnel(-2.06, -1.98, 1.6, 0.87, 0.7, 1.24, '#ffc46a', 'lamp')
    b.box(2.05, 3.5, 0.75, 0.87, 0.8, 0.95, 'wood', wood)
    // Table de lavage et sa batée pleine de pépites
    b.box(-3.7, -2.6, 0.72, 0.86, 0.1, 0.8, 'boardsH', '#b98050').cone(-3.15, 0.45, 0.86, 1.02, 0.24, 0.38, 'plain', '#9aa2ae').cone(-3.15, 0.45, 1.02, 1.16, 0.28, 0.1, 'lamp', '#f0c030')
    for (const x of [-3.6, -2.7]) b.box(x - 0.06, x + 0.06, 0, 0.72, 0.18, 0.72, 'wood', '#8d5a34')
    if (tier >= 2) b.barrel(-3.1, 1.35, 0).crate(2.6, 0.2, 0.55, 0)
    if (tier >= 3) b.lantern(-2.25, 1.75, -0.1).box(-0.35, 0.45, 0, 0.35, -0.6, -0.15, 'crate', '#c08a52').cone(0.05, -0.38, 0.35, 0.62, 0.36, 0.08, 'plain', '#ffd24a')
  },
}

/** Ce qui s'ajoute après 200 exemplaires : lampions (6), agrandissement (7), statue et dorures (8). */
const EXTRAS: Record<string, (b: Builder, look: Look) => void> = {
  saloon(b, { tier, roof, wall }) {
    b.garland(-6.1, 6.1, 5, -1.56, 0.3, 0.24).garland(-6.1, 6.1, 7.3, -0.95, 0.25, 0.24)
    if (tier >= 7) for (const x of [-5.4, 5.4]) b.turret(x, 1, 7.2, 2, 2.6, wall('#c4824a', '#b03040'), roof('#7a4030'))
    if (tier >= 8) { b.statue(-4.6, -2.4, 1).statue(4.6, -2.4, 1).orb(0, 0, 10.9, 0.45); for (const x of [-2.2, 2.2]) b.box(x - 0.35, x + 0.35, 2.95, 5, -1.54, -1.5, 'stripes', '#ffd968', '#9c2634') }
  },
  generalStore(b, { tier, roof, wall }) {
    b.garland(-3, 3, 5, -0.55, 0.35).garland(-3, 3, 2.35, -1.72, 0.18, 0.15)
    if (tier >= 7) b.turret(-1.9, 1.2, 6.8, 1.3, 0.9, wall('#7f9c50', '#2f7a58'), roof('#6d4026')).box(1.2, 2.1, 7.15, 8, 0.4, 1.2, 'crate', '#c08a52')
    if (tier >= 8) b.statue(2.6, -2.2, 0.85)
  },
  bank(b, { tier }) {
    b.garland(-2.7, 2.7, 4.4, -1.5, 0.28)
    if (tier >= 7) {
      b.cone(1.3, 1.5, 5.7, 7.9, 1.6, 1.6, 'column', '#f4ecd8', 12).cone(1.3, 1.5, 7.9, 8.1, 1.8, 1.8, 'plain', '#ffd968', 12)
      b.cone(1.3, 1.5, 8.1, 8.8, 1.6, 1.4, 'plain', '#eab53a', 12).cone(1.3, 1.5, 8.8, 9.4, 1.4, 0.9, 'plain', '#f4c64e', 12).cone(1.3, 1.5, 9.4, 9.7, 0.9, 0.2, 'plain', '#ffe28a', 12).orb(1.3, 1.5, 9.7, 0.22)
    }
    if (tier >= 8) { b.statue(-2.4, -2.6, 0.9).statue(2.4, -2.6, 0.9); for (const [x, y] of [[-0.35, 0.42], [0.05, 0.42], [-0.15, 0.58]] as const) b.box(x + 1.2, x + 1.55, y, y + 0.15, -1.4, -1.15, 'plain', '#ffd24a') }
  },
  undertaker(b, { tier, roof, wall }) {
    b.garland(-2.5, 2.5, 4.6, -0.6, 0.35, 0.22)
    if (tier >= 7) b.turret(0, 2, 7, 1.7, 2.6, wall('#7d7094', '#4c3580'), roof('#4a4460')).turret(-2, 1.4, 4.9, 1, 1.5, wall('#7d7094', '#4c3580'), roof('#4a4460')).turret(2, 1.4, 4.9, 1, 1.5, wall('#7d7094', '#4c3580'), roof('#4a4460'))
    if (tier >= 8) b.statue(-1.6, -1.9, 0.95)
  },
  sheriff(b, { tier, roof, wall }) {
    b.garland(-3, 3, 4.55, -0.55, 0.3).garland(-3, 3, 2.55, -1.74, 0.18, 0.15)
    // Mirador : quatre poteaux, une plate-forme à balustrade et un toit
    if (tier >= 7) {
      b.box(-2.3, -0.7, 6.8, 7, 0.5, 2.1, 'boardsV', wall('#a06a40', '#2e4a7c')).box(-2.35, -0.65, 7, 7.5, 0.45, 0.52, 'rail', '#ffd968')
      for (const x of [-2.2, -0.8]) for (const z of [0.6, 2]) b.box(x - 0.07, x + 0.07, 6.8, 8.2, z - 0.07, z + 0.07, 'wood', '#d8a868')
      b.cone(-1.5, 1.3, 8.2, 8.9, 1.25, 0.06, 'shingles', roof('#7a4a2c'), 8).lantern(-1.5, 7.55, 0.8)
    }
    if (tier >= 8) b.statue(-2.6, -2.2, 0.85)
  },
  stagecoach(b, { tier, roof, wall }) {
    b.garland(-2.5, 2.5, 4.35, -0.7, 0.3)
    if (tier >= 7) b.turret(-1.7, 1.6, 5.2, 1.3, 2.3, wall('#bd8850', '#3a949a'), roof('#a8523a')).disc(0, 8.2, -0.5, 1.05, 0.16, 'z', 'wheel', '#ffd24a')
    if (tier >= 8) b.statue(2.5, -2, 0.9)
  },
  ranch(b, { tier, roof }) {
    b.garland(-2.7, 2.7, 4.15, -0.62, 0.3, 0.2)
    // Éolienne de pompage : un pylône et ses pales
    if (tier >= 7) {
      for (const s of [-1, 1]) b.box(s * 0.4 - 0.07, s * 0.4 + 0.07, 6.6, 8.8, 1.9, 2.04, 'wood', '#e8dcc0')
      for (const y of [7.6, 8.4]) b.box(-0.45, 0.45, y, y + 0.12, 1.88, 1.96, 'wood', '#e8dcc0')
      b.disc(0, 8.95, 1.6, 1.1, 0.12, 'z', 'wheel', '#ffd968').disc(0, 8.95, 1.5, 0.3, 0.12, 'z', 'plain', '#c8342a')
      b.cone(5.6, 2.5, 0, 4.6, 0.9, 0.9, 'column', '#b8b2a8', 12).cone(5.6, 2.5, 4.6, 5.8, 1.05, 0.1, 'shingles', roof('#6b3230'), 12)
    }
    if (tier >= 8) b.statue(1.9, -2, 0.95)
  },
  telegraph(b, { tier, roof, wall }) {
    b.garland(-1.2, 1.2, 2.65, -0.5, 0.2, 0.16)
    if (tier >= 7) b.turret(0.45, 1.2, 3.5, 0.9, 1.5, wall('#457890', '#e6d8b4'), roof('#7a3a34'))
    if (tier >= 8) b.statue(2.1, -0.7, 0.8).orb(POLES[2], 0.4, 7.6, 0.2)
  },
  dynamite(b, { tier, roof, wall }) {
    b.garland(-3.2, 3.2, 8.2, -0.4, 0.4, 0.3)
    if (tier >= 7) b.turret(3.2, 1, 8.4, 1.6, 2.2, wall('#a8503a', '#5a2a50'), roof('#5a4a52'))
    if (tier >= 8) b.orb(-3, 1.6, 17.3, 0.5).orb(3, 1.6, 17.3, 0.5)
  },
  prospector(b, { tier }) {
    b.garland(-2, 2, 2.1, -0.12, 0.3, 0.17)
    if (tier >= 7) b.cone(-3.1, -1, 0, 0.45, 0.7, 0.35, 'plain', '#f0b93a').cone(-3.1, -1, 0.45, 0.75, 0.35, 0.05, 'plain', '#ffe28a').orb(-2, 0.87, 3.1, 0.16).orb(2, 0.87, 3.1, 0.16)
    if (tier >= 8) b.statue(2.7, -0.4, 0.8)
  },
}

/** Hampes des drapeaux d'un bâtiment, dans son repère. */
export function flagsOf(id: string, tier: number): readonly V[] {
  const b = new Builder()
  if (tier > 0) DRAW[id]?.(b, look(tier))
  return b.flags
}
/** Haut des cheminées, à partir du palier 3. */
export const CHIMNEYS: Record<string, V> = { stagecoach: [1.9, 8.4, 1.9], ranch: [1.55, 8.2, 1.9], dynamite: [-3, 16.9, 1.6] }

/** Un bâtiment seul, tourné de `yaw` : pour les vignettes. */
export const miniature = (id: string, tier: number, yaw: number): Group => building(id, tier, [0, 0, yaw])!

export function building(id: string, tier: number, place = PLACES[id]): Group | null {
  const draw = DRAW[id]
  if (!draw || !place) return null
  // Numéros fixes : les planches gardent leurs nuances d'un dessin à l'autre.
  startIds(1000 * (1 + Object.keys(DRAW).indexOf(id)))
  const b = new Builder(place !== PLACES[id])
  draw(b, look(tier))
  if (tier >= 6) EXTRAS[id]?.(b, look(tier))
  if (id === 'telegraph' && place === PLACES[id]) {
    const h = tier >= 7 ? 7.6 : 6.4
    for (const x of POLES) if (x !== POLES[2]) pole(b, x, 0.4, h, tier >= 3 ? 2 : 1, tier >= 5 ? '#ffd968' : '#c98f58')
    wires(b, 0.4, h, tier)
  }
  const sign = place === PLACES[id] ? HANGING[id] : undefined
  if (sign) {
    const [text, x, y, width, height, back, ink] = sign, z = HANGING_FROM[id] ?? -0.15
    b.prims = b.prims.filter((p) => p.mat !== 'sign')
    b.box(x - 0.05, x + 0.05, y + height, y + height + 0.1, z - width - 0.1, z + 0.15, 'wood', '#3a2218').box(x - 0.06, x + 0.06, y, y + height, z - width, z, 'sign', back, ink, text)
  }
  return b.place(...place)
}

/** Clôture du premier plan, à droite ; à gauche, c'est la barre d'attache du cheval (HitchedHorse). */
export function fence(): Group {
  startIds(1)
  const b = new Builder(), w = '#b07c4a'
  for (const x of [-1.1, 0, 1.1]) b.box(x - 0.09, x + 0.09, 0, 1.25, -0.09, 0.09, 'wood', w)
  for (const y of [0.5, 0.95]) b.box(-1.4, 1.4, y, y + 0.13, -0.14, -0.07, 'wood', w)
  return b.place(5.5, 7.4, -1.2)
}
