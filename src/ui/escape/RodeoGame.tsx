import { useRef, useState } from 'react'
import { play } from '../../audio/sound'
import { getSprite } from '../../assets/sprites'
import { INK } from '../../assets/sprites/canvas'
import { original } from '../../assets/sprites/PixelSprite'
import { tone } from '../../assets/sprites/sheet'
import { heldOn, RODEO, rideOn, saddleUp, thrown, type Ride } from '../../core/escape/rodeo'
import { t } from '../../i18n'
import { FALLEN_MS, useRodeo, type Rodeo } from '../../store/rodeoStore'
import { BOARD_W, stampOn } from './paint'
import { corral, cowboy, GROUND, RIDER, SEAT } from './rodeoArt'
import { BoardCanvas } from './BoardCanvas'
import { onBoard, useBoard, useKeys } from './useBoard'

type Side = -1 | 0 | 1
/** Billy penche jusque-là avant de tomber (radians). */
const TILT = 1.15
const BUCK_MS = 380
const GAUGE = { x: 28, y: 7, w: BOARD_W - 56, h: 8 } as const
const ARROW = ['.......kk', '.....kkck', '...kkccck', '.kkcccccd', 'kcccccccd', '.kkcccccd', '...kkcccd', '.....kkcd', '.......kk']
const LEFT_KEYS = ['ArrowLeft', 'KeyA'], RIGHT_KEYS = ['ArrowRight', 'KeyD']
/** Qui se penche où : sur la moitié gauche ou droite de la planche. */
const sideAt = (x: number): Side => (x < BOARD_W / 2 ? -1 : 1)

