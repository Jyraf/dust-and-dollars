import { Sprite } from '../../assets/sprites'
import { ALLIES } from '../../content/allies'
import { BUILDINGS, type BuildingDef } from '../../content/buildings'
import {
  buildingOutput,
  buildingVisibility,
  nextMilestone,
  quotePurchase,
  totalProduction,
  visualTier,
} from '../../core/formulas/buildings'
import { formatNumber } from '../../core/numbers/format'
import { rescueReady } from '../../core/engine/allies'
import { tutorialStep } from '../../core/engine/tutorial'
import type { BuyMode } from '../../core/state/types'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { WithTooltip } from '../common/WithTooltip'
import { useUi, type ShopTab } from '../../store/uiStore'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { AlliesTab } from './AlliesTab'
import { EquipmentTab } from './EquipmentTab'

const MODES: BuyMode[] = [1, 10, 100, 'max']

const TABS: readonly { id: ShopTab; key: string }[] = [
  { id: 'buildings', key: 'B' },
  { id: 'equipment', key: 'E' },
  { id: 'allies', key: 'A' },
]

export function Shop() {
  const tab = useUi((s) => s.tab)
  const setTab = useUi((s) => s.setTab)
  const tip = useGame((s) => tutorialStep(s.game)?.target)
  const pointed: ShopTab | null = tip === 'building' ? 'buildings' : tip === 'equipment' || tip === 'allies' ? tip : null
  const notices = useGame((s) => ALLIES.filter((a) => rescueReady(s.game, a.id)).length)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="flex border-b-2 border-wood">
        {TABS.map(({ id, key }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            title={key}
            className={`flex-1 py-2 font-western ${tab === id ? 'bg-wood text-gold' : 'bg-sepia/60 text-wood/70 hover:bg-sepia'} ${pointed === id && tab !== id ? 'fx-target' : ''}`}
          >
            {t(`shop.tabs.${id}`)}
            {id === 'allies' && notices > 0 && (
              <span className="ml-1 rounded-full bg-wanted px-1.5 text-xs font-bold text-paper">{notices}</span>
            )}
          </button>
        ))}
      </nav>
      {tab === 'buildings' ? (
        <>
          <BuyModeBar />
          <div className="flex-1 overflow-y-auto p-2">
            {BUILDINGS.map((def, index) => (
              <BuildingRow key={def.id} def={def} index={index} />
            ))}
          </div>
        </>
      ) : tab === 'equipment' ? (
        <EquipmentTab />
      ) : (
        <AlliesTab />
      )}
    </div>
  )
}

function BuyModeBar() {
  const mode = useGame((s) => s.game.permanent.settings.buyMode)
  const setBuyMode = useGame((s) => s.setBuyMode)
  return (
    <div className="flex items-center gap-1 border-b border-wood/30 px-2 py-1.5 text-sm">
      <span className="mr-1 text-wood/70">{t('shop.buyMode')}</span>
      {MODES.map((m, i) => (
        <button
          key={m}
          type="button"
          onClick={() => setBuyMode(m)}
          title={`${i + 1}`}
          className={`rounded border border-wood px-2 py-0.5 font-bold ${mode === m ? 'bg-wood text-gold' : 'bg-paper hover:bg-sepia/50'}`}
        >
          {m === 'max' ? t('shop.max') : `×${m}`}
        </button>
      ))}
    </div>
  )
}

function BuildingRow({ def, index }: { def: BuildingDef; index: number }) {
  const game = useGame((s) => s.game)
  const buy = useGame((s) => s.buy)
  const pointed = useTutorialTarget('building') && index === 0
  const visibility = buildingVisibility(game, def, index)
  if (visibility === 'hidden') return null

  const count = game.run.buildings[def.id] ?? 0
  const quote = quotePurchase(game, def, game.permanent.settings.buyMode)

  if (visibility === 'silhouette') {
    return (
      <div className="mb-2 flex items-center gap-3 rounded border-2 border-dashed border-wood/40 bg-wood/10 p-2 opacity-80">
        <div className="w-14 shrink-0 brightness-0 opacity-40">
          <Sprite id={`${def.sprite}.1`} className="w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-western font-bold text-wood/60">{t('shop.unknown')}</div>
          <div className="text-xs italic text-wood/60">{t('shop.unknownDescription')}</div>
        </div>
        <div className="text-sm font-bold text-wood/60">{formatNumber(quote.cost)} $</div>
      </div>
    )
  }

  const perUnit = buildingOutput(game, def, 1)
  const total = buildingOutput(game, def, count)
  const all = totalProduction(game)
  const share = all.gt(0) ? total.div(all).mul(100).toNumber() : 0

  const tip = (
    <>
      <div className="font-western font-bold">{t(`${def.i18nKey}.name`)}</div>
      <div className="mb-1 text-xs italic text-burnt">{t(`${def.i18nKey}.description`)}</div>
      <div>{t('shop.eachProduces', { value: formatNumber(perUnit) })}</div>
      {count > 0 && <div>{t('shop.totalProduces', { value: formatNumber(total), share: share.toFixed(1).replace('.', ',') })}</div>}
      <div className="text-xs text-wood/70">{t('shop.nextMilestone', { next: nextMilestone(count) })}</div>
    </>
  )

  return (
    <WithTooltip tip={tip}>
      <button
        type="button"
        onClick={() => buy(def.id)}
        disabled={!quote.affordable}
        className={`mb-2 flex w-full items-center gap-3 rounded border-2 p-2 text-left shadow-[2px_2px_0_rgba(59,36,22,0.4)] transition ${
          quote.affordable
            ? 'border-wood bg-paper hover:-translate-y-px hover:bg-sun/60 active:translate-y-px'
            : 'cursor-not-allowed border-wood/40 bg-paper/60 text-wood/60'
        } ${pointed ? 'fx-target' : ''}`}
      >
        <div className="w-14 shrink-0">
          <Sprite id={`${def.sprite}.${Math.max(1, Math.min(5, visualTier(count)))}`} className="w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-western text-lg font-bold">{t(`${def.i18nKey}.name`)}</span>
            <span className="font-western text-2xl font-bold text-wood/70">{count}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className={`font-bold ${quote.affordable ? 'text-[#4f7a3a]' : 'text-wanted'}`}>
              {quote.amount > 1 && <span className="mr-1 text-wood/70">×{quote.amount}</span>}
              {formatNumber(quote.cost)} $
            </span>
          </div>
        </div>
      </button>
    </WithTooltip>
  )
}
