import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Canvas } from '../../assets/sprites/canvas'
import { PixelCanvas, PixelSprite } from '../../assets/sprites/PixelSprite'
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

/** Poses empilées, une seule visible : aucun clignotement quand on passe de l'une à l'autre. La première donne la taille. */
export function Poses({ frames, shown }: { frames: readonly Canvas[]; shown: number }) {
  const [base] = frames as [Canvas]
  const visible = shown < frames.length ? shown : 0
  return frames.map((canvas, i) => (
    <div key={i} className={`${i ? 'absolute bottom-0 left-0' : 'relative'} ${i === visible ? '' : 'invisible'}`} style={i ? { width: `${(100 * canvas.width) / base.width}%` } : undefined}>
      <PixelCanvas canvas={canvas} className="w-full" />
    </div>
  ))
}

export type Beat = readonly [pose: number, ms: number]
/** Enchaîne des poses en boucle ; `next` donne la suite à chaque fin. Repart de zéro quand `key` change ; `first` passe d'abord. */
export function useBeats(next: () => readonly Beat[], key: string, on: boolean, first: readonly Beat[] = []): number {
  const [pose, setPose] = useState(0)
  const latest = useRef(next), still = useStill()
  latest.current = next
  useEffect(() => {
    if (still) return setPose(0)
    let timer = 0
    const play = (beats: readonly Beat[], i = 0): void => {
      const beat = beats[i]
      if (!beat) return on ? play(latest.current()) : setPose(0)
      setPose(beat[0])
      timer = window.setTimeout(() => play(beats, i + 1), beat[1])
    }
    play(first)
    return () => window.clearTimeout(timer)
  }, [key, on, still])
  return pose
}

/** Planche d'images côte à côte jouée en boucle par le navigateur, sans repasser par React. */
export function Strip({ canvas, frames, ms, className = '', style }: { canvas: Canvas; frames: number; ms: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={`overflow-hidden ${className}`} style={{ aspectRatio: `${canvas.width / frames} / ${canvas.height}`, ...style }}>
      <div className="fx-strip" style={{ width: `${frames * 100}%`, animationDuration: `${ms}ms`, animationTimingFunction: `steps(${frames})` }}>
        <PixelSprite canvas={canvas} className="w-full" />
      </div>
    </div>
  )
}
