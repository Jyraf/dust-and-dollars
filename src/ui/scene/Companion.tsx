import { memo, useEffect, useRef, useState } from 'react'
import { getSprite, isMissing, Sprite } from '../../assets/sprites'
import { H } from '../../assets/street/scene'
import { companionAt, type CompanionDef, type CompanionMove } from '../../content/companions'
import { companionInterval, companionLevel, companionSlot, companionWait } from '../../core/engine/companions'
import { companionSpeed, companionStage, workingCompanions } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { isNight, useGame } from '../../store/gameStore'
import { reducedMotion } from '../effects/motion'
import { ATTACK_MS, attackMs, IMPACT, shouldAttack } from './attack'
import { at, stageBox, u } from './stage'

/** Place des compagnons, à gauche de Billy : milieu et pieds, en pixels de la scène. La girafe se tient derrière le cheval. */
const HOME = { x: 158, y: H - 10 }
/** Le second compagnon, un peu en retrait. */
const SECOND_HOME = { x: 112, y: H - 22 }
/** Le grizzly est large : un pas de côté, pour ne pas cacher Billy. */
const GRIZZLY_HOME = { x: 138, y: H - 14 }
const GIRAFFE_HOME = { x: 176, y: H - 52 }
/** Où est le bandit, au milieu du corps. */
const TARGET = { x: 300, y: H - 72 }

/** Ensuite, l'opossum fait le mort. */
const AFTER_MS = 900

