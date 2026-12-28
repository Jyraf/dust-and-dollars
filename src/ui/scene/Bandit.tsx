import { useEffect, type CSSProperties } from 'react'
import { BANDIT_POSES, getBandit } from '../../assets/sprites'
import type { Canvas } from '../../assets/sprites/canvas'
import { PixelCanvas } from '../../assets/sprites/PixelSprite'
import { hash } from '../../assets/sprites/canvas'
import { Pose, useBeats, useReady, type Beat } from './Poses'
import { u } from './stage'
import { useLite } from '../../store/lite'

export interface BanditLook { type: string; first: number; nick: number; golden: boolean }

const [REST, DIP, BLINK, AIM, FIDGET] = [0, 1, 2, 3, 4] as const
/** Ce qu'il fait en attendant de se faire tirer dessus : respirer, cligner, braquer Billy, tripoter son butin. */
const HABITS: readonly (readonly Beat[])[] = [
  [[REST, 620], [DIP, 560]],
  [[REST, 380], [BLINK, 100], [REST, 240], [DIP, 560]],
  [[AIM, 160], [REST, 90], [AIM, 520], [BLINK, 90], [REST, 260], [DIP, 480]],
  [[FIDGET, 130], [REST, 120], [FIDGET, 130], [REST, 120], [FIDGET, 130], [REST, 300], [DIP, 520]],
]
/** Façons d'arriver : en courant, d'un saut, ou en se relevant d'un bond. */
const ENTRANCES = ['fx-in-run', 'fx-in-hop', 'fx-in-pop'] as const

/** Le bandit debout. Il est en place dès la première image : on peut l'abattre tout de suite. `turn` : numéro d'arrivée. */
export function Bandit({ look, turn }: { look: BanditLook; turn: number }) {
  const { type, first, nick, golden } = look
  const lite = useLite()
  // Il attend un instant avant de bouger. S'il survit jusque-là, sa version tête nue se prépare pour sa chute.
  const ready = useReady(1, `${type}${first}${nick}${golden}`, 320) > 0
  useEffect(() => { if (ready && !lite) getBandit(type, first, nick, golden, 'hat') }, [ready, lite])
  const pose = useBeats(() => HABITS[Math.floor(Math.random() * HABITS.length)]!, '', !lite && ready)
  const rest = getBandit(type, first, nick, golden)
  return (
    <div className={`relative ${turn ? ENTRANCES[Math.floor(hash(turn, 5) * 3)] : ''}`}>
      {golden && <span aria-hidden className="fx-gleam absolute -inset-[30%] rounded-full" />}
      <Pose base={rest} canvas={pose ? getBandit(type, first, nick, golden, BANDIT_POSES[pose - 1]) : rest} />
      {golden && [[8, 12], [84, 30], [20, 58], [70, 76], [50, 2]].map(([x, y], i) => <span key={i} aria-hidden className="fx-twinkle absolute" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -0.31}s` }} />)}
    </div>
  )
}

/** Temps qu'il faut pour préparer un chapeau qui s'envole (ms). */
export const HAT_READY_MS = 450

export interface Fall { key: number; canvas: Canvas; /** Son chapeau, qui vole de son côté. */ hat?: Canvas; way: number }
/** Façons de tomber : en tournoyant, à la renverse, soufflé jusqu'au ciel, ou en toupie. */
const WAYS = ['fx-ko-spin', 'fx-ko-back', 'fx-ko-sky', 'fx-ko-top'] as const

/** La chute, choisie au hasard. Avec un chapeau seulement quand on en a le temps : en tir rapide, ce serait du travail pour rien. */
export function fallOf(key: number, { type, first, nick, golden }: BanditLook, unhurried: boolean, blown = false): Fall {
  const way = blown ? 2 : Math.floor(hash(key, 11) * WAYS.length)
  return unhurried ? { key, way, canvas: getBandit(type, first, nick, golden, 'bare'), hat: getBandit(type, first, nick, golden, 'hat') } : { key, way, canvas: getBandit(type, first, nick, golden) }
}

export function Fallen({ fall: { canvas, hat, way }, onDone }: { fall: Fall; onDone: () => void }) {
  return (
    <div className="pointer-events-none absolute bottom-0 left-1/2" style={{ width: u(canvas.width), marginLeft: u(-canvas.width / 2) }} aria-hidden>
      <div className={`fx-ko ${WAYS[way]}`} onAnimationEnd={onDone}><PixelCanvas canvas={canvas} className="w-full" /></div>
      {hat && <div className="fx-ko-hat absolute inset-x-0 bottom-0"><PixelCanvas canvas={hat} className="w-full" /></div>}
      {/* Poussière sous les bottes */}
      {[-1, 0, 1].map((i) => <span key={i} className="fx-scuff absolute bottom-0 left-1/2" style={{ '--dx': i * 13 + 4 } as CSSProperties} />)}
    </div>
  )
}
