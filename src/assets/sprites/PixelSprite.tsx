import { memo, useLayoutEffect, useRef } from 'react'
import type { Canvas } from './canvas'

interface PixelSpriteProps {
  canvas: Canvas
  className?: string
  title?: string
}

/** Petit écran : des images plus légères suffisent, et sa mémoire est comptée. */
const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse), (max-width: 40rem)').matches
/** Agrandissement entier d'avance : voir `imageUrl`. */
const zoomOf = ({ width, height }: Canvas) => Math.max(4, Math.min(12, Math.floor((SMALL ? 320 : 512) / Math.max(width, height))))
/** Pour ce qui se redessine sans cesse, à sa taille dans la rue : pas plus que ce que l'écran peut montrer. */
export const LIVE_ZOOM = SMALL ? 4 : 6

const cache = new WeakMap<Canvas, string>()

/**
 * Image PNG du sprite, calculée une seule fois. Les pixels sont agrandis d'avance d'un facteur entier :
 * le navigateur peut ensuite réduire l'image à n'importe quelle taille en gardant des pixels nets et réguliers.
 */
export function imageUrl(canvas: Canvas): string {
  const known = cache.get(canvas)
  if (known) return known
  const { width, height } = canvas
  const zoom = zoomOf(canvas)
  const el = document.createElement('canvas')
  el.width = width * zoom
  el.height = height * zoom
  const ctx = el.getContext('2d')
  if (!ctx) return ''
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; ) {
      const color = canvas.get(x, y)
      let w = 1
      while (x + w < width && canvas.get(x + w, y) === color) w++
      if (color) {
        ctx.fillStyle = color
        ctx.fillRect(x * zoom, y * zoom, w * zoom, zoom)
      }
      x += w
    }
  }
  const url = el.toDataURL()
  cache.set(canvas, url)
  return url
}

export const PixelSprite = memo(function PixelSprite({ canvas, className, title }: PixelSpriteProps) {
  return (
    <img
      src={imageUrl(canvas)}
      width={canvas.width}
      height={canvas.height}
      alt={title ?? ''}
      draggable={false}
      className={`block h-auto select-none object-contain ${className ?? ''}`}
    />
  )
})

/** Le dessin à sa taille d'origine, gardé d'une fois sur l'autre : il ne reste qu'à l'agrandir. */
const originals = new WeakMap<Canvas, HTMLCanvasElement>()
export function original(canvas: Canvas): HTMLCanvasElement {
  let small = originals.get(canvas)
  if (small) return small
  const { width, height } = canvas
  small = document.createElement('canvas')
  small.width = width
  small.height = height
  const image = new ImageData(width, height), pixels = new Uint32Array(image.data.buffer)
  canvas.cells.forEach((color, i) => {
    if (!color) return
    const n = parseInt(color.slice(1), 16)
    // Octets rangés à l'envers : alpha, bleu, vert, rouge
    pixels[i] = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0
  })
  small.getContext('2d')?.putImageData(image, 0, 0)
  originals.set(canvas, small)
  return small
}

/**
 * Le même dessin sans passer par une image PNG, dont la fabrication prend une quinzaine de millisecondes :
 * pour ce qui change sans cesse (bandits, poses de Billy).
 */
export const PixelCanvas = memo(function PixelCanvas({ canvas, className }: PixelSpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { width, height } = canvas, zoom = Math.min(LIVE_ZOOM, zoomOf(canvas))
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, width * zoom, height * zoom)
    ctx.drawImage(original(canvas), 0, 0, width * zoom, height * zoom)
  }, [canvas, width, height, zoom])
  return <canvas ref={ref} width={width * zoom} height={height * zoom} aria-hidden className={`pixel-canvas block h-auto select-none ${className ?? ''}`} />
})