/** Trajets, en pixels de la scène depuis la place du compagnon : `dx`, `dy` mènent au bandit. */
function path(move: CompanionMove, dx: number, dy: number, px: number): Keyframe[] {
  const go = (x: number, y: number, more = '') => `translate(${x * px}px, ${y * px}px) ${more}`
  switch (move) {
    case 'roll':
      return [{ transform: go(0, 0) }, { transform: go(dx, dy, 'rotate(720deg)'), offset: IMPACT }, { transform: go(dx * 0.5, dy - 26, 'rotate(460deg)'), offset: 0.7 }, { transform: go(0, 0, 'rotate(0deg)') }]
    case 'dash':
      return [{ transform: go(0, 0) }, { transform: go(dx, dy), offset: IMPACT }, { transform: go(dx, dy, 'scaleX(-1)'), offset: IMPACT + 0.01 }, { transform: go(0, 0, 'scaleX(-1)') }]
    case 'charge':
      return [{ transform: go(0, 0) }, { transform: go(-8, 0), offset: 0.12 }, { transform: go(dx, dy), offset: IMPACT }, { transform: go(dx + 26, dy), offset: 0.55 }, { transform: go(0, 0) }]
    case 'leap':
      return [{ transform: go(0, 0) }, { transform: go(dx * 0.55, dy - 34, 'rotate(-14deg)'), offset: IMPACT * 0.6 }, { transform: go(dx, dy, 'rotate(12deg)'), offset: IMPACT }, { transform: go(dx * 0.4, dy * 0.4 - 16), offset: 0.75 }, { transform: go(0, 0) }]
    case 'dive':
      return [{ transform: go(0, 0) }, { transform: go(dx * 0.5, dy - 46, 'rotate(-20deg)'), offset: IMPACT * 0.55 }, { transform: go(dx, dy - 16, 'rotate(24deg)'), offset: IMPACT }, { transform: go(dx * 0.6, dy - 50, 'scaleX(-1)'), offset: 0.7 }, { transform: go(0, 0, 'scaleX(-1)') }]
    case 'bonk':
      return [{ transform: go(0, 0, 'rotate(-4deg)') }, { transform: go(dx, 10, 'rotate(9deg)'), offset: IMPACT }, { transform: go(dx, 6, 'rotate(3deg)'), offset: 0.65 }, { transform: go(0, 0) }]
    case 'drop':
      return [{ transform: go(0, 0) }, { transform: go(dx, dy - 64), offset: 0.3 }, { transform: go(dx, dy - 72), offset: IMPACT }, { transform: go(dx * 0.6, dy - 66, 'scaleX(-1)'), offset: 0.65 }, { transform: go(0, 0, 'scaleX(-1)') }]
    case 'spray':
      return [{ transform: go(0, 0) }, { transform: go(6, 0, 'rotate(5deg)'), offset: 0.15 }, { transform: go(-3, 0, 'rotate(-4deg)'), offset: 0.3 }, { transform: go(0, 0) }]
    case 'egg':
      return [{ transform: go(0, 0) }, { transform: go(-4, 1, 'rotate(-10deg)'), offset: 0.1 }, { transform: go(4, -9, 'rotate(8deg)'), offset: 0.25 }, { transform: go(0, 0) }]
    // Demi-tour au dernier moment, et ruade
    case 'kick':
      return [{ transform: go(0, 0) }, { transform: go(dx - 14, dy + 4), offset: IMPACT * 0.6 }, { transform: go(dx - 10, dy + 2, 'rotate(5deg)'), offset: IMPACT }, { transform: go(dx - 14, dy + 4), offset: 0.6 }, { transform: go(0, 0) }]
    // Rentrée dans sa carapace, elle glisse, cogne et revient en tournant
    case 'slide':
      return [{ transform: go(0, 0) }, { transform: go(6, 0, 'scaleX(0.3)'), offset: 0.08 }, { transform: go(dx * 0.6, dy + 6, 'scaleX(-1)'), offset: IMPACT * 0.7 }, { transform: go(dx, dy, 'scaleX(1)'), offset: IMPACT }, { transform: go(dx * 0.5, dy - 14, 'rotate(-180deg)'), offset: 0.68 }, { transform: go(0, 0, 'rotate(-360deg)') }]
    // Il recule, se détend d'un coup, mord et se retire
    case 'strike':
      return [{ transform: go(0, 0) }, { transform: go(-7, 0), offset: 0.18 }, { transform: go(dx - 22, dy + 2), offset: IMPACT }, { transform: go(dx - 22, dy + 2), offset: 0.52 }, { transform: go(0, 0) }]
    case 'log':
      return [{ transform: go(0, 0) }, { transform: go(-5, 0, 'rotate(-9deg)'), offset: 0.1 }, { transform: go(4, -3, 'rotate(8deg)'), offset: 0.22 }, { transform: go(0, 0) }]
    // Il se lève, avance, et la patte tombe
    case 'maul':
      return [{ transform: go(0, 0, 'rotate(-7deg)') }, { transform: go(dx - 26, dy - 8, 'rotate(-12deg)'), offset: IMPACT * 0.8 }, { transform: go(dx - 12, dy, 'rotate(15deg)'), offset: IMPACT }, { transform: go(dx - 14, dy, 'rotate(8deg)'), offset: 0.6 }, { transform: go(0, 0) }]
    case 'gun':
      return [{ transform: go(0, 0) }, { transform: go(0, 0), offset: IMPACT }, { transform: go(-5, 0, 'rotate(-5deg)'), offset: IMPACT + 0.08 }, { transform: go(0, 0) }]
  }
}

