import { totalProduction } from '../../core/formulas/buildings'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'

export function Counter() {
  const dollars = useGame((s) => s.game.run.dollars)
  const perSecond = totalProduction(useCalmGame())

  return (
    <div className="text-center">
      <div className="whitespace-nowrap font-western text-[clamp(1.1rem,2.2vw,1.875rem)] font-bold leading-tight text-ink" data-testid="dollars">
        {formatNumber(dollars)} $
      </div>
      <div className="text-sm text-accent">
        {formatNumber(perSecond)} $ {t('hud.perSecond')}
      </div>
    </div>
  )
}
