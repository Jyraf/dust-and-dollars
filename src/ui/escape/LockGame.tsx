import { useRef, useState } from 'react'
import { play } from '../../audio/sound'
import { INK } from '../../assets/sprites/canvas'
import { tone } from '../../assets/sprites/sheet'
import { cutPin, LOCK_PINS, pinHeight, pinSet, pinSprung, type Pin } from '../../core/escape/lock'
import { createRng } from '../../core/rng'
import { t } from '../../i18n'
import { useEscape, type Escape } from '../../store/escapeStore'
import { dot, line, LOCK_AT, lockPlate, pinArt, PIN_H, stampOn } from './paint'
import { BoardCanvas } from './BoardCanvas'
import { useBoard, useKeys } from './useBoard'

const TRAVEL = LOCK_AT.bottom - LOCK_AT.top - PIN_H
/** Bord haut d'une goupille levée à `height`. */
const topOf = (height: number) => LOCK_AT.bottom - PIN_H - height * TRAVEL
const FLASH_MS = 350

/** La serrure : maintenir pour lever la goupille, lâcher quand son sommet est dans la zone dorée. */
export function LockGame({ escape, width }: { escape: Escape; width: number }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1e9))
  const [rank, setRank] = useState(0)
  const heights = useRef<number[]>(Array(LOCK_PINS).fill(0))
  /** Temps d'appui en cours ; null quand on ne tient rien. */
  const hold = useRef<number | null>(null)
  const missed = useRef(-Infinity)
  const at = useRef(0)
  at.current = rank
  // Même zone d'un essai à l'autre, en un peu plus large : on apprend de ses ratés.
  const pinOf = (i: number): Pin => cutPin(createRng(seed + i), i, useEscape.getState().escape?.slips ?? 0)

  const press = () => {
    if (escape.phase !== 'play' || hold.current !== null || at.current >= LOCK_PINS) return
    hold.current = 0
    play('pin')
  }
  const miss = () => {
    hold.current = null
    missed.current = performance.now()
    play('pinMiss')
    useEscape.getState().slip()
  }
  const release = () => {
    if (hold.current === null) return
    const i = at.current
    if (!pinSet(pinOf(i), heights.current[i]!)) {
      // À peine effleurée : rien de perdu.
      if (heights.current[i]! < 0.12) hold.current = null
      else miss()
      return
    }
    hold.current = null
    play('pinSet')
    setRank((at.current = i + 1))
    if (at.current === LOCK_PINS) useEscape.getState().free()
  }

  const canvas = useBoard((ctx, step, now) => {
    const i = at.current, h = heights.current
    if (hold.current !== null) {
      hold.current += step
      const pin = pinOf(i)
      h[i] = pinHeight(pin, hold.current)
      if (pinSprung(pin, hold.current)) miss()
    }
    for (let n = i; n < LOCK_PINS; n++) if (n !== i || hold.current === null) h[n] = Math.max(0, h[n]! - step / 160)
    const wrong = now - missed.current < FLASH_MS
    stampOn(ctx, lockPlate(), 0, 0)
    for (let n = 0; n < LOCK_PINS; n++) {
      const x = LOCK_AT.left + n * LOCK_AT.step, [low, high] = pinOf(n).zone, y0 = Math.round(topOf(high)), y1 = Math.round(topOf(low))
      if (n >= i) {
        // La zone à atteindre, plus vive pour la goupille en cours
        ctx.fillStyle = n === i ? tone('gold', 1) : tone('gold', 2)
        ctx.fillRect(x - 6, y0, 14, y1 - y0 + 1)
        if (n === i) {
          ctx.fillStyle = tone('gold', 0)
          ctx.fillRect(x - 6, y0, 14, 1)
          ctx.fillRect(x - 6, y1, 14, 1)
          for (const side of [-10, 11]) { dot(ctx, x + side, (y0 + y1) / 2, 4, INK); dot(ctx, x + side, (y0 + y1) / 2, 2, tone('gold', 0)) }
        }
      }
      stampOn(ctx, pinArt(n < i), x - 5, topOf(h[n]!) + (n === i && wrong ? Math.sin(now / 12) * 1.5 : 0))
      if (n === i) { ctx.fillStyle = wrong ? tone('red', 0) : '#ffffff'; ctx.fillRect(x - 4, Math.round(topOf(h[n]!)) + 1, 10, 2) }
    }
    // Le crochet, sous la goupille en cours
    const x = LOCK_AT.left + Math.min(i, LOCK_PINS - 1) * LOCK_AT.step + 1, tip = topOf(h[Math.min(i, LOCK_PINS - 1)]!) + PIN_H + 1
    const pick = i < LOCK_PINS ? [...line({ x: -4, y: 111 }, { x: x - 5, y: 108 }), ...line({ x: x - 5, y: 108 }, { x, y: Math.max(tip, 60) })] : line({ x: -4, y: 111 }, { x: 150, y: 108 })
    for (const p of pick) dot(ctx, p.x, p.y, 5, INK)
    for (const p of pick) dot(ctx, p.x, p.y, 3, tone('steel', 0))
  })
  useKeys((e) => {
    if (e.code !== 'Space') return false
    if (!e.repeat) press()
    return true
  }, (e) => { if (e.code === 'Space') release() })

  return (
    <BoardCanvas
      ref={canvas}
      width={width}
      label={t('escape.lock.hint')}
      status={rank === LOCK_PINS ? t('escape.opened') : t('escape.lock.left', { count: LOCK_PINS - rank })}
      className="cursor-pointer"
      onPointerDown={(e) => { if (e.button === 0 && e.isPrimary) { e.currentTarget.setPointerCapture(e.pointerId); press() } }}
      onPointerUp={release}
      onPointerCancel={release}
    />
  )
}
