import { Sprite } from '../../assets/sprites'
import { ALLIES, ALLIES_BY_ID, ALLY_MAX_LEVEL, type AllyDef } from '../../content/allies'
import { canRescue, rescueReactionMs, rescueRules } from '../../core/engine/duels'
import { armedFor, kidnappingProgress, noticeVisible, rescueReady, safeInThisTown, rescueRetryMs } from '../../core/engine/allies'
import { allyLevel, allyStars, isBuilt, totalStars } from '../../core/formulas/modifiers'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { MYTHIC_ALLIES, STAR } from '../../content/mythicAllies'
import { canGrandDuel, canTrack, grandDuelMs, grandDuelReady, grandDuelRules, isMythicAlly, isTied, mythicDoneHere, mythicProgress, trackedAlly } from '../../core/engine/mythicAllies'
import { useDuel } from '../../store/duelStore'
import { useEscape } from '../../store/escapeStore'
import { useGame } from '../../store/gameStore'
import { useCalmGame } from '../../store/calm'
import { allyConditionText, allyEffectText, allyName, allyPowerText, kidnapperText } from './allyText'

/** Onglet Alliés (GDD §6.6) : avis d'enlèvement en haut, puis tous les alliés. */
export function AlliesTab() {
  const game = useCalmGame()
  // Ceux qu'on peut sauver tout de suite d'abord.
  const notices = ALLIES.filter((a) => noticeVisible(game, a.id)).sort((a, b) => Number(rescueReady(game, b.id)) - Number(rescueReady(game, a.id)))
  const nobodyYet = notices.length === 0 && ALLIES.every((a) => allyLevel(game, a.id) === 0)
  return (
    <div className="flex-1 overflow-y-auto p-2">
      <MythicCard />
      {notices.length > 0 && (
        <section className="mb-3">
          <h3 className="mb-1 font-western font-bold text-alert">{t('allies.notices')}</h3>
          {notices.map((def) => (
            <Notice key={def.id} def={def} />
          ))}
        </section>
      )}
      <p className="mb-2 text-xs italic text-ink/70">{t(nobodyYet ? 'allies.intro' : 'allies.hint')}</p>
      {ALLIES.filter((def) => !def.station || isBuilt(game, def.station) || allyLevel(game, def.id) > 0).map((def) => (
        <AllyRow key={def.id} def={def} />
      ))}
    </div>
  )
}

/** L'allié qu'on veut rendre mythique (GDD §6.8) : son objectif dans cette ville, puis le grand duel, puis ses liens. */
function MythicCard() {
  const game = useCalmGame()
  const id = trackedAlly(game)
  if (!id && !ALLIES.some((a) => canTrack(game, a.id))) return null
  const done = mythicDoneHere(game), stars = totalStars(game)
  const total = stars > 0 && <p className="mt-1 font-bold text-good">★ {t('mythicAllies.total', { count: stars, percent: formatNumber(stars * STAR.production * 100) })}</p>
  if (!id) {
    return (
      <section className="mb-3 ui-card rounded border-2 border-gold bg-surface p-2 text-xs">
        <h3 className="font-western text-base font-bold text-accent">{t('mythicAllies.title')}</h3>
        <p>{t(done ? 'mythicAllies.doneHere' : 'mythicAllies.intro')}</p>
        {total}
      </section>
    )
  }
  const def = ALLIES_BY_ID[id], { escape } = MYTHIC_ALLIES[id], tied = isTied(game, id), ready = grandDuelReady(game)
  const { value, threshold } = mythicProgress(game, id), { rounds, shields } = grandDuelRules(game), retry = rescueRetryMs(game, id)
  const kidnapper = kidnapperText(def, 1).name, mythic = isMythicAlly(game, id), star = allyStars(game, id) + 1
  return (
    <section className={`mb-3 ui-card rounded border-2 bg-surface p-2 text-xs shadow-[2px_2px_0_rgba(59,36,22,0.4)] ${ready || tied ? 'border-wanted' : 'border-gold'}`}>
      <h3 className="mb-1 font-western text-base font-bold text-accent">{t('mythicAllies.title')}</h3>
      <div className="flex gap-2">
        <Sprite id={`ally.${id}${mythic ? '.mythic' : tied || ready ? '.tied' : ''}`} className="w-14 shrink-0 self-start" />
        <div className="min-w-0 flex-1">
          <h4 className="font-western font-bold">{allyName(def)}</h4>
          {mythic && !done && <p className="font-bold text-accent">{t('mythicAllies.star', { star })}</p>}
          <p>{t(mythic && !done ? 'mythicAllies.starred' : 'mythicAllies.power', { text: allyPowerText(id, mythic ? (done ? star - 1 : star) : 0) })}</p>
          {tied ? <p className="mt-1 font-bold text-alert">{t('mythicAllies.tied')}</p>
            : ready ? (
              <>
                <p className="mt-1 font-bold text-alert">{t('mythicAllies.back', { name: kidnapper })}</p>
                <p className="text-ink/70">{mythic ? t('mythicAllies.starRules', { count: rounds, ms: grandDuelMs(game, id) }) : t('mythicAllies.rules', { count: rounds, ms: grandDuelMs(game, id), task: t(`mythicAllies.tasks.${escape}`) })}{shields > 0 && ` ${t('allies.duelShield')}`}</p>
              </>
            ) : done ? <p className="mt-1 text-good">{t('mythicAllies.doneHere')}</p>
              : <Goal def={def} value={value} threshold={threshold} />}
          {total}
        </div>
      </div>
      {(tied || ready) && (
        <button
          type="button"
          disabled={!tied && !canGrandDuel(game)}
          onClick={() => (tied ? useEscape.getState().start(id) : useDuel.getState().startGrandDuel())}
          className="mt-2 w-full ui-danger rounded bg-wanted py-1 font-western text-base font-bold text-paper hover:brightness-110 disabled:cursor-not-allowed disabled:bg-ink/40"
        >
          {tied ? t(`duel.toEscape.${escape}`) : retry > 0 ? t('allies.retry', { seconds: Math.ceil(retry / 1000) }) : t('mythicAllies.fight')}
        </button>
      )}
    </section>
  )
}

