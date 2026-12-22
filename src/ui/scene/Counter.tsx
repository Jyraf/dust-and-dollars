import { totalProduction } from '../../core/formulas/buildings'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'

export function Counter() {
  const dollars = useGame((s) => s.game.run.dollars)
  const perSecond = totalProduction(useGame((s) => s.game))

  return (
    <div className="text-center">
      <div className="whitespace-nowrap font-western text-[clamp(1.1rem,2.2vw,1.875rem)] font-bold leading-tight text-wood" data-testid="dollars">
        {formatNumber(dollars)} $
      </div>
      <div className="text-sm text-burnt">
        {formatNumber(perSecond)} $ {t('hud.perSecond')}
      </div>
    </div>
  )
}
