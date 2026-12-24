import { Sprite } from '../../assets/sprites'
import { t } from '../../i18n'
import { isDebugEnabled, useGame } from '../../store/gameStore'
import { friendsHere, siegeOpen, useRaid } from '../../store/raidStore'
import { useUi } from '../../store/uiStore'
import { percentLeft, stageName } from './raidText'

/** Le siège en cours, au bas de la rue (GDD §9.12). Un clic y entre ; s'il n'y en a pas, ouvre le panneau. */
export function RaidBanner() {
  const { raid, known, fighting, rehearsing, enter } = useRaid()
  const paused = useGame((s) => s.eventsPaused)
  const debug = useGame((s) => isDebugEnabled(s.game))
  const panel = useUi((s) => s.panel)
  if (!known || fighting || panel || paused) return null
  const friends = friendsHere(raid), open = siegeOpen(raid)
  return (
    <button
      type="button"
      onClick={() => (open ? enter() : useUi.getState().togglePanel('league'))}
      className={`ui-tip paper absolute bottom-2 left-2 z-30 ${debug ? 'sm:left-24' : ''} flex items-center gap-1.5 rounded border-2 px-2 py-0.5 text-left text-xs font-bold shadow-[2px_2px_0_rgba(59,36,22,0.5)] hover:brightness-105 ${friends ? 'border-wanted' : 'border-line'}`}
    >
      <Sprite id="raid.medal" className="w-4" />
      <span>
        {open ? t(rehearsing ? 'raid.trial' : 'raid.chip', { part: stageName(raid), percent: percentLeft(raid) }) : t('raid.chipReady')}
        {friends > 0 && <span className="block text-wanted">{t('raid.here', { count: friends })}</span>}
      </span>
    </button>
  )
}
