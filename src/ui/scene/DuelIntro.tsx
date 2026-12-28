import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { Sprite } from '../../assets/sprites'
import { DUEL } from '../../content/events'
import { LEGEND, LEGENDS } from '../../content/line'
import { t } from '../../i18n'
import { ALLIES_BY_ID } from '../../content/allies'
import { kidnapperText } from '../shop/allyText'
import { useDuel, type Duel } from '../../store/duelStore'
import { reducedMotion } from '../effects/motion'
import { BillyEyes, DuelLooks } from './DuelLooks'
import { FoeSprite } from './FoeSprite'
import { Snow } from './Snow'

const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` })

/**
 * Avant un duel (GDD §9.4 et §9.11). Duel ordinaire : seulement les regards. Légende : une vraie scène de western,
 * plan par plan, puis son nom. Pour une revanche contre une légende, il ne reste que le nom.
 */
export function DuelIntro({ duel }: { duel: Duel }) {
  const { target, intro } = duel
  useEffect(() => {
    if (reducedMotion()) useDuel.getState().skipIntro()
  }, [])
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {intro === 'looks' && <DuelLooks foe={target.sprite} from={0} until={DUEL.intro.fullMs} second={DUEL.intro.secondMs} squint={DUEL.intro.squintMs} answer={DUEL.intro.answerMs} />}
      {intro === 'full' && <LegendShots foe={target.kind === 'legend' ? `legend.${target.stationId}` : target.sprite} station={target.kind === 'legend' ? target.stationId : 'canyon'} />}
      <div className="fx-legend-bar absolute inset-x-0 top-0 h-[13%] bg-black [--from:-100%]" />
      <div className="fx-legend-bar absolute inset-x-0 bottom-0 h-[13%] bg-black [--from:100%]" />
      {target.kind === 'legend' && <LegendName name={t(`line.stations.${target.stationId}.legend`)} nickname={t(`line.stations.${target.stationId}.nickname`)} from={intro === 'full' ? LEGEND.intro.nameMs : 0} />}
      {target.kind === 'mythic' && <LegendName name={kidnapperText(ALLIES_BY_ID[target.allyId], 1).name} nickname={t(`mythicAllies.${target.allyId}.comeback`)} from={intro === 'full' ? LEGEND.intro.nameMs : 0} />}
      <p className="absolute bottom-[4%] right-4 text-xs text-paper/70">{t('line.skip')}</p>
    </div>
  )
}

/** Un plan plein cadre, visible de `from` à `until`. */
function Shot({ from, until, className = '', children }: { from: number; until: number; className?: string; children?: ReactNode }) {
  return <div className={`fx-legend-shot absolute inset-0 overflow-hidden bg-black ${className}`} style={{ ...delay(from), animationDuration: `${until - from}ms` }}>{children}</div>
}
/** Fond recadré pour remplir l'écran, avec un lent travelling avant. */
const Backdrop = ({ id, from, ms }: { id: string; from: number; ms: number }) => (
  <div className="fx-legend-push absolute inset-0" style={{ ...delay(from), animationDuration: `${ms}ms` }}><FoeSprite id={id} className="h-full! w-full object-cover!" /></div>
)

/** Les bottes qui tombent, l'une après l'autre : place, taille et retard. La Fratrie en a trois. */
const BOOTS: Record<string, readonly { left: string; width: string; ms: number }[]> = { plains: [{ left: '24%', width: '34%', ms: 0 }, { left: '54%', width: '44%', ms: LEGEND.intro.stepMs }, { left: '82%', width: '22%', ms: LEGEND.intro.stepMs * 2 }] }
const ONE_BOOT = [{ left: '50%', width: '62%', ms: 0 }]

function LegendShots({ foe, station }: { foe: string; station: string }) {
  const cold = station === 'rockies', trio = station === 'plains'
  const { sunMs, bootMs, handMs, lookMs, squintMs, answerMs, cutsMs, blackMs, nameMs } = LEGEND.intro
  return (
    <>
      {/* 1. La rue se vide, le ciel rougit (les passants s'enfuient dans Scene). */}
      <div className="fx-legend-shot absolute inset-0 mix-blend-multiply" style={{ animationDuration: `${blackMs}ms` }}>
        <div className={`fx-legend-dusk absolute inset-0 bg-linear-to-b ${cold ? 'from-[#5a7ca8] to-[#b8d0e4]' : 'from-[#ff5a2a] to-[#7a1040]'}`} style={{ animationDuration: `${sunMs}ms` }} />
      </div>
      {/* 2. Une silhouette sort du soleil. */}
      <Shot from={sunMs} until={bootMs}>
        <Backdrop id={`cinema.sun.${station}`} from={sunMs} ms={bootMs - sunMs} />
        <div className="absolute inset-x-0 bottom-[17%] flex justify-center">
          {/* Le Trappeur blanc n'avance pas : il disparaît, et réapparaît plus près. */}
          <div className={`${cold ? 'fx-legend-haunt' : 'fx-legend-stride'} ${trio || LEGENDS[station]?.images ? 'w-[66%] max-w-[34rem]' : 'w-[38%] max-w-72'}`} style={{ ...delay(sunMs), animationDuration: `${bootMs - sunMs}ms` }}>
            <div className={`brightness-0 ${cold ? 'opacity-80' : 'fx-legend-sway'} flex`}>{Array.from({ length: LEGENDS[station]?.images?.count ?? 1 }, (_, i) => <FoeSprite key={i} id={foe} className="min-w-0 flex-1" />)}</div>
          </div>
        </div>
      </Shot>
      {/* 3. La botte tombe, l'éperon tourne. */}
      <Shot from={bootMs} until={handMs}>
        <Backdrop id={`cinema.dirt.${station}`} from={bootMs} ms={handMs - bootMs} />
        {(BOOTS[station] ?? ONE_BOOT).map(({ left, width, ms }) => (
          <div key={left} className="fx-legend-thud absolute inset-0" style={delay(bootMs + ms + 180)}>
            <div className="fx-legend-stomp absolute bottom-[20%] max-w-[30rem]" style={{ ...delay(bootMs + ms), left, width }}>
              <FoeSprite id={`${foe}.boot`} className="w-full" />
              <div className="fx-legend-spur absolute left-[-9%] top-[69%] w-[21%]" style={delay(bootMs + ms + 180)}><FoeSprite id={`${foe}.spur`} className="w-full" /></div>
            </div>
          </div>
        ))}
        {[-190, -120, -60, 70, 130, 200].map((dx, i) => (
          <span key={dx} className={`fx-legend-puff absolute bottom-[17%] left-1/2 aspect-square w-[11%] rounded-full ${cold ? 'bg-white' : 'bg-[#e8b888]'}`} style={{ ...delay(bootMs + 180), '--dx': `${dx}%`, '--dy': `${i % 2 ? -90 : -50}%` } as CSSProperties} />
        ))}
      </Shot>
      {cold && <div className="fx-legend-shot absolute inset-0" style={{ ...delay(sunMs), animationDuration: `${lookMs - sunMs}ms` }}><Snow heavy /></div>}
      {/* 4. Sa main tremble au-dessus de l'étui. */}
      <Shot from={handMs} until={lookMs}>
        <Backdrop id={`${foe}.hand`} from={handMs} ms={lookMs - handMs} />
        <div className="fx-legend-twitch absolute inset-0" style={delay(handMs + 300)}><Backdrop id={`${foe}.handTense`} from={handMs} ms={lookMs - handMs} /></div>
      </Shot>
      {/* 5. Les regards, puis des coupes de plus en plus rapides. */}
      <DuelLooks foe={foe} from={lookMs} until={cutsMs[0]} second={lookMs + 350} squint={squintMs} answer={answerMs} />
      {cutsMs.map((ms, i) => (
        <Shot key={ms} from={ms} until={cutsMs[i + 1] ?? blackMs} className="grid! place-items-center">
          <div className="col-start-1 w-[210%] justify-self-center" style={{ marginInline: '-55%', scale: String(1 + i * 0.18) }}>{i % 2 ? <FoeSprite id={`${foe}.squint`} className="w-full" /> : <BillyEyes squint />}</div>
        </Shot>
      ))}
      {/* 6. Noir. Puis son nom. */}
      <Shot from={blackMs} until={nameMs} />
    </>
  )
}

/** Son nom claque, criblé de trois balles. */
function LegendName({ name, nickname, from }: { name: string; nickname: string; from: number }) {
  return (
    <>
      <div className="fx-legend-name absolute inset-x-0 top-[17%] border-y-4 border-gold bg-black/85 py-3 text-center [text-shadow:4px_4px_0_#2a1614]" style={delay(from)}>
        <p className="font-western text-6xl font-bold uppercase text-gold max-sm:text-5xl">{name}</p>
        <p className="mt-1 font-western text-xl italic text-paper max-sm:text-base">{nickname}</p>
      </div>
      {LEGEND.intro.holesMs.map((ms, i) => (
        <div key={ms} className="fx-legend-squint absolute w-[19%] max-w-40" style={{ ...delay(from + ms), left: `${[4, 77, 60][i]}%`, top: `${[12, 24, 45][i]}%`, rotate: `${i * 40}deg` }}><Sprite id="cinema.hole" className="w-full" /></div>
      ))}
      {[0, ...LEGEND.intro.holesMs].map((ms) => <div key={ms} className="fx-legend-flash absolute inset-0 bg-white" style={delay(from + ms)} />)}
    </>
  )
}

/** Dernière touche contre une légende : la balle au ralenti, avant qu'il s'écroule. */
export function BulletShot() {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <Shot from={0} until={LEGEND.bulletMs}>
        <div className="fx-legend-speed absolute inset-0" />
        <div className="fx-legend-bullet absolute left-0 top-1/2 w-[42%]" style={{ animationDuration: `${LEGEND.bulletMs}ms` }}>
          <div className="absolute right-[88%] top-[18%] h-[64%] w-[260%] bg-linear-to-l from-[#fff3c4] via-[#ff9d1c]/60 to-transparent" />
          <Sprite id="cinema.bullet" className="relative w-full" />
        </div>
      </Shot>
      <div className="fx-legend-flash absolute inset-0 bg-white" style={delay(LEGEND.bulletMs)} />
    </div>
  )
}
