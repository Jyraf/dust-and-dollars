import { Sprite } from '../../assets/sprites'
import { ALLIES, ALLY_MAX_LEVEL, type AllyDef } from '../../content/allies'
import { canRescue, rescueReactionMs, rescueRules } from '../../core/engine/duels'
import { armedFor, kidnappingProgress, noticeVisible, rescueReady, safeInThisTown, rescueRetryMs } from '../../core/engine/allies'
import { allyLevel } from '../../core/formulas/modifiers'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useDuel } from '../../store/duelStore'
import { useGame } from '../../store/gameStore'
import { allyConditionText, allyEffectText, allyName, kidnapperText } from './allyText'

/** Onglet Alliés (GDD §6.6) : avis d'enlèvement en haut, puis les 14 alliés. */
export function AlliesTab() {
  const game = useGame((s) => s.game)
  // Ceux qu'on peut sauver tout de suite d'abord.
  const notices = ALLIES.filter((a) => noticeVisible(game, a.id)).sort((a, b) => Number(rescueReady(game, b.id)) - Number(rescueReady(game, a.id)))
  const nobodyYet = notices.length === 0 && ALLIES.every((a) => allyLevel(game, a.id) === 0)
  return (
    <div className="flex-1 overflow-y-auto p-2">
      {notices.length > 0 && (
        <section className="mb-3">
          <h3 className="mb-1 font-western font-bold text-alert">{t('allies.notices')}</h3>
          {notices.map((def) => (
            <Notice key={def.id} def={def} />
          ))}
        </section>
      )}
      <p className="mb-2 text-xs italic text-ink/70">{t(nobodyYet ? 'allies.intro' : 'allies.hint')}</p>
      {ALLIES.map((def) => (
        <AllyRow key={def.id} def={def} />
      ))}
    </div>
  )
}

function Notice({ def }: { def: AllyDef }) {
  const game = useGame((s) => s.game)
  const targetLevel = game.permanent.allies[def.id].notice
  const retry = rescueRetryMs(game, def.id)
  const { story } = kidnapperText(def, targetLevel)
  const armed = armedFor(game, targetLevel)
  const { rounds, shields } = rescueRules(game, def.id)
  return (
    <article className="fx-pop-in mb-2 ui-card rounded border-2 border-wanted bg-surface p-2 shadow-[2px_2px_0_rgba(59,36,22,0.4)]">
      <div className="flex gap-2">
        <Sprite id={`ally.${def.id}.tied`} className="w-14 shrink-0 self-start" />
        <div className="min-w-0">
          <h4 className="font-western font-bold">{allyName(def)}</h4>
          <p className="text-xs">{story}</p>
          <p className="mt-1 text-xs font-bold text-good">
            {t('allies.targetLevel', { level: targetLevel })} · {allyEffectText(def, targetLevel)}
          </p>
          <p className="text-xs text-ink/70">
            {t('allies.duelRules', { count: rounds, ms: rescueReactionMs(game, def.id) })}
            {shields > 0 && ` ${t('allies.duelShield')}`}
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={!canRescue(game, def.id)}
        onClick={() => useDuel.getState().startRescue(def.id)}
        className="mt-2 w-full ui-danger rounded bg-wanted py-1 font-western font-bold text-paper hover:brightness-110 disabled:cursor-not-allowed disabled:bg-ink/40"
      >
        {!armed ? t('allies.needRevolver', { level: targetLevel }) : retry > 0 ? t('allies.retry', { seconds: Math.ceil(retry / 1000) }) : t('allies.rescue')}
      </button>
    </article>
  )
}

function AllyRow({ def }: { def: AllyDef }) {
  const game = useGame((s) => s.game)
  const level = allyLevel(game, def.id)
  const known = level > 0
  const progress = kidnappingProgress(game, def)
  return (
    <article className={`mb-2 flex gap-2 ui-card rounded border-2 p-2 ${known ? 'border-line bg-surface' : 'border-dashed border-line/40 bg-ink/10'}`}>
      <div className={`w-12 shrink-0 self-start ${known ? '' : 'opacity-40 brightness-0'}`}>
        <Sprite id={`ally.${def.id}`} className="w-full" />
      </div>
      <div className="min-w-0 flex-1 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="truncate font-western text-base font-bold">{known ? allyName(def) : t('allies.unknown')}</h4>
          <span className="shrink-0 text-gold drop-shadow-[1px_1px_0_#3b2416]" aria-label={`${level} / ${ALLY_MAX_LEVEL}`}>
            {'★'.repeat(level)}
            <span className="text-ink/30 drop-shadow-none">{'☆'.repeat(ALLY_MAX_LEVEL - level)}</span>
          </span>
        </div>
        <p className="italic text-accent">{t(known ? `${def.i18nKey}.description` : 'allies.unknownDescription')}</p>
        {known && <p className="font-bold">{allyEffectText(def, level)}</p>}
        {progress ? (
          <>
            <p className="text-ink/70">
              {t('allies.effectNext')} : {allyEffectText(def, level + 1)}
            </p>
            <Status def={def} progress={progress} />
          </>
        ) : (
          <p className="text-ink/70">{t('allies.maxed')}</p>
        )}
      </div>
    </article>
  )
}

function Status({ def, progress }: { def: AllyDef; progress: { value: number; threshold: number } }) {
  const game = useGame((s) => s.game)
  if (safeInThisTown(game, def.id)) {
    return (
      <p className="text-good">
        {t('allies.safe')} {t('allies.safeNext', { condition: allyConditionText(def), threshold: formatNumber(progress.threshold) })}
      </p>
    )
  }
  if (noticeVisible(game, def.id)) return <p className="font-bold text-alert">{t('allies.kidnapped')}</p>
  const value = Math.min(progress.value, progress.threshold)
  const next = allyLevel(game, def.id) + 1
  return (
    <div className="mt-1">
      <div className="h-1.5 overflow-hidden rounded-sm bg-ink/20">
        <div className="h-full bg-sienna" style={{ width: `${(value / progress.threshold) * 100}%` }} />
      </div>
      <p className="text-ink/70">
        {allyConditionText(def)} : {formatNumber(value)} / {formatNumber(progress.threshold)}
      </p>
      {!armedFor(game, next) && <p className="text-ink/70">{t('allies.revolverFirst', { level: next })}</p>}
    </div>
  )
}
