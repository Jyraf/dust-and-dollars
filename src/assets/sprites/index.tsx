import { ALLY_ART, allyCanvas } from './allies'
import { BADGE_ART } from './badges'
import { BANDIT_SPRITE_IDS, banditCanvas, banditFor } from './bandits'
import { COSTUMES, type Costume } from './costumes'
import { BILLY_HEIGHT, BILLY_LAYERS, billyCanvas, iconCanvas, MYTHIC_LOOK, type BillyLayer } from './billy'
import { BOSS_ART, BOSS_CAST, BOSS_GAZES, GRAND_CAST } from './boss'
import { BUILDING_SPRITE_IDS, buildingCanvas } from './buildings'
import { Canvas, clamp, mix, rgb, toHex, type Rgb } from './canvas'
import { CINEMA_ART } from './cinema'
import { COMPANION_ART } from './companions'
import { COMPANION_MYTHIC_ART } from './companionsMythic'
import { DECORATIONS, EVENT_ART } from './events'
import { billyGaze, costumeGaze } from './gazes'
import { HEIST_ART } from './heist'
import { hitchCanvas, HITCH_POSES, horseCanvas, type HitchPose } from './horse'
import { BROTHERS_ART } from './legendBrothers'
import { BLASTER_ART } from './legendBlaster'
import { doubleCanvas, glow, shade } from './legendDouble'
import { MIRAGE_ART } from './legendMirage'
import { LEGEND_ART } from './legends'
import { TRAPPER_ART } from './legendTrapper'
import { RAID_ART } from './raid'
import { RAID_TRAIN_ART } from './raidTrain'
import { PixelSprite } from './PixelSprite'
import type { SkinId } from '../../content/skins'
import { blink, breathe, difference, kick, lift, nod } from './puppet'
import { keys, Sheet, tone } from './sheet'
import { TRINKET_ART } from './trinkets'

/**
 * Registre des sprites (GDD §14.2). Le jeu ne manipule que des identifiants.
 * Chaque sprite est dessiné à sa première utilisation, puis gardé en mémoire.
 */
const registry: Record<string, () => Canvas> = { ...EVENT_ART, ...DECORATIONS, ...COMPANION_ART, ...COMPANION_MYTHIC_ART, ...BADGE_ART, ...TRINKET_ART, ...HEIST_ART, ...LEGEND_ART, ...BROTHERS_ART, ...TRAPPER_ART, ...MIRAGE_ART, ...BLASTER_ART, ...CINEMA_ART, ...RAID_ART, ...RAID_TRAIN_ART }
const drawn = new Map<string, Canvas>()