/** Trajet de ce qu'il lance, depuis le milieu du compagnon : enclume, nuage, bûche ou œuf. */
function shotPath(move: CompanionMove, dx: number, dy: number, px: number): Keyframe[] {
  const go = (x: number, y: number, more = '') => `translate(-50%, -50%) translate(${x * px}px, ${y * px}px) ${more}`
  if (move === 'drop')
    return [{ transform: go(2, 24), opacity: 1 }, { transform: go(dx + 2, dy - 40), opacity: 1, offset: 0.3 }, { transform: go(dx + 2, dy - 26), opacity: 1, offset: IMPACT }, { transform: go(dx - 14, dy + 26, 'rotate(-70deg)'), opacity: 1, offset: 0.7 }, { transform: go(dx - 16, dy + 28, 'rotate(-90deg)'), opacity: 0 }]
  if (move === 'spray')
    return [{ transform: go(16, -8, 'scale(0.3)'), opacity: 0 }, { transform: go(20, -8, 'scale(0.5)'), opacity: 1, offset: 0.12 }, { transform: go(dx, dy - 6, 'scale(1.3)'), opacity: 0.95, offset: IMPACT }, { transform: go(dx + 10, dy - 16, 'scale(1.7)'), opacity: 0 }]
  if (move === 'log')
    return [{ transform: go(8, -4), opacity: 0 }, { transform: go(12, -12, 'rotate(-20deg)'), opacity: 1, offset: 0.14 }, { transform: go(dx * 0.55, dy - 44, 'rotate(200deg)'), opacity: 1, offset: 0.28 }, { transform: go(dx, dy - 20, 'rotate(400deg)'), opacity: 1, offset: IMPACT }, { transform: go(dx - 16, dy + 16, 'rotate(330deg)'), opacity: 1, offset: 0.62 }, { transform: go(dx - 40, dy + 18, 'rotate(180deg)'), opacity: 0 }]
  return [{ transform: go(6, -4), opacity: 0 }, { transform: go(8, -8), opacity: 1, offset: 0.14 }, { transform: go(dx * 0.55, dy - 40, 'rotate(300deg)'), opacity: 1, offset: 0.3 }, { transform: go(dx, dy - 14, 'rotate(620deg)'), opacity: 1, offset: IMPACT }, { transform: go(dx - 10, dy - 40, 'rotate(800deg)'), opacity: 0, offset: 0.62 }, { transform: go(dx - 10, dy - 40), opacity: 0 }]
}

type Pose = '' | '.attack' | '.after'
const OTHERS = ['.attack', '.after', '.night', '.shot'] as const

/** Les compagnons au travail (GDD §6.7). Chacun s'élance un peu avant son tir, pour toucher quand le bandit tombe. */
export const Companion = memo(function Companion({ layer }: { /** `back` : derrière le cheval (la girafe) ; `front` : devant. */ layer: 'back' | 'front' }) {
  // Une chaîne, pour ne redessiner que quand l'équipe change
  const team = useGame((s) => workingCompanions(s.game).map((def) => def.id).join())
  const ids = team ? team.split(',') : []
  const beside = ids.filter((id) => id !== 'giraffe')
  // Le second d'abord : il est plus loin, l'autre passe devant.
  return ids.map((id, slot) => (id === 'giraffe') === (layer === 'back') && <Trained key={id} id={id} slot={slot} home={id === 'giraffe' ? GIRAFFE_HOME : beside.indexOf(id) ? SECOND_HOME : id === 'grizzly' ? GRIZZLY_HOME : HOME} />).reverse()
})

/** Son talent, donc son rythme, dépend de son étape. */
function Trained({ id, ...rest }: { id: string; slot: number; home: { x: number; y: number } }) {
  const def = useGame((s) => companionAt(id, companionStage(s.game, id)))
  return def && <Working def={def} {...rest} />
}

