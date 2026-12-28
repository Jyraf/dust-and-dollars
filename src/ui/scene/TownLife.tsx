import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { CHIMNEYS, flagsOf, PLACES } from '../../assets/street/buildings'
import { near } from '../../assets/street/scene'
import { BEASTS, beastStrip, emote, FLAG_FRAMES, flagStrip, note, WALKER, WALKERS, walkerPose, walkStrip, WALK_FRAMES, type BeastId, type EmoteId, type WalkerId } from '../../assets/street/walkers'
import { onBeat } from '../../store/beat'
import { useLite } from '../../store/lite'
import { useStill } from '../useReducedMotion'
import { Strip } from './Poses'
import { at, u } from './stage'
import { along, distance, doorsOf, nextDoor, pose, walkFrames, type Spot } from './walks'

const CROWD: readonly WalkerId[] = ['cowboy', 'shopper', 'boy', 'gentleman', 'lady', 'miner', 'girl', 'porter', 'player']
/** Mètres parcourus pendant un cycle de marche : le pied au sol ne doit pas glisser. */
const STRIDE = 1.55
const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** Ce que le vent et la musique animent : drapeaux, fumée des cheminées, notes du saloon. */
export const TownAir = memo(function TownAir({ tiers, dark }: { tiers: Record<string, number>; dark: boolean }) {
  const lite = useLite()
  const built = Object.keys(PLACES).filter((id) => (tiers[id] ?? 0) > 0)
  if (lite) return built.map((id) => <Flags key={id} id={id} tier={tiers[id]!} />)
  return (
    <div aria-hidden className="pointer-events-none">
      {built.map((id) => <Flags key={id} id={id} tier={tiers[id]!} />)}
      {Object.entries(CHIMNEYS).map(([id, [x, y, z]]) => (tiers[id] ?? 0) >= 3 && <Smoke key={id} spot={near(id, x, z, y)} />)}
      {(tiers.saloon ?? 0) > 0 && [0, 1, 2].slice(0, dark ? 3 : 1).map((i) => {
        const [x, y] = near('saloon', 0, -1.4, 2)
        return <span key={i} className="fx-note absolute" style={{ ...at(x - 3 + i * 5, y, 6), '--dx': [9, -11, 5][i], animationDelay: `${i * -1.8}s` } as CSSProperties}><PixelSprite canvas={note()} className="w-full" /></span>
      })}
    </div>
  )
})

/** Ceux qui vivent dans la rue sans rien rapporter (GDD §14.3) : passants, chien, poules. */
export const TownLife = memo(function TownLife({ tiers, dark, town, startled }: { tiers: Record<string, number>; dark: boolean; town: number; startled: number }) {
  const built = Object.keys(PLACES).filter((id) => (tiers[id] ?? 0) > 0)
  const lite = useLite()
  const count = Math.min(lite ? 2 : 7, Math.ceil(built.length * 0.75))
  const doors = useMemo(() => doorsOf(tiers), [tiers])
  const wagon = (tiers.prospector ?? 0) > 0
  // Une autre ville, une autre foule
  const crowd = CROWD.map((_, i) => CROWD[(i + town * 2) % CROWD.length]!).slice(0, count)
  const still = useStill()
  return (
    <div aria-hidden className="pointer-events-none">
      {/* Les plus proches passent devant les plus lointains */}
      {!still && (
        <div className="absolute inset-0 isolate">
          {crowd.map((id, i) => <Passerby key={id} id={id} rank={i} doors={doors} wagon={wagon} home={dark && i >= Math.ceil(count / 3)} dark={dark} startled={startled} />)}
          {!lite && built.length >= 2 && <Dog doors={doors} wagon={wagon} startled={startled} />}
          {!lite && (tiers.ranch ?? 0) > 0 && !dark && HENS.map((spot, i) => <Hen key={i} home={spot} startled={startled} />)}
        </div>
      )}
    </div>
  )
})

function Flags({ id, tier }: { id: string; tier: number }) {
  const lite = useLite()
  const flags = useMemo(() => flagsOf(id, tier).map(([x, y, z]) => {
    const top = near(id, x + 0.04, z, y + 1.45), tip = near(id, x + 1, z, y + 1.45), foot = near(id, x + 0.04, z, y + 0.85)
    const dx = tip[0] - top[0], dy = tip[1] - top[1], canvas = flagStrip(dx, dy, Math.max(3, foot[1] - top[1]))
    const width = canvas.width / FLAG_FRAMES
    return { canvas, width, left: dx < 0 ? top[0] - width : top[0], top: top[1] - 2 - Math.max(0, -dy) }
  }), [id, tier])
  return flags.map(({ canvas, width, left, top }, i) => <Strip key={i} still={lite} canvas={canvas} frames={FLAG_FRAMES} ms={820 + ((left * 7) % 5) * 60} className="absolute" style={at(left, top, width)} />)
}