/** Le rodéo : tenir huit secondes en se penchant du côté opposé à la chute. */
export function RodeoGame({ rodeo, width }: { rodeo: Rodeo; width: number }) {
  const ride = useRef<Ride>(saddleUp(Math.random, rodeo.falls))
  const pull = useRef<Side>(0), after = useRef(0), phase = useRef(rodeo.phase)
  const [left, setLeft] = useState(RODEO.ms / 1000)
  if (phase.current !== rodeo.phase) {
    phase.current = rodeo.phase
    after.current = 0
    if (rodeo.phase === 'ready') {
      ride.current = saddleUp(Math.random, rodeo.falls)
      pull.current = 0
    }
  }
  /** Le premier appui lâche la bête, sans pousser Billy. */
  const press = (side: Side) => {
    if (rodeo.phase === 'ready') {
      setLeft(RODEO.ms / 1000)
      play('spurs')
      useRodeo.getState().go()
    } else if (rodeo.phase === 'ride') pull.current = side
  }

  const canvas = useBoard((ctx, step, now) => {
    if (rodeo.phase === 'ride') {
      const before = ride.current.ms
      ride.current = rideOn(ride.current, step, pull.current)
      if (ride.current.bucks.some((b) => b.atMs >= before && b.atMs < ride.current.ms)) play('stomp')
      setLeft(Math.ceil((RODEO.ms - ride.current.ms) / 1000))
      if (thrown(ride.current)) useRodeo.getState().fall()
      else if (heldOn(ride.current)) useRodeo.getState().hold()
    }
    after.current += step
    const { lean, ms, bucks } = ride.current
    // La ruade : elle s'accroupit un instant, puis saute du côté où elle envoie Billy
    const buck = rodeo.phase === 'ride' ? bucks.find((b) => ms > b.atMs - RODEO.warnMs && ms < b.atMs + BUCK_MS) : undefined
    const k = buck ? (ms - buck.atMs) / BUCK_MS : 0, jump = k > 0 ? Math.sin(k * Math.PI) : 0
    const hop = buck && k <= 0 ? 2 : -Math.round(jump * 11), rock = buck ? Math.sign(buck.push) * (jump * 0.2 - (k < 0 ? 0.05 : 0)) : 0

    stampOn(ctx, corral(), 0, 0)
    const beast = getSprite(`companion.${rodeo.id}`), [sx, sy, sink = 0] = SEAT[rodeo.id] ?? [beast.width / 2, 6]
    const x = Math.round(BOARD_W / 2), feet = GROUND + sink, y = feet - (beast.height - sy) + hop
    ctx.fillStyle = 'rgba(58, 24, 32, 0.4)'
    if (!sink) ctx.fillRect(x - sx + 4, GROUND - 2, beast.width - 8, 4)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rock)
    ctx.drawImage(original(beast), -sx, -sy)
    ctx.restore()

    // Billy : en selle, ou à terre
    ctx.save()
    if (rodeo.phase === 'fallen') {
      const side = Math.sign(lean) || 1, f = Math.min(1, after.current / 520), up = Math.sin(f * Math.PI) * 26
      ctx.translate(x + side * (8 + f * 44), y + (GROUND - 4 - y) * f * f - up)
      ctx.rotate(side * (TILT + f * (Math.PI * 1.5 - TILT)))
      if (after.current > FALLEN_MS - 260) ctx.globalAlpha = Math.max(0, (FALLEN_MS - after.current) / 260)
    } else {
      const cheer = rodeo.phase === 'held' ? Math.abs(Math.sin(now / 110)) * 3 : 0
      ctx.translate(x, y + 2 - cheer)
      ctx.rotate(rodeo.phase === 'ride' ? lean * TILT : 0)
    }
    ctx.drawImage(original(cowboy()), -RIDER.x, -RIDER.y)
    ctx.restore()

    // Balancier : l'aiguille dit où il en est
    const { x: gx, y: gy, w, h } = GAUGE, red = Math.round(w * 0.17)
    ctx.fillStyle = INK
    ctx.fillRect(gx - 1, gy - 1, w + 2, h + 2)
    ctx.fillStyle = tone('red', 1)
    ctx.fillRect(gx, gy, w, h)
    ctx.fillStyle = tone('gold', 1)
    ctx.fillRect(gx + red, gy, w - red * 2, h)
    ctx.fillStyle = tone('green', 0)
    ctx.fillRect(gx + red * 2, gy, w - red * 4, h)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.fillRect(gx, gy, w, 2)
    const needle = Math.round(gx + w / 2 + (lean * (w - 4)) / 2)
    ctx.fillStyle = INK
    ctx.fillRect(needle - 3, gy - 3, 7, h + 6)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(needle - 2, gy - 2, 5, h + 4)
    // Le temps déjà tenu
    ctx.fillStyle = INK
    ctx.fillRect(gx - 1, gy + h + 4, w + 2, 5)
    ctx.fillStyle = tone('gold', 0)
    ctx.fillRect(gx, gy + h + 5, Math.round((w * ms) / RODEO.ms), 3)
    // Où appuyer
    if (rodeo.phase === 'ready' || rodeo.phase === 'ride') for (const side of [-1, 1] as const) {
      const on = pull.current === side || (rodeo.phase === 'ready' && now % 900 < 450)
      ARROW.forEach((row, j) => [...row].forEach((c, i) => {
        if (c === '.') return
        ctx.fillStyle = c === 'k' ? INK : on ? (c === 'c' ? tone('gold', 0) : tone('gold', 1)) : c === 'c' ? tone('paper', 1) : tone('paper', 2)
        const px = 6 + i * 2
        ctx.fillRect(side < 0 ? px : BOARD_W - px - 2, 62 + j * 2, 2, 2)
      }))
    }
  })
  const held = useRef(new Set<string>())
  const aim = () => { const last = [...held.current].pop(); return (last === undefined ? 0 : LEFT_KEYS.includes(last) ? -1 : 1) as Side }
  useKeys((e) => {
    if (![...LEFT_KEYS, ...RIGHT_KEYS].includes(e.code)) return false
    if (!e.repeat) {
      held.current.add(e.code)
      press(aim())
    }
    return true
  }, (e) => { if (held.current.delete(e.code)) pull.current = aim() })
  return (
    <BoardCanvas
      ref={canvas}
      width={width}
      label={t('rodeo.hint')}
      status={rodeo.phase === 'ride' ? t('rodeo.left', { count: Math.max(1, left) }) : t(`rodeo.${rodeo.phase === 'ready' ? 'ready' : rodeo.phase === 'fallen' ? 'fallen' : 'held'}`)}
      className="cursor-pointer"
      onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); press(sideAt(onBoard(e.currentTarget, e).x)) }}
      onPointerMove={(e) => { if (pull.current !== 0 && e.currentTarget.hasPointerCapture(e.pointerId)) pull.current = sideAt(onBoard(e.currentTarget, e).x) }}
      onPointerUp={() => { pull.current = 0 }}
      onPointerCancel={() => { pull.current = 0 }}
    />
  )
}