function Goal({ def, value, threshold }: { def: AllyDef; value: number; threshold: number }) {
  const shown = Math.min(value, threshold)
  return (
    <div className="mt-1">
      <div className="h-1.5 overflow-hidden rounded-sm bg-ink/20"><div className="h-full bg-sienna" style={{ width: `${(shown / threshold) * 100}%` }} /></div>
      <p className="text-ink/70">{allyConditionText(def)} : {formatNumber(shown)} / {formatNumber(threshold)}</p>
    </div>
  )
}

function Notice({ def }: { def: AllyDef }) {
  const game = useCalmGame()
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
  const game = useCalmGame()
  const level = allyLevel(game, def.id)
  const known = level > 0
  const progress = kidnappingProgress(game, def)
  const mythic = isMythicAlly(game, def.id), tracked = trackedAlly(game) === def.id
  return (
    <article className={`mb-2 flex gap-2 ui-card rounded border-2 p-2 ${mythic ? 'border-gold bg-surface shadow-[2px_2px_0_rgba(59,36,22,0.4)]' : known ? 'border-line bg-surface' : 'border-dashed border-line/40 bg-ink/10'}`}>
      <div className={`w-12 shrink-0 self-start ${known ? '' : 'opacity-40 brightness-0'}`}>
        <Sprite id={`ally.${def.id}${mythic ? '.mythic' : ''}`} className="w-full" />
      </div>
      <div className="min-w-0 flex-1 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="truncate font-western text-base font-bold">{known ? allyName(def) : t('allies.unknown')}</h4>
          {mythic ? <span className="shrink-0 rounded bg-bar px-1.5 font-western text-[11px] font-bold text-gold">{t('mythicAllies.badge')}{allyStars(game, def.id) > 0 && ` ★${allyStars(game, def.id)}`}</span> : <span className="shrink-0 text-gold drop-shadow-[1px_1px_0_#3b2416]" aria-label={`${level} / ${ALLY_MAX_LEVEL}`}>
            {'★'.repeat(level)}
            <span className="text-ink/30 drop-shadow-none">{'☆'.repeat(ALLY_MAX_LEVEL - level)}</span>
          </span>}
        </div>
        <p className="italic text-accent">{mythic ? t(`mythicAllies.${def.id}.title`) : t(known ? `${def.i18nKey}.description` : 'allies.unknownDescription')}</p>
        {known && <p className="font-bold">{allyEffectText(def, level)}</p>}
        {progress ? (
          <>
            <p className="text-ink/70">
              {t('allies.effectNext')} : {allyEffectText(def, level + 1)}
            </p>
            <Status def={def} progress={progress} />
          </>
        ) : (
          <>
            <p className={mythic ? 'font-bold' : 'text-ink/70'}>{t('mythicAllies.power', { text: allyPowerText(def.id, allyStars(game, def.id)) })}</p>
            {(tracked ? <p className="font-bold text-good">{t('mythicAllies.followed')}</p> : (
              <button type="button" disabled={!canTrack(game, def.id)} onClick={() => useGame.getState().trackAlly(def.id)} className="ui-chip mt-1 rounded border border-line bg-surface px-2 py-0.5 font-bold hover:bg-highlight disabled:opacity-40">
                {t(mythic ? 'mythicAllies.aim' : 'mythicAllies.follow')}
              </button>
            ))}
          </>
        )}
      </div>
    </article>
  )
}

function Status({ def, progress }: { def: AllyDef; progress: { value: number; threshold: number } }) {
  const game = useCalmGame()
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
