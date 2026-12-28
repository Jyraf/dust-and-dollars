import { useLayoutEffect, useMemo, useRef } from 'react'
import { Sprite } from '../../assets/sprites'
import { ALLIES_BY_ID } from '../../content/allies'
import { DUEL } from '../../content/events'
import { isAlone, isSilent, LEGEND, LEGENDS, STATIONS_BY_ID } from '../../content/line'
import { formatNumber } from '../../core/numbers/format'
import { MYTHIC_ALLIES } from '../../content/mythicAllies'
import { t, tList } from '../../i18n'
import { useDuel, type Duel } from '../../store/duelStore'
import { BulletShot, DuelIntro } from './DuelIntro'
import { allyEffectText, allyName, allyPowerText, kidnapperText } from '../shop/allyText'

/** Textes et ambiance du duel, par-dessus la rue (GDD §9.4 et §9.5). Un clic n'importe où dégaine. */
export function DuelOverlay() {
  const duel = useDuel((s) => s.duel)
  if (!duel) return null
  const { target, phase, round } = duel
  const rescue = target.kind === 'rescue'
  const legend = target.kind === 'legend'
  const grand = target.kind === 'mythic'
  /** Aucun signal : l'écran ne change pas au moment de tirer, tout est dans son geste. */
  const quiet = legend && isSilent(target.stationId, duel.hits)
  /** Celui qui tire à cette manche, quand ils sont plusieurs. */
  const shooter = legend && LEGENDS[target.stationId].shooters.length > 1 && phase !== 'over' ? tList(`line.stations.${target.stationId}.shooters`)[duel.hits] : undefined
  const title = t(grand ? 'duel.grandTitle' : rescue ? 'duel.rescueTitle' : legend ? 'duel.legendTitle' : 'duel.title')
  const name = legend ? t(`line.stations.${target.stationId}.legend`) : grand ? kidnapperText(ALLIES_BY_ID[target.allyId], 1).name : rescue ? kidnapperText(ALLIES_BY_ID[target.allyId], target.targetLevel).name : t(`bosses.${target.bossId}.name`)

  return (
    <div
      role="dialog"
      aria-label={title}
      // Dès que le doigt se pose : `mousedown` n'arrive, sur un téléphone, qu'une fois le doigt relevé.
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) useDuel.getState().draw(e.timeStamp)
      }}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute inset-0 z-50 flex cursor-crosshair touch-none select-none flex-col overflow-hidden"
    >
      {phase === 'intro' && <DuelIntro duel={duel} />}
      {(legend || grand) && phase === 'over' && duel.outcome?.type === 'win' && <BulletShot />}
      {/* Une touche contre une légende : l'écran flashe. */}
      {(legend || grand) && duel.hits > 0 && <div key={duel.hits} className="fx-legend-flash pointer-events-none absolute inset-0 z-30 bg-white" />}
      <header className={`${phase === 'intro' ? 'invisible' : ''} relative z-20 bg-bar px-3 py-2 text-center text-paper`}>
        <h2 className="font-western text-lg tracking-widest text-gold">{title}</h2>
        <p className="font-western">{name}{shooter && ` : ${shooter}`}</p>
        <p className="text-xs text-paper/70">{t('duel.opponentSpeed', { ms: duel.opponentMs })}</p>
        {(rescue || legend || grand) && <Score duel={duel} />}
      </header>

      <div className="relative min-h-0 flex-1">
      {/* Tension : la scène rougit en attendant le signal, puis s'éclaire. */}
      <div className={`pointer-events-none absolute inset-0 ${quiet ? '' : phase === 'waiting' ? 'bg-wanted/40' : phase === 'draw' ? 'bg-sun/30' : ''}`} />

      <div className="absolute inset-x-0 top-0 z-10 flex h-[46%] flex-col items-center justify-center gap-4 p-3 text-center [text-shadow:2px_2px_0_#2a1614]" aria-live="assertive">
        {phase === 'waiting' && duel.feint !== undefined && (
          <p className="fx-pop-in font-western text-4xl font-bold text-gold">{tList('duel.feints')[duel.feint % tList('duel.feints').length]}</p>
        )}
        {quiet && (phase === 'waiting' || phase === 'draw') && <p className="rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t(`line.stations.${target.stationId}.${LEGENDS[target.stationId].signal ? 'instructionSilent' : 'instruction'}`)}</p>}
        {duel.fuse && (phase === 'waiting' || phase === 'draw') && <Fuse key={duel.fuse[1][0]} stops={duel.fuse} />}
        {!quiet && phase === 'waiting' && duel.feint === undefined && (
          <div>
            <p className="fx-wiggle font-western text-6xl font-bold text-paper">{t('duel.waiting')}</p>
            <p className="mt-4 rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t(legend ? `line.stations.${target.stationId}.instruction` : grand || (rescue && target.targetLevel >= DUEL.feintFromLevel) ? 'duel.instructionFeints' : 'duel.instruction')}</p>
          </div>
        )}
        {!quiet && phase === 'draw' && <p className="fx-pop-in font-western text-4xl font-bold text-gold">{t('duel.signal')}</p>}
        {phase === 'round' && round && (
          <div className="fx-pop-in">
            <p className={`font-western text-4xl font-bold ${round === 'hit' ? 'text-gold' : 'text-paper'}`}>{t(`duel.round.${round}`)}</p>
            <p className="mt-3 rounded bg-wood/85 px-3 py-1 text-sm text-paper">
              {round === 'hit' && shooter ? t(legend && isAlone(target.stationId) ? 'duel.nextTrick' : 'duel.nextShooter', { name: shooter }) : round === 'hit' ? t('duel.hitsLeft', { count: duel.rounds - duel.hits }) : t(round === 'forgiven' ? 'duel.forgiven' : 'duel.shieldUsed')}
            </p>
          </div>
        )}
        {phase === 'over' && <Result duel={duel} />}
      </div>

      </div>
    </div>
  )
}