const [SMOKE_W, SMOKE_H, SMOKE_MS] = [28, 42, 4_800]
/** La fumée d'une cheminée : quatre bouffées carrées qui montent, grossissent et s'effacent. */
function Smoke({ spot: [x, y] }: { spot: readonly [number, number] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.fillStyle = '#ded2c6'
    return onBeat((now) => {
      ctx.clearRect(0, 0, SMOKE_W, SMOKE_H)
      for (let i = 0; i < 4; i++) {
        const t = (now / SMOKE_MS + i / 4) % 1, size = Math.round(3 + t * 6)
        ctx.globalAlpha = 0.85 * Math.min(1, t / 0.12, (1 - t) / 0.88)
        ctx.fillRect(Math.round(1.5 + t * 16 + 1.5 - size / 2) + 2, Math.round(SMOKE_H - 5 - t * 30 - size / 2), size, size)
      }
    })
  }, [])
  return <canvas ref={ref} width={SMOKE_W} height={SMOKE_H} className="pixelated absolute h-auto" style={at(x - 5, y + 3 - SMOKE_H, SMOKE_W)} />
}

/** Sursaut quand un coup de feu rompt le silence : un petit bond et un « ! ». */
function useStartle(count: number): boolean {
  const [on, setOn] = useState(false), seen = useRef(count)
  useEffect(() => {
    if (seen.current === count) return
    seen.current = count
    setOn(true)
    const timer = window.setTimeout(() => setOn(false), 1_100)
    return () => window.clearTimeout(timer)
  }, [count])
  return on
}

interface Stroll { tall: number; body: number; speed: number; doors: readonly Spot[]; wagon: boolean; home: boolean; rank: number; pause: () => number }
type Gait = { mode: 'walk' | 'stop' | 'gone'; left: boolean }

/** Va d'une porte à l'autre, s'arrête parfois en route, puis rentre un moment. Le premier trajet commence en pleine rue. */
function useStroll(box: RefObject<HTMLDivElement | null>, options: Stroll): Gait {
  const [gait, setGait] = useState<Gait>({ mode: 'gone', left: false })
  const latest = useRef(options)
  latest.current = options
  useEffect(() => {
    let alive = true, timer = 0, walk: Animation | undefined
    const sleep = (ms: number) => new Promise<void>((done) => { timer = window.setTimeout(done, ms) })
    const go = async (a: Spot, b: Spot, fadeIn: boolean, fadeOut: boolean) => {
      const el = box.current, { tall, body, speed } = latest.current
      if (!el || !alive) return
      setGait({ mode: 'walk', left: b[0] / b[1] < a[0] / a[1] })
      el.style.transform = pose(b, tall, body).transform
      walk = el.animate(walkFrames(a, b, tall, body, fadeIn, fadeOut), { duration: (distance(a, b) / speed) * 1_000 })
      // Les plus proches passent devant : son rang suit sa marche.
      const step = walk, total = (distance(a, b) / speed) * 1_000
      const order = () => { el.style.zIndex = String(pose(along(a, b, Math.min(1, Number(step.currentTime ?? 0) / total)), tall, body).zIndex) }
      order()
      const stop = onBeat(order)
      await walk.finished.catch(() => undefined)
      stop()
    }
    const live = async () => {
      let from = latest.current.doors[Math.floor(Math.random() * latest.current.doors.length)]!, first = true
      await sleep(120 + latest.current.rank * 260)
      while (alive) {
        const { doors, wagon, home, pause } = latest.current
        const to = home ? null : nextDoor(from, doors, wagon, Math.random())
        if (!to) {
          setGait((g) => ({ ...g, mode: 'gone' }))
          await sleep(2_500)
          from = doors[Math.floor(Math.random() * doors.length)]!
          continue
        }
        const start = first ? along(from, to, rand(0.15, 0.55)) : from
        const stop = pause()
        if (stop) {
          const mid = along(start, to, rand(0.35, 0.65))
          await go(start, mid, !first, false)
          if (!alive) return
          setGait((g) => ({ ...g, mode: 'stop' }))
          await sleep(stop)
          await go(mid, to, false, true)
        } else await go(start, to, !first, true)
        if (!alive) return
        first = false
        from = to
        setGait((g) => ({ ...g, mode: 'gone' }))
        await sleep(rand(700, 4_500))
      }
    }
    void live()
    return () => {
      alive = false
      window.clearTimeout(timer)
      walk?.cancel()
    }
  }, [box])
  return gait
}

const Shade = () => <span className="absolute bottom-[1%] left-[14%] h-[7%] w-[72%] rounded-[50%] bg-[#3a1820]/45" />
/** Cadre d'un marcheur : pieds au point (0, 0), agrandi par la perspective. */
const frame = (width: number, height: number, under: number): CSSProperties => ({ left: u(-width / 2), top: u(under - height), width: u(width) })

