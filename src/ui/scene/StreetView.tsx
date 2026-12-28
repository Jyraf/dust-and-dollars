import { memo, useEffect, useMemo, useRef } from 'react'
import { play } from '../../audio/sound'
import { useLite } from '../../store/lite'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { H, RAILS, W, type StreetPixels } from '../../assets/street/scene'
import { trainCanvas } from '../../assets/street/train'
import { BEASTS, beastStrip } from '../../assets/street/walkers'
import { Strip } from './Poses'
import { at, u } from './stage'

/** Agrandissement entier avant affichage : les pixels restent nets à toutes les tailles. */
const ZOOM = typeof matchMedia === 'function' && matchMedia('(pointer: coarse), (max-width: 40rem)').matches ? 3 : 4

function Layer({ data, opacity = 1 }: { data: Uint8ClampedArray<ArrayBuffer>; opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const small = document.createElement('canvas')
    small.width = W
    small.height = H
    small.getContext('2d')?.putImageData(new ImageData(data, W, H), 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, W * ZOOM, H * ZOOM)
    ctx.drawImage(small, 0, 0, W * ZOOM, H * ZOOM)
  }, [data])
  return <canvas ref={ref} width={W * ZOOM} height={H * ZOOM} className="fx-daylight absolute inset-0 size-full" style={{ opacity, visibility: opacity > 0 ? undefined : 'hidden' }} />
}

/** Le train est un peu réduit, pour passer sous la voûte du tunnel. */
const TRAIN = 0.8

/** La rue dessinée. Le train roule entre le ciel et les bâtiments. */
/** Passages du train depuis l'ouverture de la page. */
let trips = 0

/** Force de la lumière rasante : nulle de jour comme de nuit, maximale entre les deux. */
export const duskTint = (night: number) => night * (1 - night) * 1.4

export const StreetView = memo(function StreetView({ pixels, railTier, night }: { pixels: StreetPixels; railTier: number; night: number }) {
  const lite = useLite()
  const train = useMemo(() => trainCanvas(railTier), [railTier])
  return (
    <>
      <Layer data={pixels.back} />
      <Layer data={pixels.nightBack} opacity={night} />
      {railTier > 0 && (
        <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: u(RAILS.end), height: u(RAILS.y) }}>
          <div className="fx-train absolute" onAnimationIteration={(e) => {
        // Un passage sur trois : toutes les deux minutes environ.
        if (e.target === e.currentTarget && ++trips % 3 === 1) play('whistle')
      }} style={at(W / 2 + 10 - train.width * TRAIN, RAILS.y - train.height * TRAIN, train.width * TRAIN)}>
            <PixelSprite canvas={train} className="w-full" />
            {[0, 1, 2].map((i) => (
              <span key={i} aria-hidden className="fx-smoke absolute rounded-full bg-[#fbf6ea]" style={{ ...at(train.width * TRAIN - 8, -4, 5), height: u(5), animationDelay: `${i}s` }} />
            ))}
          </div>
        </div>
      )}
      {/* Un vol d'oiseaux passe derrière les toits ; la nuit, des chauves-souris */}
      {!lite && <div aria-hidden className="fx-fly pointer-events-none absolute left-0" style={{ top: u(30) }}>
        {[[0, 0, 13], [-17, -7, 11], [-20, 7, 12], [-37, 1, 9]].map(([x, y, w], i) => <Strip key={i} canvas={beastStrip('bird')} frames={BEASTS.bird.frames} ms={BEASTS.bird.ms + i * 40} className="absolute" style={{ left: u(x!), top: u(y!), width: u(w!) }} />)}
      </div>}
      <Layer data={pixels.front} />
      <Layer data={pixels.nightFront} opacity={night} />
      {/* Lumière rasante de l'aube et du crépuscule */}
      {duskTint(night) > 0 && <div className="fx-daylight pointer-events-none absolute inset-0 bg-linear-to-b from-[#ff8a4a] to-[#c0406a] mix-blend-multiply" style={{ opacity: duskTint(night) }} />}
    </>
  )
})
