import { useMemo } from 'react'
import { ALLIES_BY_ID } from '../../content/allies'
import { DUEL } from '../../content/events'
import { formatNumber } from '../../core/numbers/format'
import { t, tList } from '../../i18n'
import { useDuel, type Duel } from '../../store/duelStore'
import { allyEffectText, allyName, kidnapperText } from '../shop/allyText'

/** Textes et ambiance du duel, par-dessus la rue (GDD §9.4 et §9.5). Un clic n'importe où dégaine. */
export function DuelOverlay() {
  const duel = useDuel((s) => s.duel)
  if (!duel) return null
  const { target, phase, round } = duel
  const rescue = target.kind === 'rescue'
  const name = rescue ? kidnapperText(ALLIES_BY_ID[target.allyId], target.targetLevel).name : t(`bosses.${target.bossId}.name`)

  return (
    <div
      role="dialog"
      aria-label={t(rescue ? 'duel.rescueTitle' : 'duel.title')}
      onMouseDown={(e) => {
        e.preventDefault()
        useDuel.getState().draw()
      }}
      className="absolute inset-0 z-50 flex cursor-crosshair flex-col overflow-hidden"
    >
      <header className="relative z-20 bg-bar px-3 py-2 text-center text-paper">
        <h2 className="font-western text-lg tracking-widest text-gold">{t(rescue ? 'duel.rescueTitle' : 'duel.title')}</h2>
        <p className="font-western">{name}</p>
        <p className="text-xs text-paper/70">{t('duel.opponentSpeed', { ms: duel.opponentMs })}</p>
        {rescue && <Score duel={duel} />}
      </header>

      <div className="relative min-h-0 flex-1">
      {/* Tension : la scène rougit en attendant le signal, puis s'éclaire. */}
      <div className={`pointer-events-none absolute inset-0 ${phase === 'waiting' ? 'bg-wanted/40' : phase === 'draw' ? 'bg-sun/30' : ''}`} />

      <div className="absolute inset-x-0 top-0 z-10 flex h-[46%] items-center justify-center p-3 text-center [text-shadow:2px_2px_0_#2a1614]" aria-live="assertive">
        {phase === 'waiting' && duel.feint !== undefined && (
          <p className="fx-pop-in font-western text-4xl font-bold text-gold">{tList('duel.feints')[duel.feint % tList('duel.feints').length]}</p>
        )}
        {phase === 'waiting' && duel.feint === undefined && (
          <div>
            <p className="fx-wiggle font-western text-6xl font-bold text-paper">{t('duel.waiting')}</p>
            <p className="mt-4 rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t(rescue && target.targetLevel >= DUEL.feintFromLevel ? 'duel.instructionFeints' : 'duel.instruction')}</p>
          </div>
        )}
        {phase === 'draw' && <p className="fx-pop-in font-western text-4xl font-bold text-gold">{t('duel.signal')}</p>}
        {phase === 'round' && round && (
          <div className="fx-pop-in">
            <p className={`font-western text-4xl font-bold ${round === 'hit' ? 'text-gold' : 'text-paper'}`}>{t(`duel.round.${round}`)}</p>
            <p className="mt-3 rounded bg-wood/85 px-3 py-1 text-sm text-paper">
              {round === 'hit' ? t('duel.hitsLeft', { count: duel.rounds - duel.hits }) : t('duel.shieldUsed')}
            </p>
          </div>
        )}
        {phase === 'over' && <Result duel={duel} />}
      </div>

      </div>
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
  const loseLine = useMemo(() => {
    const lines = tList('duel.loseLines')
    return lines[Math.floor(Math.random() * lines.length)]
  }, [])
  if (!outcome) return null
  const ally = target.kind === 'rescue' ? ALLIES_BY_ID[target.allyId] : null

  return (
    <div className="paper ui-tip fx-pop-in max-w-full rounded [text-shadow:none] border-2 border-line p-4 shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
      <p className={`font-western text-3xl font-bold ${outcome.type === 'win' ? 'text-good' : 'text-alert'}`}>
        {t(`duel.${outcome.type}`)}
      </p>
      {outcome.type === 'win' ? (
        <div className="mt-2 space-y-1 text-sm">
          <p>{t('duel.reaction', { ms: outcome.reactionMs, opponent: opponentMs })}</p>
          {gain && <p className="font-western text-xl font-bold text-good">+{formatNumber(gain)} $</p>}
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
          <p className="italic">{outcome.type === 'falseStart' ? t('duel.falseStartLine') : loseLine}</p>
          {gain?.gt(0) ? (
            <>
              <p>{t('duel.ace')}</p>
              <p className="font-western text-xl font-bold text-good">+{formatNumber(gain)} $</p>
            </>
          ) : (
            <p>{t(ally ? 'duel.retryLater' : 'duel.noPenalty')}</p>
          )}
        </div>
      )}
      <button
        type="button"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => useDuel.getState().close()}
        className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold hover:brightness-125"
      >
        {t('duel.continue')}
      </button>
    </div>
  )
}
