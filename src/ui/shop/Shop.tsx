import { memo } from 'react'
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
import { specialtyLevel } from '../../core/formulas/modifiers'
import { hasDecree } from '../../core/formulas/territory'
import { rescueReady } from '../../core/engine/allies'
import { ridesReady } from '../../core/engine/companions'
import { mythicCalls } from '../../core/engine/mythicAllies'
import { tutorialStep } from '../../core/engine/tutorial'
import type { BuyMode } from '../../core/state/types'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { WithTooltip } from '../common/WithTooltip'
import { useUi, type ShopTab } from '../../store/uiStore'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { AlliesTab } from './AlliesTab'
import { BuildingModel } from './BuildingModel'
import { CompanionsTab } from './CompanionsTab'
import { EquipmentTab } from './EquipmentTab'
import { HelperChip } from '../panels/Decrees'
import { ForemanButton } from '../panels/ForemanDialog'
import { usePhone } from '../usePhone'
import { specialtyText } from './specialty'

const MODES: BuyMode[] = [1, 10, 100, 'max']

const TABS: readonly { id: ShopTab; key: string }[] = [
  { id: 'buildings', key: 'B' },
  { id: 'equipment', key: 'E' },
  { id: 'allies', key: 'A' },
  { id: 'companions', key: 'C' },
]