/** La mèche de la Dynamiteuse : l'étincelle avance vers la zone rouge, puis vers les bâtons. C'est la règle du duel : elle bouge même avec les animations réduites. */
function Fuse({ stops }: { stops: NonNullable<Duel['fuse']> }) {
  const spark = useRef<HTMLDivElement>(null), ash = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const duration = stops[stops.length - 1][0], frames = (style: (burnt: number) => Keyframe) => stops.map(([ms, burnt]) => ({ ...style(burnt), offset: ms / duration }))
    // Toute la largeur glisse : `transform` seul, pour rester fluide sur un petit téléphone.
    const moves = [spark.current?.animate(frames((v) => ({ transform: `translateX(${v * 100}%)` })), { duration, fill: 'forwards' }), ash.current?.animate(frames((v) => ({ transform: `scaleX(${v})` })), { duration, fill: 'forwards' })]
    return () => moves.forEach((move) => move?.cancel())
  }, [stops])
  return (
    <div className="relative mr-14 h-6 w-[min(78%,30rem)]">
      <div className="absolute inset-0 overflow-hidden border-2 border-[#2a1614] bg-[#ecd9b2]">
        <div className="absolute inset-y-0 right-0 bg-wanted" style={{ left: `${LEGEND.fuse.zone * 100}%` }} />
        <div ref={ash} className="absolute inset-0 origin-left bg-[#3a2a26]" style={{ transform: 'scaleX(0)' }} />
      </div>
      <div className="absolute -right-14 top-1/2 w-14 -translate-y-1/2"><Sprite id="fx.dynamite" className="w-full" /></div>
      <div ref={spark} className="absolute inset-0"><div className="absolute -left-5 top-1/2 w-10 -translate-y-1/2"><Sprite id="fx.spark" className="w-full" /></div></div>
    </div>
  )
}

/** Touches placées et à placer, puis la Veste tant qu'elle peut encaisser. */
function Score({ duel: { rounds, hits, shields } }: { duel: Duel }) {
  return (
    <p className="mt-1 flex items-center justify-center gap-1.5 text-xs" aria-label={t('duel.score', { hits, rounds })}>
      {Array.from({ length: rounds }, (_, i) => (
        <span key={i} className={`size-3 rounded-full border-2 border-gold ${i < hits ? 'bg-gold' : ''}`} />
      ))}
      {shields > 0 && <span className="ml-2 rounded border border-paper/60 px-1.5 text-paper">{t('duel.shield')}</span>}
    </p>
  )
}