function Working({ def, slot, home }: { def: CompanionDef; slot: number; home: { x: number; y: number } }) {
  const night = useGame((s) => isNight(s.game))
  // En temps réel : le debug accélère le jeu, pas les gestes.
  const interval = useGame((s) => companionInterval(def, companionLevel(s.game), isNight(s.game), companionSpeed(s.game)) / s.speed)
  const total = attackMs(interval)
  const near = useGame((s) => !s.eventsPaused && companionWait(s.game, isNight(s.game), slot) / s.speed <= total * IMPACT)
  const shots = useGame((s) => companionSlot(s.game, slot).shots)
  const seen = useRef(shots)
  const startedAt = useRef(-Infinity)
  /** Numéro du tir pour lequel il s'est élancé. */
  const aimedAt = useRef(-1)
  const body = useRef<HTMLDivElement>(null)
  const thrown = useRef<HTMLDivElement>(null)
  const missile = `companion.${def.id}.shot`
  /** Dans sa tenue de mythe, le cas échéant. */
  const look = useGame((s) => companionStage(s.game, def.id) > 0) ? `companion.${def.id}.mythic` : `companion.${def.id}`
  const [pose, setPose] = useState<Pose>('')
  // Ses autres poses se dessinent d'avance, une à une : pas d'à-coup au premier tir
  const [ready, setReady] = useState(0)
  useEffect(() => {
    if (ready >= OTHERS.length) return
    const timer = window.setTimeout(() => setReady(ready + 1), 150)
    return () => window.clearTimeout(timer)
  }, [ready])
  const timers = useRef<number[]>([])

  const giant = def.id === 'giraffe'
  const bare = getSprite(`companion.${def.id}`), rest = getSprite(look)

  useEffect(() => {
    const fired = shots !== seen.current
    seen.current = shots
    if (!shouldAttack({ near, fired, announced: aimedAt.current === shots, sinceLastMs: performance.now() - startedAt.current, totalMs: total })) return
    aimedAt.current = near ? shots + 1 : shots
    startedAt.current = performance.now()
    timers.current.forEach(window.clearTimeout)
    setPose('.attack')
    const after = !isMissing(`${look}.after`) && interval > ATTACK_MS + AFTER_MS + 300
    timers.current = [window.setTimeout(() => setPose(after ? '.after' : ''), total)]
    if (after) timers.current.push(window.setTimeout(() => setPose(''), total + AFTER_MS))
    const el = body.current
    if (!el || reducedMotion()) return
    const { px } = stageBox
    // La tête de la girafe porte loin devant ses pattes.
    const dx = giant ? 26 : TARGET.x - home.x - (def.move === 'charge' ? 20 : 8)
    const dy = def.move === 'charge' ? -30 : TARGET.y + bare.height / 2 - home.y
    el.animate(path(def.move, dx, dy, px), { duration: total, easing: 'linear' })
    thrown.current?.animate(shotPath(def.move, dx, dy, px), { duration: total, easing: 'linear' })
  }, [near, shots])
  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  // La nuit, le coyote chante entre deux bonds.
  const howling = pose === '' && night && !isMissing(`${look}.night`)
  const id = `${look}${howling ? '.night' : pose}`
  const canvas = getSprite(id)
  return (
    <div className="pointer-events-none absolute" style={at(home.x - rest.width / 2, home.y - rest.height, rest.width)} role="img" aria-label={t(`companions.${def.id}.name`)}>
      <span className="absolute bottom-[-3px] left-[6%] h-[8px] w-[88%] rounded-[50%] bg-[#3a1820]/45" />
      <div ref={body} className={`relative ${giant ? 'origin-bottom' : 'origin-center'}`} style={{ height: u(rest.height) }}>
        <div className={`absolute bottom-0 ${pose === '' ? 'fx-breathe' : ''}`} style={{ width: u(canvas.width), left: giant ? 0 : u((rest.width - canvas.width) / 2) }}>
          <Sprite id={id} className="w-full" />
          {pose === '.attack' && def.move === 'gun' && <span aria-hidden className="fx-muzzle absolute left-[50%] top-[1%] w-[24%]" style={{ animationDelay: `${total * IMPACT}ms`, animationFillMode: 'both' }} />}
        </div>
      </div>
      <div aria-hidden className="invisible absolute inset-0 overflow-hidden">
        {OTHERS.slice(0, ready).map((other) => (other === '.shot' ? missile : `${look}${other}`)).filter((other) => !isMissing(other)).map((other) => <Sprite key={other} id={other} className="absolute inset-0 w-full" />)}
      </div>
      {!isMissing(missile) && (
        <div ref={thrown} aria-hidden className="absolute left-1/2 top-1/2 opacity-0" style={{ width: u(getSprite(missile).width) }}>
          <Sprite id={missile} className="w-full" />
        </div>
      )}
    </div>
  )
}
