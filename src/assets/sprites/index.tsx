import { ALLY_ART, allyCanvas } from './allies'
import { BADGE_ART } from './badges'
import { BANDIT_SPRITE_IDS, banditCanvas, banditFor } from './bandits'
import { BILLY_LAYERS, billyCanvas, iconCanvas, type BillyLayer } from './billy'
import { BOSS_ART, BOSS_CAST, BOSS_GAZES } from './boss'
import { BUILDING_SPRITE_IDS, buildingCanvas } from './buildings'
import { Canvas, clamp, mix, rgb, toHex, type Rgb } from './canvas'
import { CINEMA_ART } from './cinema'
import { COMPANION_ART } from './companions'
import { DECORATIONS, EVENT_ART } from './events'
import { billyGaze, costumeGaze } from './gazes'
import { HEIST_ART } from './heist'
import { hitchCanvas, HITCH_POSES, horseCanvas, type HitchPose } from './horse'
import { BROTHERS_ART } from './legendBrothers'
import { LEGEND_ART } from './legends'
import { TRAPPER_ART } from './legendTrapper'
import { RAID_ART } from './raid'
import { PixelSprite } from './PixelSprite'
import type { SkinId } from '../../content/skins'
import { keys, Sheet } from './sheet'
import { TRINKET_ART } from './trinkets'

/**
 * Registre des sprites (GDD §14.2). Le jeu ne manipule que des identifiants.
 * Chaque sprite est dessiné à sa première utilisation, puis gardé en mémoire.
 */
const registry: Record<string, () => Canvas> = { ...EVENT_ART, ...DECORATIONS, ...COMPANION_ART, ...BADGE_ART, ...TRINKET_ART, ...HEIST_ART, ...LEGEND_ART, ...BROTHERS_ART, ...TRAPPER_ART, ...CINEMA_ART, ...RAID_ART }
const drawn = new Map<string, Canvas>()

registry['fx.bill'] = () => new Sheet(12, 6).stamp(0, 0, ['kkkkkkkkkkkk', 'kllllllllldk', 'klmlwwwwlmdk', 'klmlwwwwlmdk', 'kllllllllldk', 'kkkkkkkkkkkk'], { ...keys('green'), k: '#3a5028', l: '#8fb870', w: '#e8f0d0' })
const SPEAKER = ['......kk....', '.....kwk....', '....kwwk....', 'kkkkwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kwwwwwwk....', 'kkkkwwwk....', '....kwwk....', '.....kwk....', '......kk....']
const WHITE = { k: '#2a1614', w: '#f1e0c5', r: '#e0523c' }
registry['ui.sound'] = () => new Canvas(16, 12).stamp(0, 0, SPEAKER, WHITE).stamp(9, 2, ['...w', '.w..w', '..w.w', '..w.w', '..w.w', '..w.w', '.w..w', '...w'], WHITE)
registry['ui.muted'] = () => new Canvas(16, 12).stamp(0, 0, SPEAKER, WHITE).stamp(9, 3, ['r....r', '.r..r.', '..rr..', '..rr..', '.r..r.', 'r....r'], WHITE)
registry['fx.hammer'] = () => new Sheet(13, 13).stamp(0, 0, ['.....kkkkkk..', '....klllmmdk.', '....klmmmddk.', '.....kkkkkk..', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kwk....', '......kkk....'], keys('steel', { w: '#c98f58' }))
for (const [look, draw] of Object.entries({ ...BOSS_ART, ...BOSS_CAST, ...BOSS_GAZES })) registry[`boss.${look}`] = draw
registry['event.gangBoss'] = BOSS_ART.outlaw

for (const id of BANDIT_SPRITE_IDS) registry[`bandit.${id}`] = () => banditCanvas(id)
for (const id of BUILDING_SPRITE_IDS) for (let tier = 1; tier <= 5; tier++) registry[`building.${id}.${tier}`] = () => buildingCanvas(id, tier)

// Icônes de la boutique. Celle du niveau 0 montre la pièce du niveau 1, en silhouette côté interface ; sauf l'arme, que Billy a dès le départ.
for (let level = 0; level <= 5; level++) {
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
export function getBilly(levels: Record<BillyLayer, number>, skin: SkinId | '' = ''): Canvas {
  const costume = skin && skin !== 'gold' ? skin : undefined
  // Un costume cache tout l'équipement, sauf l'arme
  const id = `billy:${skin}:${costume ? levels.revolver : BILLY_LAYERS.map((layer) => levels[layer]).join('-')}`
  let canvas = drawn.get(id)
  if (!canvas) drawn.set(id, (canvas = skin === 'gold' ? gild(billyCanvas(levels)) : billyCanvas(levels, costume)))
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
  const costume = skin && skin !== 'gold' ? skin : undefined
  const id = `gaze:${skin}:${costume ? '' : levels.hat}:${squint}`
  let canvas = drawn.get(id)
  if (!canvas) {
    canvas = costume ? costumeGaze(costume, squint) : billyGaze(levels.hat, squint)
    if (skin === 'gold') canvas = gild(canvas)
    drawn.set(id, canvas)
  }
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
export function getBandit(type: string, first: number, nick: number, golden = false): Canvas {
  const key = `${type}:${first}:${nick}${golden ? ':or' : ''}`
  let canvas = recent.get(key)
  if (!canvas) {
    canvas = banditFor(type, first, nick)
    if (golden) canvas = gild(canvas)
    recent.set(key, canvas)
    if (recent.size > 40) recent.delete(recent.keys().next().value!)
  }
  return canvas
}
