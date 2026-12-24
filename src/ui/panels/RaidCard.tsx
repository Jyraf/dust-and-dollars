import { Sprite } from '../../assets/sprites'
import { fightEnd, fightStart } from '../../content/raid'
import { formatDuration } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { myFighter, nextRaidAt, useRaid } from '../../store/raidStore'
import { useUi } from '../../store/uiStore'
import { clock, useServerClock } from '../scene/useServerClock'

/** Le combat en coop dans le panneau Rivaux (GDD §9.12) : sonner l'alerte, rejoindre, ou attendre la prochaine. */
export function RaidCard() {
  const { raid, phase, known, offline, busy, start, join } = useRaid()
  const medals = useGame((s) => s.game.permanent.raids.medals)
  const now = useServerClock(500)
  const running = !!raid && (phase === 'gather' || phase === 'fight')
  const joined = !!myFighter(raid)
  const wait = nextRaidAt(raid) - now
  const go = async (action: () => Promise<void>) => {
    await action()
    // La suite se passe dans la rue.
    if (myFighter(useRaid.getState().raid)) useUi.getState().closePanel()
  }
  const line = !known ? (offline ? t('raid.offline') : t('league.status.busy'))
    : running ? (phase === 'gather' ? t('raid.gather', { time: clock(fightStart(raid.startedAt) - now) }) : t('raid.late', { time: clock(fightEnd(raid.startedAt) - now) })) + ' ' + t('raid.present', { count: raid.fighters.length })
      : wait > 0 ? t('raid.next', { time: formatDuration(wait) }) : t('raid.ready')
  return (
    <section className="ui-card flex items-center gap-3 rounded border-2 border-line bg-surface p-2">
      <Sprite id="raid.fort" className="w-28 shrink-0 max-sm:w-20" />
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="flex flex-wrap items-center justify-between gap-x-2 font-western font-bold tracking-wide text-accent">
          {t('raid.title')}
          <span className="flex items-center gap-1 font-sans text-xs text-ink"><Sprite id="raid.medal" className="w-4" />{t('raid.owned', { count: medals })}</span>
        </h3>
        <p className="text-xs">{t('raid.pitch')} <button type="button" onClick={() => useUi.getState().togglePanel('wardrobe')} className="underline hover:text-accent">{t('raid.spend')}</button></p>
        <p role="status" className="text-xs font-bold">{line}</p>
        {known && !joined && (running || wait <= 0) && (
          <button type="button" disabled={busy} onClick={() => void go(running ? join : start)} className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110 disabled:opacity-50">
            {t(busy ? 'raid.launching' : running ? 'raid.join' : 'raid.launch')}
          </button>
        )}
      </div>
    </section>
  )
}
