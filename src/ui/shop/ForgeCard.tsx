import { townsEver } from '../../core/formulas/territory'
import { MYTHIC, MYTHICS } from '../../content/mythic'
import { forgeAmount, forgeCost, forgeMissing, forgeOpen, forgeReady, forgeStars, mythicCount } from '../../core/formulas/mythic'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'

/** Villes fondées à partir desquelles la Forge s'annonce. */
const TEASER_TOWNS = 3

/** La Forge (GDD §5.10), en tête de l'onglet Équipement : la cagnotte, puis « choisis une pièce ». */
export function ForgeCard() {
  const game = useCalmGame()
  const pay = useGame((s) => s.payForge)
  if (!forgeOpen(game)) {
    if (townsEver(game) < TEASER_TOWNS) return null
    return <p className="ui-card mb-2 rounded border-2 border-dashed border-line/40 bg-ink/10 p-2 text-center text-xs italic text-ink/70">{t('forge.locked', { town: MYTHIC.towns + 1 })}</p>
  }
  const cost = forgeCost(game), ready = forgeReady(game), stars = forgeStars(game), { forge } = game.permanent
  const percent = Math.min(100, forge.div(cost).mul(100).toNumber())
  return (
    <section className="fx-forge mb-2 rounded border-2 p-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-western text-lg font-bold">{t('forge.name')}</h3>
        <span className="shrink-0 text-xs font-bold">{t('forge.count', { count: mythicCount(game), total: MYTHICS.length })}</span>
      </div>
      <p className="text-xs">{t(ready ? (stars ? 'forge.pickStar' : 'forge.pick') : stars ? 'forge.hintStars' : 'forge.hint')}</p>
      <div role="progressbar" aria-label={t('forge.name')} aria-valuenow={Math.floor(percent)} aria-valuemin={0} aria-valuemax={100} className="my-1.5 h-3 overflow-hidden rounded border border-black/50 bg-black/40">
        <span className="fx-forge-fill block h-full" style={{ width: `${percent}%` }} />
      </div>
      {!ready && (
        <>
          <div className="mb-1.5 text-center text-xs font-bold">{t('forge.paid', { paid: formatNumber(forge), cost: formatNumber(cost) })}</div>
          <div className="flex gap-1">
            {[0.1, 0.5, 1].map((share) => {
              const amount = forgeAmount(game, share), last = amount.gte(forgeMissing(game))
              return (
                <button key={share} type="button" disabled={amount.lte(0)} onClick={() => pay(share)} className="fx-forge-pay min-w-0 flex-1 rounded border px-1 py-1 leading-tight disabled:cursor-not-allowed disabled:opacity-60">
                  <span className="block text-xs font-bold">{last ? t('forge.finish') : share === 1 ? t('line.all') : `${share * 100} %`}</span>
                  <span className="block truncate text-[11px]">{formatNumber(amount)} $</span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
