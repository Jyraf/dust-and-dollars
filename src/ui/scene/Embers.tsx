import { useEffect, useRef } from 'react'
import { hash } from '../../assets/sprites/canvas'
import { LAVA } from '../../assets/sprites/costumes'
import { onBeat } from '../../store/beat'
import { useLite } from '../../store/lite'
import { useStill } from '../useReducedMotion'

/** Marges autour du dessin de Billy, pour que les braises et les flammes puissent en sortir. */
const [SIDE, ABOVE, WIDE] = [8, 16, 42]
/** Braises : d'où elles partent (x, y depuis les pieds), durée de vie. */
const SPARKS = [[4, 8, 2_600], [30, 10, 2_200], [8, 16, 3_000], [34, 22, 2_500], [1, 30, 2_800], [36, 38, 2_300], [12, 5, 2_100], [24, 6, 2_700], [2, 56, 2_000], [28, 66, 1_800]] as const
/** Langues de feu de la calotte : pied, hauteur, penchant. */
const TONGUES = [[15, 11, -5], [19.5, 15, -6], [24, 9, -4]] as const

/** Le feu du Cavalier de braise : son chapeau et son écharpe brûlent, des braises montent autour de lui (GDD §9.9). */
export function Embers({ width, height }: { width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null), still = useStill(), lite = useLite(), off = still || lite
  const [w, h] = [WIDE + SIDE * 2, height + ABOVE]
  useEffect(() => {
    const ctx = ref.current?.getContext('2d', { willReadFrequently: true })
    if (!ctx || off) return
    const px = (x: number, y: number, size: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x) + SIDE, Math.round(y) + ABOVE, size, size) }
    return onBeat((now) => {
      const beat = Math.floor(now / 100), crown = height - 80 - 1
      ctx.clearRect(0, 0, w, h)
      for (const [i, [x, tall, lean]] of TONGUES.entries()) {
        const top = Math.round(tall * (0.65 + hash(beat, i, 1) * 0.6))
        for (let j = 0; j < top; j++) {
          const k = j / top, half = 2.4 * (1 - k), cx = x + lean * k * k + Math.sin(now / 130 + j * 0.7 + i) * k * 1.4
          for (let a = Math.round(cx - half); a <= Math.round(cx + half); a++) px(a, crown - j, 1, LAVA[Math.abs(a - cx) < half * 0.45 && k < 0.5 ? (k < 0.25 ? 0 : 1) : k > 0.75 ? 3 : 2])
        }
      }
      // Le bout de l'écharpe claque
      for (let i = 0; i < 9; i++) { const y = crown + 20 + Math.sin(now / 110 - i * 0.8) * (1 + i * 0.25); px(5 - i, y, i < 6 ? 2 : 1, LAVA[i < 3 ? 1 : i < 6 ? 2 : 3]) }
      for (const [i, [x, y, life]] of SPARKS.entries()) {
        const t = (now / life + i * 0.37) % 1
        px(x + Math.sin(t * 7 + i) * 2.5 - t * 3, height - y - t * 34, t < 0.45 ? 2 : 1, LAVA[t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 3])
      }
    })
  }, [off, w, h, height])
  if (off) return null
  return <canvas ref={ref} aria-hidden width={w} height={h} className="pixelated pointer-events-none absolute bottom-0 h-auto max-w-none" style={{ left: `${(-100 * SIDE) / width}%`, width: `${(100 * w) / width}%` }} />
}