export function Shop() {
  const tab = useUi((s) => s.tab)
  const openTab = useUi((s) => s.openTab)
  const tip = useGame((s) => tutorialStep(s.game)?.target)
  const pointed: ShopTab | null = tip === 'building' ? 'buildings' : tip === 'equipment' || tip === 'allies' ? tip : null
  const notices = useGame((s) => ALLIES.filter((a) => rescueReady(s.game, a.id)).length + Number(mythicCalls(s.game)))
  const rides = useGame((s) => ridesReady(s.game))
  const counts = { buildings: 0, equipment: 0, allies: notices, companions: rides }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="ui-tabs flex border-b-2 border-line max-sm:hidden">
        {TABS.map(({ id, key }) => (
          <button
            key={id}
            type="button"
            onClick={() => openTab(id)}
            title={key}
            className={`ui-tab flex-auto px-1 py-2 font-western text-[clamp(11px,1.15vw,16px)] max-sm:text-sm ${tab === id ? 'bg-bar text-gold' : 'bg-shade/60 text-ink/70 hover:bg-shade'} ${pointed === id && tab !== id ? 'fx-target' : ''}`}
          >
            {t(`shop.tabs.${id}`)}
            {counts[id] > 0 && (
              <span className="ml-1 rounded-full bg-wanted px-1.5 text-xs font-bold text-paper">{counts[id]}</span>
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
      ) : tab === 'companions' ? (
        <CompanionsTab />
      ) : (
        <AlliesTab />
      )}
    </div>
  )
}

function BuyModeBar() {
  const mode = useGame((s) => s.game.permanent.settings.buyMode)
  const setBuyMode = useGame((s) => s.setBuyMode)
  const hired = useGame((s) => hasDecree(s.game, 'foreman'))
  return (
    <div className="flex items-center gap-1 border-b border-line/30 px-2 py-1.5 text-sm">
      <span className={`mr-1 text-ink/70 ${hired ? 'max-sm:hidden' : ''}`}>{t('shop.buyMode')}</span>
      {MODES.map((m, i) => (
        <button
          key={m}
          type="button"
          onClick={() => setBuyMode(m)}
          title={`${i + 1}`}
          className={`ui-chip rounded border border-line px-2 py-0.5 font-bold ${mode === m ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`}
        >
          {m === 'max' ? t('shop.max') : `×${m}`}
        </button>
      ))}
      <HelperChip id="foreman" className="ml-auto" />
      {hired && <ForemanButton />}
    </div>
  )
}

const BuildingRow = memo(function BuildingRow({ def, index }: { def: BuildingDef; index: number }) {
  const game = useCalmGame()
  const buy = useGame((s) => s.buy)
  const phone = usePhone()
  const pointed = useTutorialTarget('building') && index === 0
  const visibility = buildingVisibility(game, def, index)
  if (visibility === 'hidden') return null

  const count = game.run.buildings[def.id] ?? 0
  const quote = quotePurchase(game, def, game.permanent.settings.buyMode)

  if (visibility === 'silhouette') {
    return (
      <div className="ui-card mb-2 flex items-center gap-3 rounded border-2 border-dashed border-line/40 bg-ink/10 p-2 opacity-80">
        <BuildingModel id={def.id} tier={1} hidden />
        <div className="min-w-0 flex-1">
          <div className="font-western font-bold text-ink/60">{t('shop.unknown')}</div>
          <div className="text-xs italic text-ink/60">{t('shop.unknownDescription')}</div>
        </div>
        <div className="text-sm font-bold text-ink/60">{formatNumber(quote.cost)} $</div>
      </div>
    )
  }

  // Sur téléphone, le prix et le gain tiennent sur une ligne : on voit plus de bâtiments d'un coup.
  const brief = phone ? 'short' : undefined
  const gain = buildingOutput(game, def, count + quote.amount).sub(buildingOutput(game, def, count))

  return (
    <WithTooltip tip={<BuildingTip def={def} />} touch="button">
      <button
        type="button"
        onClick={() => buy(def.id)}
        disabled={!quote.affordable}
        className={`ui-card mb-2 flex w-full items-center gap-3 rounded border-2 p-2 text-left max-sm:mb-1.5 max-sm:gap-2 shadow-[2px_2px_0_rgba(59,36,22,0.4)] transition ${
          quote.affordable
            ? 'border-line bg-surface hover:-translate-y-px hover:bg-highlight/60 active:translate-y-px'
            : 'cursor-not-allowed border-line/40 bg-surface/60 text-ink/60'
        } ${pointed ? 'fx-target' : ''}`}
      >
        <BuildingModel id={def.id} tier={Math.max(1, Math.min(5, visualTier(count)))} className="-my-1 w-20 max-sm:-my-2 max-sm:w-16" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-western text-lg font-bold leading-tight">{t(`${def.i18nKey}.name`)}</span>
            <span className="font-western text-2xl font-bold text-ink/70">{count}</span>
          </div>
          <div className="flex items-baseline justify-between gap-x-2 text-sm touch:flex-wrap">
            <span className={`font-bold touch:whitespace-nowrap ${quote.affordable ? 'text-good' : 'text-alert'}`}>
              {quote.amount > 1 && <span className="mr-1 text-ink/70">×{quote.amount}</span>}
              {quote.amount > 0 ? `${formatNumber(quote.cost, brief)} $` : t('shop.limit')}
            </span>
            <span className="hidden whitespace-nowrap pr-9 text-xs font-bold touch:inline">{quote.amount > 0 && t('shop.gain', { value: formatNumber(gain, brief) })}</span>
          </div>
        </div>
      </button>
    </WithTooltip>
  )
})

/** Détail d'un bâtiment. À part : il n'est calculé que lorsqu'on l'ouvre. */
function BuildingTip({ def }: { def: BuildingDef }) {
  const game = useCalmGame()
  const count = game.run.buildings[def.id] ?? 0
  const perUnit = buildingOutput(game, def, 1)
  const total = buildingOutput(game, def, count)
  const all = totalProduction(game)
  const share = all.gt(0) ? total.div(all).mul(100).toNumber() : 0
  const level = specialtyLevel(def, count)
  return (
    <>
      <div className="font-western font-bold">{t(`${def.i18nKey}.name`)}</div>
      <div className="mb-1 text-xs italic text-accent">{t(`${def.i18nKey}.description`)}</div>
      <div>{t('shop.eachProduces', { value: formatNumber(perUnit) })}</div>
      {count > 0 && <div>{t('shop.totalProduces', { value: formatNumber(total), share: share.toFixed(1).replace('.', ',') })}</div>}
      <div className="text-xs text-ink/70">{t('shop.nextMilestone', { next: nextMilestone(count) })}</div>
      <div className="mt-1 border-t border-line/30 pt-1">
        <div className="text-xs font-bold text-accent">{t('shop.specialty', { level })}</div>
        {level > 0 && <div>{specialtyText(def, level)}</div>}
        <div className="text-xs text-ink/70">{t('shop.specialtyNext', { count: (level + 1) * def.specialty.every, value: specialtyText(def, level + 1) })}</div>
      </div>
    </>
  )
}
