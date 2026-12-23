import { BALANCE } from '../../content/balance'
import { streakMultiplier } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'

/** Série de tirs (GDD §3.6) : la jauge monte à chaque tir. Sa place est réservée, pour que le compteur ne saute pas. */
export function StreakBar() {
  const streak = useGame((s) => s.game.run.streak)
  const bonus = useGame((s) => Math.round((streakMultiplier(s.game) - 1) * 100))
  const full = streak >= BALANCE.streakShots
  return (
    <div className={`mt-1 overflow-hidden rounded border bg-bar text-xs text-paper transition-opacity duration-300 ${full ? 'border-gold' : 'border-line'} ${streak > 0 ? '' : 'opacity-0'}`} aria-hidden={streak <= 0}>
      <div className="flex justify-between gap-2 px-2 py-0.5 max-sm:px-1">
        <span className="whitespace-nowrap">{t(full ? 'streak.full' : 'streak.name')}</span>
        <span className="truncate font-bold tabular-nums text-gold">{t('streak.bonus', { value: bonus })}</span>
      </div>
      <div className="h-1.5 bg-black/40">
        <div className={`h-full ${full ? 'bg-gold' : 'bg-sienna'}`} style={{ width: `${(streak / BALANCE.streakShots) * 100}%` }} />
      </div>
    </div>
  )
}
