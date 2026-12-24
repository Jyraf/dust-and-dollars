import { Sprite } from '../../assets/sprites'
import { fightEnd, fightStart, raidEnemy } from '../../content/raid'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { myFighter, nextRaidAt, useRaid } from '../../store/raidStore'
import { useUi } from '../../store/uiStore'
import { enemyName } from './RaidOverlay'
import { clock, useServerClock } from './useServerClock'

/** L'alerte et le rassemblement du combat en coop, au bas de la rue (GDD §9.12) : la partie continue autour. */
export function RaidBanner() {
  const { raid, phase, known, fighting, busy, declined, join, decline } = useRaid()
  const paused = useGame((s) => s.eventsPaused)
  const panel = useUi((s) => s.panel)
  const now = useServerClock(500)
  if (!known || fighting || panel) return null
  const joined = !!myFighter(raid)

  if (!raid || phase === 'over' || phase === 'none') {
    if (now < nextRaidAt(raid) || paused) return null
    return (
      <button type="button" onClick={() => useUi.getState().togglePanel('league')} className="ui-tip paper absolute bottom-2 left-2 z-30 flex items-center gap-1.5 rounded border-2 border-line px-2 py-0.5 text-xs font-bold shadow-[2px_2px_0_rgba(59,36,22,0.5)] hover:brightness-105">
        <Sprite id="raid.medal" className="w-4" />{t('raid.chip')}
      </button>
    )
  }
  if (joined) {
    return (
      <p role="status" className="ui-tip paper pointer-events-none absolute bottom-2 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded border-2 border-gold px-2 py-1 text-sm font-bold shadow-[2px_2px_0_rgba(59,36,22,0.5)]">
        {phase === 'gather' ? `${t('raid.gather', { time: clock(fightStart(raid.startedAt) - now) })} · ${t('raid.present', { count: raid.fighters.length })}` : t('raid.soon')}
      </p>
    )
  }
  if (declined === raid.startedAt) return null
  const late = phase === 'fight'
  return (
    <div role="alert" className="paper ui-tip fx-pop-in absolute bottom-2 left-2 z-30 flex w-80 max-w-[calc(100%-4rem)] items-center gap-2 rounded border-2 border-wanted p-2 shadow-[3px_3px_0_rgba(59,36,22,0.6)]">
      <Sprite id={raidEnemy(raid.startedAt) === 'fort' ? 'raid.fort' : 'raid.wagon'} className="w-20 shrink-0 max-sm:w-14" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-western font-bold leading-tight text-accent">{t('raid.alert', { name: raid.starter })}</p>
        <p className="text-xs font-bold">{enemyName(raid.startedAt)}</p>
        <p className="text-xs">{t(late ? 'raid.late' : 'raid.alertText', { time: clock((late ? fightEnd : fightStart)(raid.startedAt) - now) })} {t('raid.present', { count: raid.fighters.length })}.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void join()} className="ui-danger rounded bg-wanted px-3 py-0.5 font-bold text-paper hover:brightness-110 disabled:opacity-50">{t('raid.join')}</button>
          <button type="button" onClick={decline} className="text-xs underline hover:text-accent">{t('raid.skip')}</button>
        </div>
      </div>
    </div>
  )
}
