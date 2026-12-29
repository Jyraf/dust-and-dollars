import { memo, useLayoutEffect, useRef } from 'react'
import { landscape, VIEW } from '../../assets/street/scene'

const drawn = new Map<string, ImageData>()

/** Le paysage d'une gare, en petit : le lointain de la rue, sans la ville. */
export const Landscape = memo(function Landscape({ place, className }: { place: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    let image = drawn.get(place)
    if (!image) drawn.set(place, (image = new ImageData(landscape(place), VIEW.w, VIEW.h)))
    ref.current?.getContext('2d')?.putImageData(image, 0, 0)
  }, [place])
  return <canvas ref={ref} width={VIEW.w} height={VIEW.h} aria-hidden className={`pixel-canvas block w-full object-cover object-bottom ${className ?? ''}`} />
})