function Passerby({ id, rank, doors, wagon, home, dark, startled }: { id: WalkerId; rank: number; doors: readonly Spot[]; wagon: boolean; home: boolean; dark: boolean; startled: number }) {
  const box = useRef<HTMLDivElement>(null)
  const child = 'child' in WALKERS[id], speed = child ? 2.7 : id === 'miner' ? 1.05 : 1.3 + (rank % 3) * 0.12
  const { mode, left } = useStroll(box, { tall: child ? 1.55 : 2.3, body: WALKER.body, speed, doors, wagon, home, rank, pause: () => (Math.random() < 0.55 ? rand(1_700, 3_600) : 0) })
  const shocked = useStartle(startled)
  // À l'arrêt : il salue, ou pense à quelque chose
  const [mood, setMood] = useState<{ hello: boolean; thought: EmoteId }>({ hello: false, thought: 'song' })
  const [arm, setArm] = useState(false)
  useEffect(() => {
    if (mode !== 'stop') return
    const thoughts: readonly EmoteId[] = id === 'player' ? ['song'] : ['song', 'money', 'bored', 'heart']
    setMood({ hello: id !== 'player' && Math.random() < 0.55, thought: thoughts[Math.floor(Math.random() * thoughts.length)]! })
    const timer = window.setInterval(() => setArm((a) => !a), 210)
    return () => window.clearInterval(timer)
  }, [mode, id])
  const bubble: EmoteId | null = shocked ? 'shock' : mode === 'stop' && !mood.hello ? mood.thought : null
  return (
    <div ref={box} className={`absolute left-0 top-0 origin-top-left ${mode === 'gone' ? 'invisible' : ''}`}>
      <div className="absolute" style={frame(WALKER.width, WALKER.height, 2)}>
        <Shade />
        {dark && <span className="absolute left-[-40%] top-[10%] aspect-square w-[180%] rounded-full bg-[radial-gradient(circle,#ffc85a88,#ffb03a33_45%,transparent_70%)]" />}
        <div key={shocked ? 1 : 0} className={`relative ${shocked ? 'fx-startle' : ''}`}>
          <div style={left ? { transform: 'scaleX(-1)' } : undefined}>
            {mode === 'stop' ? <PixelSprite canvas={walkerPose(id, mood.hello ? (arm ? 'wave1' : 'wave2') : 'stand')} className="w-full" /> : <Strip canvas={walkStrip(id)} frames={WALK_FRAMES} ms={(STRIDE / speed) * (child ? 0.67 : 1) * 1_000} />}
          </div>
        </div>
        {bubble && <div key={bubble} className="fx-emote absolute" style={{ left: u(WALKER.width / 2 - 3), top: u(-7), width: u(17) }}><PixelSprite canvas={emote(bubble)} className="w-full" /></div>}
      </div>
    </div>
  )
}

const Beast = ({ id, className, style }: { id: BeastId; className?: string; style?: CSSProperties }) => <Strip canvas={beastStrip(id)} frames={BEASTS[id].frames} ms={BEASTS[id].ms} className={className} style={style} />

/** Le chien court partout, et s'assoit pour remuer la queue. */
function Dog({ doors, wagon, startled }: { doors: readonly Spot[]; wagon: boolean; startled: number }) {
  const box = useRef<HTMLDivElement>(null)
  const { mode, left } = useStroll(box, { tall: 0.95, body: 18, speed: 3.4, doors, wagon, home: false, rank: 5, pause: () => (Math.random() < 0.8 ? rand(2_500, 6_000) : 0) })
  const shocked = useStartle(startled)
  return (
    <div ref={box} className={`absolute left-0 top-0 origin-top-left ${mode === 'gone' ? 'invisible' : ''}`}>
      <div className="absolute" style={frame(28, 20, 2)}>
        <Shade />
        <div className={`relative ${shocked ? 'fx-startle' : ''}`}>
          <div style={left ? { transform: 'scaleX(-1)' } : undefined}><Beast id={mode === 'stop' ? 'dogSit' : 'dogRun'} /></div>
        </div>
      </div>
    </div>
  )
}

/** Coins où picorent les poules, au milieu de la rue. */
const HENS: readonly Spot[] = [[3.6, 21], [4.4, 23.5], [2.6, 27]]
function Hen({ home, startled }: { home: Spot; startled: number }) {
  const [{ spot, left, walking }, setStep] = useState({ spot: home, left: false, walking: false })
  const shocked = useStartle(startled)
  useEffect(() => {
    let timer = 0
    const peck = () => { timer = window.setTimeout(walk, rand(2_400, 7_000)) }
    const walk = () => {
      setStep((s) => { const x = home[0] + rand(-1.1, 1.1); return { spot: [x, home[1] + rand(-0.4, 0.4)], left: x < s.spot[0], walking: true } })
      timer = window.setTimeout(() => { setStep((s) => ({ ...s, walking: false })); peck() }, 1_300)
    }
    peck()
    return () => window.clearTimeout(timer)
  }, [home])
  return (
    <div className="absolute left-0 top-0 origin-top-left transition-transform duration-[1300ms] ease-linear" style={pose(spot, 0.75, 14)}>
      <div className="absolute" style={frame(16, 15, 1)}>
        <Shade />
        <div className={`relative ${shocked ? 'fx-startle' : ''}`}>
          <div style={left ? { transform: 'scaleX(-1)' } : undefined}><Beast id={walking || shocked ? 'henWalk' : 'henPeck'} /></div>
        </div>
      </div>
    </div>
  )
}
