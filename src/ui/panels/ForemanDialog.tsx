import { BUILDINGS } from '../../content/buildings'
import { buildingVisibility, isForSale, visualTier } from '../../core/formulas/buildings'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { BuildingModel } from '../shop/BuildingModel'
import { HelperChip } from './Decrees'

const BUTTON = 'ui-chip rounded border border-line bg-surface px-2 py-0.5 font-bold hover:bg-shade/50'

/** Ouvre la fenêtre des consignes. */
export function ForemanButton({ label = false }: { label?: boolean }) {
  const open = useUi((s) => s.openForeman)
  return (
    <button type="button" title={t('decrees.orders.open')} aria-label={t('decrees.orders.open')} onClick={open} className={`${BUTTON} text-sm`}>
      {label ? t('decrees.orders.open') : '⚙\uFE0E'}
    </button>
  )
}

/** Consignes du Contremaître (GDD §10.7) : les bâtiments qu'il a le droit d'acheter. */
export function ForemanDialog() {
  const open = useUi((s) => s.foreman), duelling = useGame((s) => s.eventsPaused)
  return open && !duelling ? <Orders /> : null
}

function Orders() {
  const game = useCalmGame()
  const skips = useGame((s) => s.game.permanent.settings.foremanSkips), update = useGame((s) => s.updateSettings)
  const close = useUi((s) => s.closeForeman)
  // Un bâtiment jamais vu garde son mystère ; il sera accepté d'office.
  const known = BUILDINGS.filter((def, i) => isForSale(game, def) && (game.permanent.revealedBuildings.includes(def.id) || buildingVisibility(game, def, i) === 'revealed'))
  const allowed = known.filter(({ id }) => !skips.includes(id)).length
  const set = (id: string, on: boolean) => update({ foremanSkips: on ? skips.filter((x) => x !== id) : [...skips, id] })
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-wood/60 p-4 max-sm:p-2" onClick={close}>
      <div role="dialog" aria-modal aria-label={t('decrees.orders.title')} onClick={(e) => e.stopPropagation()} className="paper ui-tip fx-pop-in flex max-h-full w-[36rem] max-w-full flex-col gap-2 rounded border-2 border-line p-3 text-sm shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
        <div className="flex items-center justify-between">
          <h2 className="font-western text-xl font-bold text-accent max-sm:text-lg">{t('decrees.orders.title')}</h2>
          <button type="button" onClick={close} title={t('panel.close')} className="px-2 text-lg hover:text-accent">✕</button>
        </div>
        <p className="text-xs">{t('decrees.orders.help')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <HelperChip id="foreman" />
          <button type="button" onClick={() => update({ foremanSkips: [] })} className={BUTTON}>{t('decrees.orders.all')}</button>
          <button type="button" onClick={() => update({ foremanSkips: known.map((def) => def.id) })} className={BUTTON}>{t('decrees.orders.none')}</button>
          <span className="ml-auto text-xs font-bold">{t('decrees.orders.count', { done: allowed, total: known.length })}</span>
        </div>
        <ul className="grid min-h-0 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
          {known.map((def) => {
            const on = !skips.includes(def.id), count = game.run.buildings[def.id] ?? 0
            return (
              <li key={def.id}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => set(def.id, !on)} className={`ui-card flex h-full w-full items-center gap-1.5 rounded border-2 p-1.5 text-left ${on ? 'border-gold bg-highlight' : 'border-line/40 bg-surface opacity-60'}`}>
                  <BuildingModel id={def.id} tier={Math.max(1, Math.min(5, visualTier(count)))} className="-my-1 w-12" />
                  <span className="min-w-0 flex-1">
                    <b className="block break-words font-western text-xs leading-tight">{t(`${def.i18nKey}.name`)}</b>
                    <span className={`text-xs font-bold ${on ? 'text-good' : 'text-alert'}`}>{on ? `✓ ${t('decrees.orders.yes')}` : t('decrees.orders.no')}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
