import { useEffect, useMemo, useRef } from 'react'
import { hash, type Canvas } from '../../assets/sprites/canvas'
import { SHINE } from '../../assets/sprites/mythicArt'
import { onBeat } from '../../store/beat'
import { useLite } from '../../store/lite'
import { useStill } from '../useReducedMotion'

/** Durée d'un reflet, et temps moyen entre deux. */
const [GLINT, EVERY] = [500, 1_300]
const ARMS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** Équipement mythique porté (GDD §5.10) : un reflet s'allume de temps en temps sur l'argent et la turquoise, jamais à côté. */
export function Aura({ art }: { art: Canvas }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const still = useStill(), lite = useLite(), off = still || lite
  const metal = useMemo(() => {
    const found: [number, number][] = []
    for (let y = 1; y < art.height - 1; y++) for (let x = 1; x < art.width - 1; x++) if (SHINE.has(art.get(x, y) ?? '')) found.push([x, y])
    return found
  }, [art])
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (off || !ctx || !metal.length) return
    let drawn = false
    return onBeat((now) => {
      const turn = Math.floor(now / EVERY), age = now - turn * EVERY
      if (age > GLINT) { if (drawn) ctx.clearRect(0, 0, art.width, art.height); drawn = false; return }
      const [x, y] = metal[Math.floor(hash(turn, 3) * metal.length)]!, reach = age < 100 || age > 400 ? 0 : age < 200 || age > 300 ? 1 : 2
      ctx.clearRect(0, 0, art.width, art.height)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x, y, 1, 1)
      for (let r = 1; r <= reach; r++) for (const [dx, dy] of ARMS) ctx.fillRect(x + dx * r, y + dy * r, 1, 1)
      drawn = true
    })
  }, [off, art, metal])
  if (off || !metal.length) return null
  return <canvas ref={ref} aria-hidden width={art.width} height={art.height} className="pixelated pointer-events-none absolute inset-0 h-full w-full" />
}
