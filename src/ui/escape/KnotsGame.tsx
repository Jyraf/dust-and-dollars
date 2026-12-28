import { useRef, useState } from 'react'
import { play } from '../../audio/sound'
import { tone } from '../../assets/sprites/sheet'
import { moveKnot, tangled, tieKnots, type Knots } from '../../core/escape/knots'
import { t } from '../../i18n'
import { useEscape, type Escape } from '../../store/escapeStore'
import { barn, dot, knob, line, ropeOn, stampOn } from './paint'
import { BoardCanvas } from './BoardCanvas'
import { onBoard, useBoard, useKeys } from './useBoard'

/** Un doigt attrape le nœud le plus proche à cette distance. */
const REACH = 20

/** Les nœuds : on les tire jusqu'à ce que plus aucune corde n'en croise une autre. */
export function KnotsGame({ escape, width }: { escape: Escape; width: number }) {
  const [slips] = useState(escape.slips)
  const knots = useRef<Knots>(undefined)
  knots.current ??= tieKnots(Math.random, slips)
  const held = useRef<{ i: number; dx: number; dy: number } | null>(null)
  /** Nœud choisi au clavier. */
  const picked = useRef(-1)
  const fall = useRef(0)
  const [left, setLeft] = useState(() => tangled(knots.current!).size)
  const count = useRef(left)

  const refresh = () => {
    const now = tangled(knots.current!).size
    if (now !== count.current) {
      if (now < count.current) play('rope')
      setLeft((count.current = now))
    }
    return now
  }
  const settle = () => {
    held.current = null
    if (refresh() === 0) useEscape.getState().free()
  }

  const canvas = useBoard((ctx, step, now) => {
    const { points, ropes } = knots.current!, bad = tangled(knots.current!)
    if (escape.phase !== 'play') fall.current += step
    // Tout tombe, chaque corde un peu après la précédente
    const drop = (i: number) => (Math.max(0, fall.current - 90 - i * 40) / 1000) ** 2 * 700
    stampOn(ctx, barn(), 0, 0)
    ropes.forEach(([a, b], i) => {
      const y = drop(i), path = line({ x: points[a]!.x, y: points[a]!.y + y }, { x: points[b]!.x, y: points[b]!.y + y })
      ropeOn(ctx, path, bad.has(i) ? 'red' : 'rope')
    })
    points.forEach((p, i) => {
      if (picked.current === i && now % 600 < 400) dot(ctx, p.x, p.y, 21, tone('gold', 0))
      stampOn(ctx, knob(held.current?.i === i || picked.current === i), p.x - 8, p.y - 8 + drop(i))
    })
  })

  useKeys((e) => {
    if (escape.phase !== 'play') return false
    const arrow = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key], { points } = knots.current!
    if (e.key === 'Tab') picked.current = (picked.current + (e.shiftKey ? points.length - 1 : 1)) % points.length
    else if (arrow && picked.current >= 0) {
      const p = points[picked.current]!
      knots.current = moveKnot(knots.current!, picked.current, { x: p.x + arrow[0]!, y: p.y + arrow[1]! })
      refresh()
    } else return false
    return true
  }, (e) => { if (e.key.startsWith('Arrow') && picked.current >= 0 && escape.phase === 'play') settle() })

  return (
    <BoardCanvas
      ref={canvas}
      width={width}
      label={t('escape.knots.hint')}
      status={left === 0 && escape.phase !== 'play' ? t('escape.opened') : t('escape.knots.left', { count: left })}
      className="cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        if (escape.phase !== 'play' || held.current) return
        const at = onBoard(e.currentTarget, e), near = knots.current!.points.map((p, i) => ({ i, d: Math.hypot(p.x - at.x, p.y - at.y) })).sort((a, b) => a.d - b.d)[0]!
        if (near.d > REACH) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const p = knots.current!.points[near.i]!
        picked.current = -1
        held.current = { i: near.i, dx: p.x - at.x, dy: p.y - at.y }
      }}
      onPointerMove={(e) => {
        if (!held.current) return
        const at = onBoard(e.currentTarget, e)
        knots.current = moveKnot(knots.current!, held.current.i, { x: at.x + held.current.dx, y: at.y + held.current.dy })
        refresh()
      }}
      onPointerUp={() => held.current && settle()}
      onPointerCancel={() => held.current && settle()}
    />
  )
}
