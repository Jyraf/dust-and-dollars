import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Canvas } from '../../assets/sprites/canvas'
import { LIVE_ZOOM, original, PixelCanvas } from '../../assets/sprites/PixelSprite'
import { onBeat } from '../../store/beat'
import { useStill } from '../useReducedMotion'

/**
 * Prépare les poses d'un personnage une à une, après un court répit : dessiner d'un coup ferait un à-coup.
 * Renvoie combien sont prêtes. `key` change quand le personnage change ; `wait` : le répit avant la première.
 */
export function useReady(count: number, key: string, wait = 200): number {
  const [state, setState] = useState({ key, ready: 0 })
  const ready = state.key === key ? state.ready : 0, still = useStill()
  useEffect(() => {
    if (ready >= count || still) return
    const timer = window.setTimeout(() => setState({ key, ready: ready + 1 }), ready ? 60 : wait)
    return () => window.clearTimeout(timer)
  }, [count, key, ready, wait, still])
  return ready
}

/** Une pose à la place de `base`, qui donne la taille. Une seule image, redessinée sur place : ni clignotement, ni images empilées. */
export function Pose({ base, canvas }: { base: Canvas; canvas: Canvas }) {
  return (
    <div className="relative" style={{ aspectRatio: `${base.width} / ${base.height}` }}>
      <div className="absolute bottom-0 left-0" style={{ width: `${(100 * canvas.width) / base.width}%` }}><PixelCanvas canvas={canvas} className="w-full" /></div>
    </div>
  )
}
/** La même chose, avec les poses préparées d'avance. */
export function Poses({ frames, shown }: { frames: readonly Canvas[]; shown: number }) {
  const [base] = frames as [Canvas]
  return <Pose base={base} canvas={frames[shown] ?? base} />
}

const QUICK_MS = 180
export type Beat = readonly [pose: number, ms: number]
/** Enchaîne des poses en boucle ; `next` donne la suite à chaque fin. Repart de zéro quand `key` change ; `first` passe d'abord. */
export function useBeats(next: () => readonly Beat[], key: string, on: boolean, first: readonly Beat[] = []): number {
  const [pose, setPose] = useState(0)
  const latest = useRef(next), still = useStill()
  latest.current = next
  useEffect(() => {
    if (still) return setPose(0)
    let timer = 0, cancel = () => {}
    const play = (beats: readonly Beat[], i = 0): void => {
      const beat = beats[i]
      if (!beat) return on ? play(latest.current()) : setPose(0)
      setPose(beat[0])
      const then = () => play(beats, i + 1)
      // Les gestes vifs ont leur minuterie ; les autres attendent le battement, tous ensemble.
      if (beat[1] < QUICK_MS) timer = window.setTimeout(then, beat[1])
      else {
        const until = performance.now() + beat[1] - 50
        const stop = onBeat((now) => {
          if (now < until) return
          stop()
          then()
        })
        cancel = stop
      }
    }
    play(first)
    return () => {
      window.clearTimeout(timer)
      cancel()
    }
  }, [key, on, still])
  return pose
}

/** Planche d'images côte à côte jouée en boucle au battement de la rue, sans repasser par React. */
export function Strip({ canvas, frames, ms, still = false, className = 'w-full', style }: { canvas: Canvas; frames: number; ms: number; /** Arrêtée sur sa première image. */ still?: boolean; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const frozen = useStill(), width = canvas.width / frames, { height } = canvas
  useLayoutEffect(() => {
    // Dessin fait par le processeur : de si petites images ne valent pas une couche chacune sur la carte graphique.
    const ctx = ref.current?.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    let shown = -1
    const draw = (now: number) => {
      const frame = still || frozen ? 0 : Math.floor((now * frames) / ms) % frames
      if (frame === shown) return
      shown = frame
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, width * LIVE_ZOOM, height * LIVE_ZOOM)
      ctx.drawImage(original(canvas), frame * width, 0, width, height, 0, 0, width * LIVE_ZOOM, height * LIVE_ZOOM)
    }
    draw(performance.now())
    return still || frozen ? undefined : onBeat(draw)
  }, [canvas, frames, ms, width, height, still, frozen])
  return <canvas ref={ref} width={width * LIVE_ZOOM} height={height * LIVE_ZOOM} aria-hidden className={`pixel-canvas block h-auto ${className}`} style={style} />
}
