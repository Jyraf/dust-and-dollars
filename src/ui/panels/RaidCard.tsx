import { Sprite } from '../../assets/sprites'
import { raidEnemy, STAGES } from '../../content/raid'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { friendsHere, siegeOpen, useRaid } from '../../store/raidStore'
import { useUi } from '../../store/uiStore'
import { enemyName, percentLeft, stageName } from '../scene/raidText'
import { StageBar } from '../scene/StageBar'

/** Le siège en coop dans le panneau Rivaux (GDD §9.12) : où il en est, y aller, ou lancer le suivant. */
export function RaidCard() {
  const { raid, known, offline, busy, launch, enter } = useRaid()
  const medals = useGame((s) => s.game.permanent.raids.medals)
  const paused = useGame((s) => s.eventsPaused)
  const open = siegeOpen(raid), friends = friendsHere(raid)
  const line = !known ? t(offline ? 'raid.offline' : 'league.status.busy')
    : open ? t('raid.line', { part: stageName(raid), n: raid.stage + 1, total: STAGES, percent: percentLeft(raid) })
      : raid ? t('raid.fallen', { name: enemyName(raid) }) : t('raid.ready')
  return (
    <section className="ui-card flex items-center gap-3 rounded border-2 border-line bg-surface p-2">
      <Sprite id={`raid.${raid ? raidEnemy(raid.number) : 'fort'}.${open ? raid.stage : 0}`} className="w-28 shrink-0 max-sm:w-20" />
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="flex flex-wrap items-center justify-between gap-x-2 font-western font-bold tracking-wide text-accent">
          {t('raid.title')}
          <span className="flex items-center gap-1 font-sans text-xs text-ink"><Sprite id="raid.medal" className="w-4" />{t('raid.owned', { count: medals })}</span>
        </h3>
        <p className="text-xs">{t('raid.pitch')} <button type="button" onClick={() => useUi.getState().togglePanel('wardrobe')} className="underline hover:text-accent">{t('raid.spend')}</button></p>
        {known && open && <StageBar raid={raid} left={raid.left} />}
        <p role="status" className="text-xs font-bold">{line}{open && <span className="block font-normal">{friends ? t('raid.here', { count: friends }) : t('raid.alone')}</span>}</p>
        {known && (
          <button type="button" disabled={busy || paused} onClick={() => (open ? enter() : void launch())} className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110 disabled:opacity-50">
            {t(busy ? 'raid.launching' : open ? 'raid.join' : raid ? 'raid.next' : 'raid.launch')}
          </button>
        )}
      </div>
    </section>
  )
}
