import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { Point } from '../../core/escape/knots'
import { BOARD_H, BOARD_W, BOARD_ZOOM } from './paint'

type Draw = (ctx: CanvasRenderingContext2D, stepMs: number, now: number) => void

/** Une image par rafraîchissement d'écran. Un onglet caché arrête tout : le temps du mini-jeu aussi. */
export function useBoard(draw: Draw): RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement>(null), latest = useRef(draw)
  latest.current = draw
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.setTransform(BOARD_ZOOM, 0, 0, BOARD_ZOOM, 0, 0)
    let last = performance.now(), frame = 0
    const loop = () => {
      const now = performance.now()
      latest.current(ctx, Math.min(100, now - last), now)
      last = now
      frame = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(frame)
  }, [])
  return ref
}

/** Place d'un doigt ou de la souris, en pixels de la planche. */
export function onBoard(el: Element, e: { clientX: number; clientY: number }): Point {
  const box = el.getBoundingClientRect()
  return { x: ((e.clientX - box.left) / box.width) * BOARD_W, y: ((e.clientY - box.top) / box.height) * BOARD_H }
}

/** Le plus grand qui tient dans la place libre. */
export function useBoardWidth(box: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState<number>(BOARD_W)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(Math.floor(BOARD_W * Math.max(1, Math.min(el.clientWidth / BOARD_W, el.clientHeight / BOARD_H, BOARD_ZOOM))))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [box])
  return width
}

/** Touches du mini-jeu ; `down` dit s'il s'en est servi. */
export function useKeys(down: (e: KeyboardEvent) => boolean, up?: (e: KeyboardEvent) => void) {
  const latest = useRef({ down, up })
  latest.current = { down, up }
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && latest.current.down(e)) e.preventDefault() }
    const onUp = (e: KeyboardEvent) => latest.current.up?.(e)
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp) }
  }, [])
}
