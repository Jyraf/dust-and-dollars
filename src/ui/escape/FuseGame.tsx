import { useMemo, useRef, useState } from 'react'
import { play } from '../../audio/sound'
import { hash, INK } from '../../assets/sprites/canvas'
import { tone } from '../../assets/sprites/sheet'
import { burnMs, chargeSwaps, FUSE, laneOf, liveFuse, tangle, type Tangle } from '../../core/escape/fuse'
import type { Point } from '../../core/escape/knots'
import { t } from '../../i18n'
import { useEscape, type Escape } from '../../store/escapeStore'
import { BOARD_H, BOARD_W, cutter, dot, FUSE_AT, fuseEnd, laneY, line, mineFloor, ropeOn, stampOn } from './paint'
import { BoardCanvas } from './BoardCanvas'
import { onBoard, useBoard, useKeys } from './useBoard'

/** La mèche commune : elle part de la droite, longe le bas, et remonte jusqu'aux trois autres. */
const SLOW: Point[] = [...line({ x: BOARD_W - 6, y: BOARD_H - 7 }, { x: 5, y: BOARD_H - 7 }), ...line({ x: 5, y: BOARD_H - 8 }, { x: 5, y: laneY(0) })]
/** Le temps de voir tomber la bonne mèche avant la charge suivante. */
const NEXT_MS = 900

/** Tracé de la mèche partie de la ligne `start` : elle change de ligne en douceur à chaque croisement. */
function pathOf(web: Tangle, start: number): Point[] {
  const lanes = laneOf(web, start), columns = web.swaps.length, w = (FUSE_AT.right - FUSE_AT.left) / columns
  return lanes.slice(0, -1).flatMap((lane, c) => {
    const [y0, y1] = [laneY(lane), laneY(lanes[c + 1]!)], steps = Math.round(Math.max(w, Math.abs(y1 - y0) * 1.3))
    return Array.from({ length: steps }, (_, i) => { const k = i / steps; return { x: FUSE_AT.left + (c + k) * w, y: y0 + (y1 - y0) * k * k * (3 - 2 * k) } })
  })
}