function Result({ duel }: { duel: Duel }) {
  const { outcome, target, gain, opponentMs } = duel
  const shownAt = useRef(performance.now())
  const loseLine = useMemo(() => {
    const lines = tList('duel.loseLines')
    return lines[Math.floor(Math.random() * lines.length)]
  }, [])
  if (!outcome) return null
  const ally = target.kind === 'rescue' || target.kind === 'mythic' ? ALLIES_BY_ID[target.allyId] : null

  return (
    <div className={`paper ui-tip ${(target.kind === 'legend' || target.kind === 'mythic') && outcome.type === 'win' ? 'fx-legend-result' : 'fx-pop-in'} max-w-full rounded [text-shadow:none] border-2 border-line p-4 shadow-[4px_4px_0_rgba(59,36,22,0.6)]`}>
      <p className={`font-western text-3xl font-bold ${outcome.type === 'win' ? 'text-good' : 'text-alert'}`}>
        {t(`duel.${outcome.type}`)}
      </p>
      {outcome.type === 'win' ? (
        <div className="mt-2 space-y-1 text-sm">
          {outcome.reactionMs > 0 && <p>{t('duel.reaction', { ms: outcome.reactionMs, opponent: opponentMs })}</p>}
          {gain && <p className="font-western text-xl font-bold text-good">+{formatNumber(gain)} $</p>}
          {target.kind === 'legend' && (
            <>
              <p className="font-western text-lg font-bold text-accent">{t(`line.stations.${target.stationId}.opened`)}</p>
              <p className="font-bold">{t('line.rewardProd', { value: STATIONS_BY_ID[target.stationId].prodMult })}</p>
              <p className="font-bold">{t(`line.stations.${target.stationId}.novelty`)}</p>
              <p className="italic">« {t(`line.stations.${target.stationId}.farewell`)} »</p>
            </>
          )}
          {ally && target.kind === 'mythic' && target.star > 0 && (
            <>
              <p className="font-western text-lg font-bold text-accent">★ {t('mythicAllies.starWon', { star: target.star, name: allyName(ally) })}</p>
              <p className="font-bold">{t('mythicAllies.power', { text: allyPowerText(target.allyId, target.star) })}</p>
              <p className="italic">{t('mythicAllies.starEnd', { name: kidnapperText(ally, 1).name })}</p>
            </>
          )}
          {ally && target.kind === 'mythic' && target.star === 0 && <p className="font-bold">{t('duel.beaten', { name: kidnapperText(ally, 1).name, ally: allyName(ally) })}</p>}
          {ally && target.kind === 'rescue' && (
            <>
              <p className="font-western text-lg font-bold text-accent">
                {t(target.targetLevel === 1 ? 'duel.joined' : 'duel.levelUp', { name: allyName(ally), level: target.targetLevel })}
              </p>
              <p className="font-bold">{allyEffectText(ally, target.targetLevel)}</p>
              <p className="italic">« {t(`${ally.i18nKey}.thanks`)} »</p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-1 text-sm">
          <p className="italic">{outcome.type === 'falseStart' ? t(target.kind === 'legend' ? `line.stations.${target.stationId}.falseStart` : 'duel.falseStartLine') : loseLine}</p>
          {gain?.gt(0) ? (
            <>
              <p>{t('duel.ace')}</p>
              <p className="font-western text-xl font-bold text-good">+{formatNumber(gain)} $</p>
            </>
          ) : (
            <p>{t(ally ? 'duel.retryLater' : target.kind === 'legend' ? 'line.lost' : 'duel.noPenalty')}</p>
          )}
        </div>
      )}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        // Le doigt qui vient de tirer se relève ici : ce n'est pas un « Continuer ».
        onClick={() => { if (performance.now() - shownAt.current > 350) useDuel.getState().close() }}
        className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold hover:brightness-125"
      >
        {t(target.kind === 'mythic' && target.star === 0 && outcome.type === 'win' ? `duel.toEscape.${MYTHIC_ALLIES[target.allyId].escape}` : 'duel.continue')}
      </button>
    </div>
  )
}
