import { memo } from 'react'
import type { Canvas } from './canvas'

interface PixelSpriteProps {
  canvas: Canvas
  className?: string
  title?: string
}

const cache = new WeakMap<Canvas, string>()

/**
 * Image PNG du sprite, calculée une seule fois. Les pixels sont agrandis d'avance d'un facteur entier :
 * le navigateur peut ensuite réduire l'image à n'importe quelle taille en gardant des pixels nets et réguliers.
 */
function imageUrl(canvas: Canvas): string {
  const known = cache.get(canvas)
  if (known) return known
  const { width, height } = canvas
  const zoom = Math.max(4, Math.min(12, Math.floor(512 / Math.max(width, height))))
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
