import { useRef, useState } from 'react'
import { play } from '../../audio/sound'
import { INK } from '../../assets/sprites/canvas'
import { tone } from '../../assets/sprites/sheet'
import { onNotch, pickCombination, SAFE, tremble, turn } from '../../core/escape/safe'
import { t } from '../../i18n'
import { useEscape, type Escape } from '../../store/escapeStore'
import { DIAL, dialFace, dot, lamp, line, meter, stampOn, vault, vaultInside } from './paint'
import { BoardCanvas } from './BoardCanvas'
import { onBoard, useBoard, useKeys } from './useBoard'

const RAD = Math.PI / 180
const METER = { x: 153, y: 42 } as const

/** Le coffre : tourner la molette ; l'aiguille s'affole près du cran, il suffit d'y rester un instant. */
export function SafeGame({ escape, width }: { escape: Escape; width: number }) {
  const [combination] = useState(() => pickCombination(Math.random))
  const [found, setFound] = useState(0)
  const angle = useRef(0)
  /** Dernière place du doigt autour de la molette. */
  const grip = useRef<number | null>(null)
  const notch = useRef(0)
  const steady = useRef(0)
  const inside = useRef(false)
  const door = useRef(0)
  const rank = useRef(0)
  rank.current = found

  const spin = (by: number) => {
    if (escape.phase !== 'play') return
    angle.current = (angle.current - by + 720) % 360
    // Un « tic » à chaque graduation
    const tick = Math.floor(angle.current / SAFE.tick)
    if (tick !== notch.current) { notch.current = tick; play('dial') }
  }
  const canvas = useBoard((ctx, step, now) => {
    const target = combination[rank.current], slips = useEscape.getState().escape?.slips ?? 0
    let force = 0
    if (escape.phase === 'play' && target !== undefined) {
      force = tremble(angle.current, target)
      const on = onNotch(angle.current, target, slips)
      if (on && !inside.current) play('click')
      inside.current = on
      steady.current = on ? steady.current + step : 0
      if (steady.current >= SAFE.steadyMs) {
        steady.current = 0
        inside.current = false
        play('pinSet')
        setFound(++rank.current)
        if (rank.current === combination.length) useEscape.getState().free()
      }
    }
    if (escape.phase !== 'play') door.current = Math.min(1, door.current + step / 550)
    stampOn(ctx, vaultInside(), 0, 0)
    // La porte pivote sur ses gonds, à gauche
    ctx.save()
    ctx.scale(1 - 0.86 * door.current, 1)
    stampOn(ctx, vault(), 0, 0)
    stampOn(ctx, dialFace(), DIAL.x - DIAL.r, DIAL.y - DIAL.r)
    for (let i = 0; i < 40; i++) {
      const a = (i * SAFE.tick - angle.current - 90) * RAD, long = i % 5 === 0
      for (let r = long ? DIAL.r - 9 : DIAL.r - 6; r < DIAL.r - 2; r++) dot(ctx, DIAL.x + Math.cos(a) * r, DIAL.y + Math.sin(a) * r, long ? 2 : 1, tone('cream', long ? 0 : 1))
    }
    // La poignée tourne avec la molette
    for (const spoke of [0, 120, 240]) {
      const a = (spoke - angle.current - 90) * RAD, arm = line({ x: DIAL.x, y: DIAL.y }, { x: DIAL.x + Math.cos(a) * 25, y: DIAL.y + Math.sin(a) * 25 })
      for (const p of arm) dot(ctx, p.x, p.y, 7, INK)
      for (const p of arm) dot(ctx, p.x, p.y, 5, tone('bronze', 1))
      dot(ctx, arm.at(-1)!.x, arm.at(-1)!.y, 9, INK)
      dot(ctx, arm.at(-1)!.x, arm.at(-1)!.y, 7, tone(spoke ? 'bronze' : 'gold', 0))
    }
    dot(ctx, DIAL.x, DIAL.y, 13, INK)
    dot(ctx, DIAL.x, DIAL.y, 11, tone('gold', 1))
    dot(ctx, DIAL.x - 2, DIAL.y - 2, 4, tone('gold', 0))
    // Cadran : l'aiguille monte et tremble en approchant du cran
    stampOn(ctx, meter(), METER.x - 16, METER.y - 24)
    const lift = -62 + force * 124 + Math.sin(now / 17) * force * 9, a = (lift - 90) * RAD
    for (const p of line({ x: METER.x, y: METER.y - 2 }, { x: METER.x + Math.cos(a) * 13, y: METER.y - 2 + Math.sin(a) * 13 })) dot(ctx, p.x, p.y, 2, force > 0.8 ? tone('red', 0) : INK)
    for (let i = 0; i < combination.length; i++) stampOn(ctx, lamp(i < rank.current || (i === rank.current && inside.current && now % 160 < 100)), METER.x - 9, 60 + i * 21)
    ctx.restore()
  })
  useKeys((e) => {
    const by = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3 }[e.key]
    if (!by) return false
    spin(by)
    return true
  })
  const place = (e: React.PointerEvent<HTMLCanvasElement>) => { const p = onBoard(e.currentTarget, e); return Math.atan2(p.y - DIAL.y, p.x - DIAL.x) / RAD }
  return (
    <BoardCanvas
      ref={canvas}
      width={width}
      label={t('escape.safe.hint')}
      status={t('escape.safe.found', { count: found, total: SAFE.numbers })}
      className="cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => { if (grip.current === null) { e.currentTarget.setPointerCapture(e.pointerId); grip.current = place(e) } }}
      onPointerMove={(e) => {
        if (grip.current === null) return
        const now = place(e)
        spin(turn(grip.current, now))
        grip.current = now
      }}
      onPointerUp={() => { grip.current = null }}
      onPointerCancel={() => { grip.current = null }}
    />
  )
}
