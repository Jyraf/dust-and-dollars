import { STAGES } from '../../content/raid'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import type { Raid } from '../../sync/raid'
import { stageName } from './raidText'

/** Les étapes du siège côte à côte : passées, en cours (avec sa vie), à venir. */
export function StageBar({ raid, left }: { raid: Raid; left: number }) {
  return (
    <div className="flex gap-1 text-paper">
      {Array.from({ length: STAGES }, (_, i) => {
        const now = i === raid.stage, share = i < raid.stage ? 0 : now ? left / raid.hp : 1
        return (
          <div key={i} {...(now ? { role: 'progressbar', 'aria-label': t('raid.life'), 'aria-valuemin': 0, 'aria-valuemax': raid.hp, 'aria-valuenow': left } : {})}
            className={`relative h-5 min-w-0 overflow-hidden rounded border-2 bg-black/60 text-center ${now ? 'flex-[3] border-gold' : 'flex-1 border-gold/40'}`}>
            <span className={`block h-full transition-[width] duration-200 ${now ? 'bg-wanted' : 'bg-wanted/45'}`} style={{ width: `${100 * share}%` }} />
            <span className="absolute inset-0 truncate px-0.5 text-[11px] font-bold leading-4 tabular-nums [text-shadow:1px_1px_0_#2a1614]">
              {i < raid.stage ? '✓' : now ? <>{stageName(raid, i)} <span className="max-sm:hidden">· {formatNumber(left)}</span></> : <span className="max-sm:hidden">{stageName(raid, i)}</span>}
            </span>
          </div>
        )
      })}
    </div>
  )
}