registry['fx.bill'] = () => new Sheet(12, 6).stamp(0, 0, ['kkkkkkkkkkkk', 'kllllllllldk', 'klmlwwwwlmdk', 'klmlwwwwlmdk', 'kllllllllldk', 'kkkkkkkkkkkk'], { ...keys('green'), k: '#3a5028', l: '#8fb870', w: '#e8f0d0' })
const SPEAKER = ['......kk....', '.....kwk....', '....kwwk....', 'kkkkwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kkkkwwwk....', '....kwwk....', '.....kwk....', '......kk....']
const WHITE = { k: '#2a1614', w: '#f1e0c5', r: '#e0523c' }
registry['ui.sound'] = () => new Canvas(16, 12).stamp(0, 0, SPEAKER, WHITE).stamp(9, 2, ['...w', '.w..w', '..w.w', '..w.w', '..w.w', '..w.w', '.w..w', '...w'], WHITE)
registry['ui.muted'] = () => new Canvas(16, 12).stamp(0, 0, SPEAKER, WHITE).stamp(9, 3, ['r....r', '.r..r.', '..rr..', '..rr..', '.r..r.', 'r....r'], WHITE)
registry['ui.decree'] = () => new Sheet(15, 15).stamp(0, 0, ['.kkkkkkkkkkkk..', 'kwwwwwwwwwwwwk.', 'kwsssssssssswk.', '.kkwwwwwwwwkkk.', '..kwllllllwk...', '..kwwwwwwwwk...', '..kwlllllwwk...', '..kwwwwwwwwk...', '..kwllllwrrrk..', '..kwwwwwrrorrk.', '..kwlllwrorrrk.', '..kwwwwwrrrrrk.', '..kkkkkkkrrrk..', '........rk.rk..', '........k...k..'], { k: '#3b2416', w: '#f1e0c5', s: '#cbb088', l: '#8a6a4a', r: '#b3362a', o: '#e0705c' })
registry['ui.compass'] = () => new Sheet(15, 16).stamp(0, 0, ['......kkk......', '......kgk......', '....kkkkkkk....', '..kkggggggdkk..', '.kggwwwwwwwgdk.', '.kgwwwwwwwrwdk.', 'kggwwwwwwrrwgdk', 'kgwwwwwrrrwwwdk', 'kgwwwwwrkwwwwdk', 'kgwwwbbbwwwwwdk', 'kggwbbbwwwwwgdk', '.kgwbwwwwwwwdk.', '.kdgwwwwwwwgdk.', '..kkddggggdkk..', '....kkkkkkk....'], { k: '#3b2416', g: '#e8b84a', d: '#a8742a', w: '#f6ead0', r: '#c23a2c', b: '#4a5a78' })
registry['fx.hammer'] = () => new Sheet(13, 13).stamp(0, 0, ['.....kkkkkk..', '....klllmmdk.', '....klmmmddk.', '.....kkkkkk..', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kkk....'], keys('steel', { w: '#c98f58' }))
for (const [look, draw] of Object.entries({ ...BOSS_ART, ...BOSS_CAST, ...GRAND_CAST, ...BOSS_GAZES })) registry[`boss.${look}`] = draw
registry['event.nugget'] = () => new Sheet(20, 16).spans([[2, 6, 13], [5, 3, 16], [10, 1, 18], [14, 4, 15]], 'gold', { shade: 4 }).stamp(5, 4, ['.ww...', 'ww..d.', '....dd', '.d....', '..d...'], { w: '#fff6d0', d: tone('gold', 2) })
registry['event.gangBoss'] = BOSS_ART.outlaw

for (const id of BANDIT_SPRITE_IDS) registry[`bandit.${id}`] = () => banditCanvas(id)
for (const id of BUILDING_SPRITE_IDS) for (let tier = 1; tier <= 5; tier++) registry[`building.${id}.${tier}`] = () => buildingCanvas(id, tier)

// Ton double, pour qui n'a pas de partie sous la main ; en jeu, FoeSprite le dessine dans la tenue du joueur.
const SAMPLE: Record<BillyLayer, number> = { pants: 2, boots: 2, vest: 2, belt: 1, scarf: 2, hat: 2, revolver: 1 }
for (const part of ['', '.spin', '.tip', '.draw', '.bare', '.hatOnly', '.eyes', '.squint', '.boot', '.spur', '.hand', '.handTense']) registry[`legend.pacific${part}`] = () => getDouble(SAMPLE, '', part)

// Icônes de la boutique. Celle du niveau 0 montre la pièce du niveau 1, en silhouette côté interface ; sauf l'arme, que Billy a dès le départ.
for (let level = 0; level <= MYTHIC_LOOK; level++) {
  for (const layer of BILLY_LAYERS) registry[`icon.${layer}.${level}`] = () => iconCanvas(layer, layer === 'revolver' ? level : Math.max(1, level))
  registry[`icon.horse.${level}`] = () => horseCanvas(level)
  if (level === 0) registry['hitch.0.stand'] = () => hitchCanvas(0, 'stand')
  else {
    registry[`billy.horse.${level}`] = () => horseCanvas(level)
    for (const pose of Object.keys(HITCH_POSES) as HitchPose[]) registry[`hitch.${level}.${pose}`] = () => hitchCanvas(level, pose)
  }
}

// Alliés : portrait normal, et ligoté sur les avis d'enlèvement.
for (const id of Object.keys(ALLY_ART)) {
  registry[`ally.${id}`] = () => allyCanvas(id, false)
  registry[`ally.${id}.tied`] = () => allyCanvas(id, true)
  registry[`ally.${id}.mythic`] = () => allyCanvas(id, false, true)
  registry[`ally.${id}.messy`] = () => allyCanvas(id, true, false, true)
}

export const SPRITE_IDS = Object.keys(registry)

/** Carré rose : identifiant inconnu. */
const missing = new Canvas(1, 1).px(0, 0, '#ff00ff')

export function getSprite(id: string): Canvas {
  const known = drawn.get(id)
  if (known) return known
  const canvas = registry[id]?.() ?? missing
  drawn.set(id, canvas)
  return canvas
}

export const isMissing = (id: string): boolean => getSprite(id) === missing

export function Sprite({ id, className, title }: { id: string; className?: string; title?: string }) {
  return <PixelSprite canvas={getSprite(id)} className={className} title={title} />
}

/** Dusty Billy avec son équipement du moment. */
export const BILLY_POSES = ['dip', 'blink', 'look', 'kick', 'settle'] as const
/** Il fait tourner son arme : seulement avec un revolver. */
export const BILLY_SPINS = ['spin1', 'spin2', 'spin3'] as const
export type BillyPose = '' | (typeof BILLY_POSES)[number] | (typeof BILLY_SPINS)[number]

/** Billy en or recolore la tenue du moment au lieu de la cacher. */
const costumeOf = (skin: SkinId | '') => (skin && skin !== 'gold' ? skin : undefined)
const recolor = (canvas: Canvas, skin: SkinId | ''): Canvas => (skin === 'gold' ? gild(canvas) : canvas)

/** Une pose de Billy (GDD §14.4), quelle que soit sa tenue. */
export function getBillyPose(levels: Record<BillyLayer, number>, skin: SkinId | '', pose: BillyPose): Canvas {
  const rest = getBilly(levels, skin)
  if (!pose) return rest
  const costume = costumeOf(skin)
  const id = `pose:${pose}:${skin}:${costume ? levels.revolver : BILLY_LAYERS.map((layer) => levels[layer]).join('-')}`
  let canvas = drawn.get(id)
  if (canvas) return canvas
  const rise = rest.height - BILLY_HEIGHT, waist = 42 + rise, tall = costume ? (COSTUMES[costume] as Costume).tall ?? 0 : 0
  if (pose === 'dip') canvas = breathe(rest, waist)
  else if (pose === 'blink') canvas = blink(rest, tone('white', 0), rise + 8 - tall, rise + 14 - tall, 21, 28)
  else if (pose === 'look') canvas = nod(rest, 18 + rise, -1)
  else if (pose === 'kick') canvas = kick(rest, waist, 3, 33)
  else if (pose === 'settle') canvas = kick(rest, waist, 1, 33)
  else {
    canvas = billyCanvas(levels, costume, Number(pose.slice(4)))
    canvas = recolor(canvas, skin)
  }
  drawn.set(id, canvas)
  return canvas
}

export function getBilly(levels: Record<BillyLayer, number>, skin: SkinId | '' = ''): Canvas {
  const costume = costumeOf(skin)
  // Un costume cache tout l'équipement, sauf l'arme
  const id = `billy:${skin}:${costume ? levels.revolver : BILLY_LAYERS.map((layer) => levels[layer]).join('-')}`
  let canvas = drawn.get(id)
  if (!canvas) drawn.set(id, (canvas = recolor(billyCanvas(levels, costume), skin)))
  return canvas
}

const PORTRAIT = 34
/** La tête et les épaules de Billy, pour le classement ; toujours avec le petit pistolet, les fusils déborderaient. */
export function getPortrait(levels: Record<BillyLayer, number>, skin: SkinId | '' = ''): Canvas {
  const id = `portrait:${skin}:${BILLY_LAYERS.map((layer) => levels[layer]).join('-')}`
  let out = drawn.get(id)
  if (out) return out
  const billy = getBilly({ ...levels, revolver: 0 }, skin)
  out = new Canvas(PORTRAIT, PORTRAIT)
  for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) out.px(x, y, billy.get(x + 2, y))
  drawn.set(id, out)
  return out
}

/** Gros plan sur les yeux de Billy, dans sa tenue du moment (entrée en scène d'une légende). */
export function getGaze(levels: Record<BillyLayer, number>, skin: SkinId | '', squint: boolean): Canvas {
  const costume = costumeOf(skin)
  const id = `gaze:${skin}:${costume ? '' : levels.hat}:${squint}`
  let canvas = drawn.get(id)
  if (!canvas) {
    canvas = costume ? costumeGaze(costume, squint) : billyGaze(levels.hat, squint)
    canvas = recolor(canvas, skin)
    drawn.set(id, canvas)
  }
  return canvas
}

/** Ton double (GDD §9.11), dans la tenue du joueur, vu de face, les yeux rouges. */
export function getDouble(worn: Record<BillyLayer, number>, skin: SkinId | '', part: string): Canvas {
  const levels = worn, costume = costumeOf(skin)
  const id = `double:${part}:${costume ?? BILLY_LAYERS.map((layer) => (layer === 'revolver' ? 0 : levels[layer])).join('-')}`
  let canvas = drawn.get(id)
  if (canvas) return canvas
  if (part === '.eyes' || part === '.squint') {
    const gaze = costume ? costumeGaze(costume, part === '.squint') : billyGaze(levels.hat, part === '.squint')
    canvas = glow(shade(gaze), gaze, ['#f4ecd8', '#fffbe6', '#ffffff'], 11, 19)
  } else if (['.boot', '.spur', '.hand', '.handTense'].includes(part)) canvas = shade(getSprite(`legend.canyon${part}`))
  else canvas = doubleCanvas(levels, costume, part)
  drawn.set(id, canvas)
  return canvas
}

export function BillySprite({ levels, skin, className }: { levels: Record<BillyLayer, number>; skin?: SkinId | ''; className?: string }) {
  return <PixelSprite canvas={getBilly(levels, skin)} className={className} />
}

/** Le même dessin, coulé dans l'or : les ombres et les lumières restent, les couleurs non. */
const GOLD: readonly Rgb[] = ['#3a1e08', '#8a5210', '#d6951c', '#ffd34a', '#fff6c4'].map(rgb)
function gild(canvas: Canvas): Canvas {
  const out = new Canvas(canvas.width, canvas.height)
  canvas.cells.forEach((color, n) => {
    if (!color) return
    const [r, g, b] = rgb(color)
    const light = clamp(((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 1.25) * (GOLD.length - 1)
    const i = Math.min(GOLD.length - 2, Math.floor(light))
    out.cells[n] = toHex(mix(GOLD[i]!, GOLD[i + 1]!, light - i))
  })
  return out
}

/** Derniers bandits croisés : il y en a des centaines, on n'en garde que quelques-uns. */
const recent = new Map<string, Canvas>()
export const BANDIT_POSES = ['dip', 'blink', 'aim', 'fidget'] as const
/** `bare` : sans son chapeau ; `hat` : son chapeau tout seul. */
export type BanditPose = '' | (typeof BANDIT_POSES)[number] | 'bare' | 'hat'
export function getBandit(type: string, first: number, nick: number, golden = false, pose: BanditPose = ''): Canvas {
  const key = `${type}:${first}:${nick}${golden ? ':or' : ''}:${pose}`
  let canvas = recent.get(key)
  if (!canvas) {
    const rest = pose && pose !== 'bare' ? getBandit(type, first, nick, golden) : null
    if (!rest) {
      canvas = banditFor(type, first, nick, pose === 'bare')
      if (golden) canvas = gild(canvas)
    } else if (pose === 'dip') canvas = breathe(rest, 36)
    else if (pose === 'blink') canvas = blink(rest, '#fff6e0', 9, 13)
    else if (pose === 'aim') canvas = kick(rest, 36, 2, 12, -1)
    else if (pose === 'fidget') canvas = lift(rest, rest.width - 16, 21, 56)
    else canvas = difference(rest, getBandit(type, first, nick, golden, 'bare'), 14)
    recent.set(key, canvas)
    if (recent.size > 160) recent.delete(recent.keys().next().value!)
  }
  return canvas
}
