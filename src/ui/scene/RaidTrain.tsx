import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { getBilly, getSprite, Sprite } from '../../assets/sprites'
import { hash, type Canvas } from '../../assets/sprites/canvas'
import { GALLOP } from '../../assets/sprites/horse'
import { PixelCanvas, PixelSprite } from '../../assets/sprites/PixelSprite'
import { CARS, FUNNEL, roofAt, TRAIN_HEIGHT, TRAIN_STOPS } from '../../assets/sprites/raidTrain'
import { BANDS, bandCanvas, gallopStrip, LEG, RAIL_Y, saddleLeg, TUNNEL, tunnelHill, WAIST } from '../../assets/street/chase'
import { WALK_FRAMES, WALKER, walkerPose, walkStrip } from '../../assets/street/walkers'
import { lastVolley, RAID, runner, STAGES } from '../../content/raid'
import { wornSkin } from '../../core/engine/skins'
import { gearLook } from '../../core/formulas/modifiers'
import { useGame } from '../../store/gameStore'
import { hpLeft, useRaid } from '../../store/raidStore'
import { useUi } from '../../store/uiStore'
import type { RaidFighter } from '../../sync/raid'
import { lookOf } from '../../sync/league'
import { Billy } from './Billy'
import { Strip } from './Poses'
import { Dizzy, useMates, WEAK_SPOT } from './RaidCast'
import { chiefOf } from './raidText'
import { at, standing, u } from './stage'
import { useBillyLevels } from './useBillyLevels'
import { useServerClock } from './useServerClock'

/** Où commence la queue du train : le reste dépasse à droite, sauf la locomotive, qui tient dans le cadre. */
const LEFT = 236, TOP = RAIL_Y - TRAIN_HEIGHT + 1
/** Un wagon décroché part d'autant en arrière : il sort de l'écran. */
const LOST = 460
const BLAST_MS = 1_800, SPOT = 24, CHIEF_HEIGHT = 58
/** La colline arrive un peu après le coup de sifflet, pour couvrir le train juste quand il ne faut plus tirer. */
const HILL_AFTER_MS = 550, HILL_MS = 2_735
/** Foulée du cheval. */
const STRIDE_MS = 480

/** Le sol qui défile. Il s'arrête avec le train. */
export const ChaseGround = memo(function ChaseGround({ night }: { night: number }) {
  const won = useRaid((s) => s.won)
  return (
    <>
      {BANDS.map((band) => {
        const canvas = bandCanvas(band)
        return <div key={band.id} aria-hidden className="fx-raid-band absolute" style={{ ...at(0, band.top, canvas.width), animationDuration: `${band.ms}ms`, animationPlayState: won ? 'paused' : undefined }}><PixelCanvas canvas={canvas} className="w-full" /></div>
      })}
      {/* La lune bleuit l'herbe comme les collines */}
      {night > 0 && <div aria-hidden className="fx-daylight absolute inset-x-0 bottom-0 bg-[#5c6cb8] mix-blend-multiply" style={{ top: u(BANDS[0]!.top), opacity: night * 0.75 }} />}
    </>
  )
})

