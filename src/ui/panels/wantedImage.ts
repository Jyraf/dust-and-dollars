import { getBilly, getSprite } from '../../assets/sprites'
import type { SkinId } from '../../content/skins'
import { BILLY_WIDTH } from '../../assets/sprites/billy'
import type { BillyLayer } from '../../assets/sprites/billy'
import { hash, type Canvas } from '../../assets/sprites/canvas'
import { H, RAILS, W, type StreetPixels } from '../../assets/street/scene'
import { trainCanvas } from '../../assets/street/train'
import type { WantedCard } from '../../core/engine/wantedCard'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'

/** Dessin de la carte WANTED (GDD §9.7) : une affiche usée, avec Billy devant la vraie ville du joueur. */
const WIDTH = 1120, HEIGHT = 1480, EDGE = 8
const SERIF = "Rockwell, 'Roboto Slab', Georgia, 'Times New Roman', serif"
const INKED = '#3f1d10', RED = '#a02c22'

function layer(data: Uint8ClampedArray<ArrayBuffer>): HTMLCanvasElement {
  const el = document.createElement('canvas')
  el.width = W
  el.height = H
  el.getContext('2d')!.putImageData(new ImageData(data, W, H), 0, 0)
  return el
}

/** Sprite posé avec des pixels carrés, pieds en (x, y), haut de `h`. */
function stand(ctx: CanvasRenderingContext2D, art: Canvas, x: number, y: number, h: number) {
  const small = document.createElement('canvas')
  small.width = art.width
  small.height = art.height
  const to = small.getContext('2d')!
  art.cells.forEach((c, i) => {
    if (!c) return
    to.fillStyle = c
    to.fillRect(i % art.width, Math.floor(i / art.width), 1, 1)
  })
  const w = (h * art.width) / art.height
  ctx.drawImage(small, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h))
}

/** Texte centré, resserré s'il dépasse `max`. */
function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number, color = INKED, style = 'bold') {
  ctx.font = `${style} ${size}px ${SERIF}`
  const width = ctx.measureText(text).width
  if (width > max) ctx.font = `${style} ${Math.floor((size * max) / width)}px ${SERIF}`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.fillText(text, x, y)
}

export interface WantedArt { pixels: StreetPixels; levels: Record<BillyLayer, number>; skin: SkinId | ''; horse: number; railTier: number }

export function drawWanted(card: WantedCard, art: WantedArt): HTMLCanvasElement {
  const el = document.createElement('canvas')
  el.width = WIDTH
  el.height = HEIGHT
  const ctx = el.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  // Papier : bords déchirés, taches et coins brunis
  for (let y = 0; y < HEIGHT / EDGE; y++) for (let x = 0; x < WIDTH / EDGE; x++) {
    const [w, h] = [WIDTH / EDGE, HEIGHT / EDGE], border = Math.min(x, y, w - 1 - x, h - 1 - y)
    if (border < 1 + hash(x >> 1, y >> 1, 3) * 1.6) continue
    const stain = hash(x >> 3, y >> 3, 5) * 0.05 + hash(x, y, 7) * 0.035, burnt = Math.max(0, 1 - border / 9) * 0.28
    const k = 1 - stain - burnt
    ctx.fillStyle = `rgb(${Math.round(240 * k)},${Math.round(218 * (k - burnt * 0.15))},${Math.round(174 * (k - burnt * 0.3))})`
    ctx.fillRect(x * EDGE, y * EDGE, EDGE, EDGE)
  }
  ctx.fillStyle = '#4a4048'
  for (const x of [56, WIDTH - 72]) for (const y of [56, HEIGHT - 72]) ctx.fillRect(x, y, 16, 16)

  const mid = WIDTH / 2
  ctx.letterSpacing = '26px'
  write(ctx, 'WANTED', mid + 13, 190, 178, 940)
  ctx.letterSpacing = '4px'
  write(ctx, t('wanted.deadOrAlive'), mid, 244, 38, 900)
  ctx.letterSpacing = '0px'

  // Portrait : la ville du joueur, de jour, et Billy au premier plan
  const [px, py] = [40, 276]
  ctx.fillStyle = INKED
  ctx.fillRect(px - 8, py - 8, W * 2 + 16, H * 2 + 16)
  ctx.save()
  ctx.beginPath()
  ctx.rect(px, py, W * 2, H * 2)
  ctx.clip()
  ctx.drawImage(layer(art.pixels.back), px, py, W * 2, H * 2)
  if (art.railTier > 0) {
    const train = trainCanvas(art.railTier)
    stand(ctx, train, px + (W / 2 - 60) * 2, py + RAILS.y * 2, train.height * 2)
  }
  ctx.drawImage(layer(art.pixels.front), px, py, W * 2, H * 2)
  ctx.fillStyle = 'rgba(58,24,32,0.4)'
  ctx.beginPath()
  ctx.ellipse(mid - 10, py + H * 2 - 14, 120, 16, 0, 0, 7)
  ctx.fill()
  if (art.horse > 0) stand(ctx, getSprite(`billy.horse.${art.horse}`), mid - 250, py + H * 2 - 30, 304)
  const billy = getBilly(art.levels, art.skin)
  // Le canon de la Winchester dépasse à droite : Billy reste au milieu
  stand(ctx, billy, mid + (billy.width - BILLY_WIDTH) * 2, py + H * 2 - 8, billy.height * 4)
  ctx.restore()

  write(ctx, (card.name || t('billy.name')).toUpperCase(), mid, 1000, 84, 980)
  write(ctx, t('wanted.sign'), mid, 1042, 28, 980, INKED, 'italic')
  write(ctx, t('wanted.reward'), mid, 1100, 34, 900, RED)
  write(ctx, `${formatNumber(card.reward)} $`, mid, 1176, 78, 980, RED)

  // Faits d'armes, sur deux colonnes
  ctx.fillStyle = INKED
  ctx.fillRect(80, 1200, WIDTH - 160, 4)
  const facts = [
    [t('wanted.town', { number: card.townNumber }), card.town],
    [t('wanted.reaction'), card.bestReactionMs > 0 ? `${card.bestReactionMs} ms` : t('wanted.noDuel')],
    [t('wanted.kills'), formatNumber(card.kills)],
    [t('wanted.posters'), `${card.posters.found} / ${card.posters.total}`],
    [t('wanted.allies'), `${card.allies.saved} / ${card.allies.total}`],
    [t('wanted.achievements'), `${card.achievements.done} / ${card.achievements.total}`],
  ]
  facts.forEach(([label, value], i) => {
    const x = 210 + (i % 3) * 350, y = 1244 + Math.floor(i / 3) * 90
    write(ctx, label, x, y, 25, 320, INKED, 'normal')
    write(ctx, value, x, y + 40, 38, 320)
  })
  const { hostname, pathname } = window.location
  const address = hostname === 'localhost' ? 'Dust & Dollars' : `${hostname}${pathname}`.replace(/\/(index\.html)?$/, '')
  write(ctx, t('wanted.footer', { address }), mid, 1434, 26, 980, INKED, 'italic')
  return el
}