/** La mèche : suivre des yeux celle de la dynamite, et la couper avant que le feu arrive. */
export function FuseGame({ escape, width }: { escape: Escape; width: number }) {
  // Nouveau sac de nœuds à chaque charge et après chaque explosion.
  const round = `${escape.charge}/${escape.slips}`
  const web = useMemo(() => {
    const drawn = tangle(Math.random, chargeSwaps(escape.charge, escape.slips))
    return { ...drawn, live: liveFuse(drawn), paths: Array.from({ length: FUSE.lanes }, (_, i) => pathOf(drawn, i)) }
  }, [round])
  const burnt = useRef(0), playing = useRef(round)
  if (playing.current !== round) [playing.current, burnt.current] = [round, 0]
  const [cut, setCut] = useState<{ round: string; lane: number } | null>(null)
  const done = cut?.round === round ? cut.lane : -1
  const fall = useRef(0), since = useRef(0)
  const [over, setOver] = useState(-1)

  const snip = (lane: number) => {
    if (escape.phase !== 'play' || done >= 0) return
    play('snip')
    if (lane !== web.live) return useEscape.getState().boom()
    fall.current = 0
    setCut({ round, lane })
    if (escape.charge + 1 >= FUSE.charges.length) useEscape.getState().free()
    else window.setTimeout(() => { if (useEscape.getState().escape?.phase === 'play') useEscape.getState().nextCharge() }, NEXT_MS)
  }

  const canvas = useBoard((ctx, step, now) => {
    const total = burnMs(escape.slips)
    if (escape.phase === 'play' && done < 0) {
      burnt.current += step
      if (burnt.current >= total) useEscape.getState().boom()
    }
    if (done >= 0) fall.current += step
    since.current = escape.phase === 'boom' ? since.current + step : 0
    const shake = since.current > 0 && since.current < 500 ? Math.round(Math.sin(now / 14) * 3) : 0
    ctx.save()
    ctx.translate(shake, 0)
    stampOn(ctx, mineFloor(), 0, 0)
    // Mèche lente : ce qui a brûlé noircit
    const at = Math.min(SLOW.length - 1, Math.floor((burnt.current / total) * SLOW.length))
    ropeOn(ctx, SLOW, 'suede', at)
    for (let i = 0; i < at; i += 2) dot(ctx, SLOW[i]!.x, SLOW[i]!.y, 2, '#2e1a14')

    const drop = (fall.current / 1000) ** 2 * 260
    web.paths.forEach((path, i) => {
      const lane = laneY(i), lead = line({ x: 8, y: lane }, { x: FUSE_AT.left, y: lane })
      ropeOn(ctx, i === done ? [...lead, ...path].map((p) => ({ x: p.x, y: p.y + drop })) : [...lead, ...path], 'rope')
    })
    // Aux croisements, celle du dessus repasse devant.
    if (done < 0) web.swaps.forEach(({ at: top, over: which }, c) => {
      const w = (FUSE_AT.right - FUSE_AT.left) / web.swaps.length, x0 = FUSE_AT.left + c * w
      const path = web.paths[web.paths.findIndex((_, i) => laneOf(web, i)[c] === top + which)]!
      const from = path.findIndex((p) => p.x >= x0 + w * 0.3), to = path.findIndex((p) => p.x >= x0 + w * 0.7)
      const middle = path.slice(from, to)
      for (const p of middle) dot(ctx, p.x, p.y, 6, INK)
      ropeOn(ctx, path, 'rope', from, from)
      for (let i = Math.max(0, from - 4); i < Math.min(path.length, to + 4); i++) dot(ctx, path[i]!.x, path[i]!.y, 4, tone('rope', i % 5 < 2 ? 2 : 1))
      for (let i = Math.max(0, from - 4); i < Math.min(path.length, to + 4); i++) if (i % 5 === 3) dot(ctx, path[i]!.x - 0.5, path[i]!.y - 0.5, 2, tone('rope', 0))
    })
    for (let lane = 0; lane < FUSE.lanes; lane++) {
      stampOn(ctx, fuseEnd(lane, web.goal), FUSE_AT.right, laneY(lane) - 13)
      if (lane !== done) stampOn(ctx, cutter(lane, lane === over), 4, laneY(lane) - 11)
    }
    if (escape.phase === 'play' && done < 0) {
      const { x, y } = SLOW[at]!
      dot(ctx, x, y, 9, tone('orange', 1))
      dot(ctx, x, y, 5, tone('gold', 0))
      for (let i = 0; i < 4; i++) { const a = hash(i, now >> 6) * 6.3, r = 5 + hash(i, now >> 6, 3) * 5; dot(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 2, i % 2 ? '#fff3c4' : tone('orange', 0)) }
    }
    // Explosion : flash, puis une grosse fumée noire
    if (since.current > 0) {
      const k = since.current / 1000
      for (let i = 0; i < 26; i++) {
        const a = hash(i, 1) * 6.3, r = (20 + hash(i, 2) * 80) * Math.min(1, k * 3), size = Math.round((14 + hash(i, 3) * 26) * Math.max(0, Math.min(1, 2.6 - k * 1.5)))
        if (size > 1) dot(ctx, FUSE_AT.right - 50 + Math.cos(a) * r, laneY(web.goal) + Math.sin(a) * r * 0.8 - k * 18, size, k < 0.18 ? '#fff3c4' : i % 5 === 0 && k < 0.6 ? tone('orange', 1) : ['#2a2430', '#3a3440', '#1a161e'][i % 3]!)
      }
    }
    ctx.restore()
  })
  useKeys((e) => {
    const lane = ['1', '2', '3'].indexOf(e.key)
    if (lane < 0 || e.repeat) return false
    snip(lane)
    return true
  })
  /** Ligne visée : seulement près des ciseaux, pour qu'un doigt posé ailleurs ne coupe rien. */
  const laneAt = ({ x, y }: Point) => (x > 42 ? -1 : [0, 1, 2].find((lane) => Math.abs(y - laneY(lane)) <= 15) ?? -1)
  return (
    <BoardCanvas
      ref={canvas}
      width={width}
      label={t('escape.fuse.hint')}
      status={t('escape.fuse.charge', { n: escape.charge + 1, total: FUSE.charges.length })}
      className={over >= 0 ? 'cursor-pointer' : ''}
      onPointerMove={(e) => setOver(e.pointerType === 'mouse' ? laneAt(onBoard(e.currentTarget, e)) : -1)}
      onPointerDown={(e) => { const lane = laneAt(onBoard(e.currentTarget, e)); if (e.button === 0 && lane >= 0) snip(lane) }}
    />
  )
}