/** Le train blindé (GDD §9.12) : la cible court sur les toits, chaque étape décroche un wagon, et les tunnels coupent les tirs. */
export function ChaseTrain() {
  const { raid, news, won, damage, enteredAt } = useRaid()
  const now = useServerClock(100)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (damage > 0) body.current?.animate([{ filter: 'none' }, { filter: 'brightness(1.35)', offset: 0.3 }, { filter: 'none' }], 110)
  }, [damage])
  if (!raid) return null
  const hurt = Math.min(raid.stage, STAGES - 1), offset = CARS[hurt]!.x, live = !won && raid.stage < STAGES
  const { x, way } = runner(raid.id, now, TRAIN_STOPS[hurt]!), y = roofAt(offset + x)
  const place: CSSProperties = { transform: `translate(${u(x)}, ${u(y)})`, transition: 'transform 100ms linear' }
  const worn = won || hpLeft(raid, damage) < raid.hp / 2
  const blast = won || (!!news && Date.now() - news.at < BLAST_MS)
  const volley = lastVolley(raid.id, now), since = now - volley
  // Pas de colline en travers du chemin de celui qui arrive.
  const hill = live && since >= 0 && since < HILL_AFTER_MS + HILL_MS && volley >= enteredAt + RAID.arrivalMs
  const chief = getSprite(`boss.${chiefOf(raid)}`)
  return (
    <>
      <div key={raid.id} className="fx-raid-chase pointer-events-none absolute" style={at(LEFT, TOP, 0)}>
        <div className={won ? 'fx-raid-wreck' : ''} style={{ '--sink': u(3), width: u(CARS[STAGES - 1]!.width), height: u(TRAIN_HEIGHT) } as CSSProperties}>
          {/* Le coureur est derrière le rebord du toit : cheminées et tourelle passent devant lui. */}
          {live && (
            <div className="absolute left-0 top-0" style={place}>
              {hurt === STAGES - 1
                ? <div className="absolute" style={standing(0, 5, CHIEF_HEIGHT, chief)}><div className={way ? 'fx-raid-rattle' : ''}><PixelSprite canvas={chief} className="w-full" /></div></div>
                : <div className="absolute" style={{ ...at(-WALKER.width / 2, 6 - WALKER.height, WALKER.width), scale: way < 0 ? '-1 1' : undefined }}>
                  {way ? <Strip canvas={walkStrip('outlaw')} frames={WALK_FRAMES} ms={420} /> : <PixelCanvas canvas={walkerPose('outlaw', 'stand')} className="w-full" />}
                </div>}
            </div>
          )}
          <div className="absolute left-0 top-0" style={{ transform: `translateX(${u(-offset)})`, transition: 'transform 1400ms cubic-bezier(0.4, 0, 0.3, 1)' }}>
            <div ref={body} className={live ? 'fx-raid-rattle' : ''}>
              {CARS.map((car, i) => (
                <div key={car.id} className="absolute" style={{ ...at(car.x, 0, car.width), transform: `translateX(${u(i < hurt ? -LOST : 0)})`, transition: 'transform 1800ms ease-in' }}>
                  <span className="absolute left-[2%] top-[97%] h-[6%] w-[94%] rounded-[50%] bg-[#3a1820]/45" />
                  <Sprite id={`raid.car.${car.id}${i < hurt || (i === hurt && worn) ? '.hit' : ''}`} className="relative w-full" />
                </div>
              ))}
              {[0, 1, 2].map((i) => <span key={i} aria-hidden className="fx-smoke absolute rounded-full bg-[#d8ccc0]/80" style={{ ...at(FUNNEL.x - 6, FUNNEL.y - 10, 12), height: u(11), animationDelay: `${i * -0.7}s` }} />)}
              {worn && [24, 70].map((dx, i) => <span key={`${hurt}.${dx}`} aria-hidden className="fx-smoke absolute rounded-full bg-[#5a4c48]/70" style={{ ...at(offset + dx, 34, 11), height: u(10), animationDelay: `${i * -0.8}s` }} />)}
            </div>
          </div>
          {live && (
            <div className="absolute left-0 top-0" style={place}>
              <div id={WEAK_SPOT} className="absolute" style={at(-SPOT / 2, -26 - SPOT / 2, SPOT)}><Sprite id="raid.target" className="fx-raid-target w-full" /></div>
            </div>
          )}
        </div>
        {blast && (
          <div key={raid.stage}>
            {(won ? [[40, 70], [96, 50], [140, 64], [176, 30]] : [[0, 88], [22, 60], [-30, 74]]).map(([bx, by], i) => <div key={i} aria-hidden className="fx-raid-boom absolute rounded-full" style={{ ...at(bx! - 24, by! - 24, 48), height: u(48), animationDelay: `${i * 170}ms` }} />)}
            {Array.from({ length: won ? 16 : 7 }, (_, i) => (
              <div key={i} aria-hidden className="fx-loot fx-raid-loot absolute" style={{ ...at((won ? 40 : -20) + ((i * 29) % 70), 50, 13), '--dx': u(-60 - ((i * 47) % 130)), '--dy': u(70 + ((i * 13) % 40)), animationDelay: `${300 + i * 90}ms` } as CSSProperties}>
                <Sprite id="fx.loot" className="w-full" />
              </div>
            ))}
          </div>
        )}
      </div>
      {hill && <Hill key={volley} since={since} />}
    </>
  )
}

/** La colline du tunnel, calée sur l'heure de la salve même quand on la prend en route. */
function Hill({ since }: { since: number }) {
  const [delay] = useState(HILL_AFTER_MS - since)
  return <div aria-hidden className="fx-raid-hill pointer-events-none absolute" style={{ ...at(0, RAIL_Y + 14 - TUNNEL.foot, TUNNEL.width), animationDelay: `${delay}ms` }}><PixelCanvas canvas={tunnelHill()} className="w-full" /></div>
}

/** Un cavalier : le cheval, le buste coupé à la ceinture, la jambe dans l'étrier. `x`, `y` : coin du cheval. */
function Rider({ x, y, horse, look, still, children }: { x: number; y: number; horse: number; look: Canvas; still: boolean; children: ReactNode }) {
  // Même horloge que la planche du cheval : le cavalier monte et descend avec sa selle.
  const [delay] = useState(() => -(performance.now() % STRIDE_MS))
  return (
    <div className="absolute" style={at(x, y, GALLOP.width)}>
      <span className="absolute left-[14%] top-[91%] h-[8%] w-[74%] rounded-[50%] bg-[#3a1820]/45" />
      <Strip canvas={gallopStrip(horse)} frames={GALLOP.frames} ms={STRIDE_MS} still={still} className="relative w-full" />
      <div className={`absolute inset-x-0 top-0 ${still ? '' : 'fx-raid-ride'}`} style={{ animationDelay: `${delay}ms` }}>
        <div className="absolute [clip-path:inset(-100%_-300%_0_-100%)]" style={{ ...at(38, 50 - WAIST, 42), height: u(WAIST) }}>{children}</div>
        <div className="absolute" style={at(52, 43, LEG.width)}><PixelSprite canvas={saddleLeg(look)} className="w-full" /></div>
      </div>
    </div>
  )
}

/** Billy en selle, sur son cheval s'il en a un, sinon sur une monture empruntée. */
export function RidingBilly({ shots }: { shots: number }) {
  const levels = useBillyLevels(), all = useUi((s) => s.allSkins)
  const skin = useGame((s) => wornSkin(s.game, all)), horse = useGame((s) => gearLook(s.game, 'horse')), won = useRaid((s) => s.won)
  return (
    <Rider x={128} y={208} horse={horse || 2} look={getBilly(levels, skin)} still={won}>
      <Billy shots={shots} calm />
      <Dizzy />
    </Rider>
  )
}

/** Coin du cheval de chaque ami, les plus loin d'abord. Personne ne cache Billy ni le train. */
const PLACES = [[66, 162], [-10, 166], [32, 178], [-48, 182], [82, 184], [6, 196], [-30, 204], [50, 210], [-4, 218]] as const
const FILL = [7, 0, 5, 2, 8, 4, 1, 6, 3]

/** Les amis, au galop derrière Billy. */
export const ChaseMates = memo(function ChaseMates() {
  const { mates, busy } = useMates(), won = useRaid((s) => s.won)
  return <>{mates.map((mate, i) => ({ mate, spot: FILL[i]! })).sort((a, b) => a.spot - b.spot).map(({ mate, spot }) => <Mate key={mate.id} mate={mate} spot={spot} shooting={busy.includes(mate.id)} still={won} />)}</>
})

function Mate({ mate, spot, shooting, still }: { mate: RaidFighter; spot: number; shooting: boolean; still: boolean }) {
  const { skin, levels } = lookOf(mate), canvas = getBilly({ ...levels, revolver: Math.min(2, levels.revolver) }, skin), [x, y] = PLACES[spot]!
  return (
    <div className="fx-walk-in pointer-events-none absolute inset-0">
      <Rider x={x} y={y} horse={2 + Math.floor(hash(mate.id.charCodeAt(0), mate.id.charCodeAt(mate.id.length - 1)) * 3)} look={canvas} still={still}>
        <span className="absolute bottom-full left-1/2 max-w-24 -translate-x-1/2 truncate whitespace-nowrap rounded bg-wood/75 px-1 text-[10px] font-bold leading-4 text-paper max-sm:hidden">{mate.name}</span>
        <div className="absolute left-0" style={{ top: u(80 - canvas.height), width: u(canvas.width) }}><PixelSprite canvas={canvas} className="w-full" /></div>
        {shooting && <span aria-hidden className="fx-raid-spark absolute right-[-8%] top-[2%] w-[30%]" style={{ animationDelay: `${-spot * 70}ms` }} />}
      </Rider>
    </div>
  )
}
