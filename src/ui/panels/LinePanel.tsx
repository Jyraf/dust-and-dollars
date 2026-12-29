import { CONTRACT, CONTRACTS_BY_ID } from '../../content/contracts'
import { LINE, ROUTE, STATIONS_BY_ID, type StationDef } from '../../content/line'
import { contractProgress, contractsOf, dayNumber } from '../../core/engine/contracts'
import { eventGain } from '../../core/engine/events'
import { canFaceLegend, currentStation, depositAmount, isBuilt, isLineOpen, missing, type Currency } from '../../core/engine/line'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useDuel } from '../../store/duelStore'
import { useCalmGame } from '../../store/calm'
import { useUi } from '../../store/uiStore'
import { useGame } from '../../store/gameStore'
import { FoeSprite } from '../scene/FoeSprite'

/** La Ligne du Pacifique (GDD §10.8) : le trajet, la gare en chantier, puis ce que les gares ouvertes apportent. */
export function LinePanel() {
  const open = useGame((s) => isLineOpen(s.game))
  const current = useGame((s) => currentStation(s.game)?.id)
  const canyon = useGame((s) => isBuilt(s.game, 'canyon'))
  if (!open) return <p className="py-6 text-center italic">{t('line.locked', { count: LINE.unlockTowns })}</p>
  return (
    <div className="space-y-4 text-sm">
      <p className="text-center italic">{t('line.intro')}</p>
      <Route current={current} />
      {current && <Worksite def={STATIONS_BY_ID[current]} />}
      {canyon && <Contracts />}
      {canyon && <Scenery />}
      {!current && <p className="text-center text-ink/80">{t('line.finished')}</p>}
      {!current && <button type="button" onClick={() => useUi.getState().togglePanel('governor')} className="ui-chip mx-auto block rounded border border-line bg-surface px-3 py-1 font-bold hover:bg-shade/50">{t('governor.title')}</button>}
    </div>
  )
}

/** Le trajet : une voie posée jusqu'à la dernière gare ouverte, en pointillés ensuite. */
function Route({ current }: { current?: string }) {
  const line = useGame((s) => s.game.permanent.line)
  return (
    <ol className="flex">
      {ROUTE.map((id, i) => {
        const built = (line[id]?.builtAt ?? 0) > 0
        return (
          <li key={id} aria-current={id === current ? 'step' : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
            <span aria-hidden className={`absolute right-1/2 top-[13px] border-t-4 ${built ? 'border-good' : 'border-dashed border-line/50'} ${i === 0 ? 'w-1/2' : 'w-full'}`} />
            <span className={`relative grid size-7 place-items-center rounded-full border-2 border-line font-western font-bold ${built ? 'bg-good text-bar' : id === current ? 'bg-bar text-gold' : 'bg-surface text-ink/70'}`}>{built ? '✓' : i + 1}</span>
            <span className={`text-xs leading-tight max-sm:text-[10px] ${built || id === current ? 'font-bold' : 'text-ink/70'}`}>{t(`line.stations.${id}.name`)}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Worksite({ def }: { def: StationDef }) {
  const ready = useGame((s) => canFaceLegend(s.game, def.id))
  const defeats = useGame((s) => s.game.permanent.line[def.id].defeats)
  return (
    <section className="ui-card rounded border-2 border-line bg-surface p-3">
      <h3 className="font-western text-lg font-bold text-accent">{t(`line.stations.${def.id}.title`)}</h3>
      <p className="mb-3 italic">{t(`line.stations.${def.id}.lore`)}</p>
      <div className="flex gap-3 max-sm:flex-col">
        <div className="min-w-0 flex-1 space-y-3">
          <Fund def={def} currency="dollars" shares={[0.1, 0.5, 1]} />
          <Fund def={def} currency="ingots" shares={[0.1, 0.5, 1]} />
          <div>
            <h4 className="font-western font-bold">{t('line.rewards')}</h4>
            <ul className="list-inside list-disc">
              <li>{t('line.rewardProd', { value: def.prodMult })}</li>
              <li>{t('line.rewardScenery')}</li>
              <li>{t(`line.stations.${def.id}.novelty`)}</li>
              <li>{t('line.rewardChests', { count: LINE.chests })}</li>
            </ul>
          </div>
        </div>
        <div className="flex w-44 shrink-0 flex-col items-center text-center max-sm:w-full">
          <FoeSprite id={`legend.${def.id}`} className={`${def.id === 'plains' ? 'w-44' : 'w-28'} ${ready ? '' : 'opacity-40 brightness-0'}`} />
          <p className="mt-1 font-western font-bold">{ready ? t(`line.stations.${def.id}.legend`) : t('line.legendHidden')}</p>
          <p className="text-xs">{ready ? t(`line.stations.${def.id}.advice`) : t('line.legendWaits')}</p>
          {ready && (
            <button type="button" onClick={() => useDuel.getState().startLegend(def.id)} className="ui-danger mt-2 rounded bg-wanted px-4 py-1.5 font-western font-bold text-paper hover:brightness-110">
              {t(defeats > 0 ? 'line.retry' : 'line.fight')}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

/** Une jauge, et de quoi la remplir : les boutons disent ce qui sera vraiment versé. */
function Fund({ def, currency, shares }: { def: StationDef; currency: Currency; shares: readonly number[] }) {
  const game = useCalmGame()
  const deposit = useGame((s) => s.deposit)
  const total = def.cost[currency]
  const paid = game.permanent.line[def.id][currency]
  const done = missing(game, def.id, currency).lte(0)
  const percent = Math.min(100, paid.div(total).mul(100).toNumber())
  const unit = t(`line.unit.${currency}`)
  return (
    <div>
      <div className="flex justify-between gap-2">
        <span className="font-western font-bold">{t(`line.fund.${currency}`)}</span>
        <span className={done ? 'font-bold text-good' : ''}>{done ? t('line.paid') : `${formatNumber(paid)} / ${formatNumber(total)} ${unit}`}</span>
      </div>
      <div role="progressbar" aria-label={t(`line.fund.${currency}`)} aria-valuenow={Math.floor(percent)} aria-valuemin={0} aria-valuemax={100} className="my-1 h-3 overflow-hidden rounded border border-line bg-shade/60">
        <span className={`block h-full ${done ? 'bg-good' : 'bg-coin'}`} style={{ width: `${percent}%` }} />
      </div>
      {!done && (
        <div className="flex gap-1">
          {shares.map((share) => {
            const amount = depositAmount(game, def.id, currency, share), last = amount.gt(0) && amount.gte(missing(game, def.id, currency))
            return (
              <button key={share} type="button" disabled={amount.lte(0)} onClick={() => deposit(def.id, currency, share)} className="ui-chip min-w-0 flex-1 rounded border border-line bg-surface px-1 py-1 leading-tight hover:bg-shade/50 disabled:cursor-not-allowed disabled:opacity-60">
                <span className="block text-xs font-bold">{last ? t('forge.finish') : share === 1 ? t('line.all') : `${share * 100} %`}</span>
                <span className="block truncate text-[11px]">{formatNumber(amount)} {unit}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Contracts() {
  const game = useCalmGame()
  const { day, done } = game.permanent.contracts
  const ids = contractsOf(day || dayNumber(Date.now()))
  const all = ids.every((id) => done[id])
  return (
    <section>
      <h3 className="ui-heading mb-2 flex items-baseline justify-between gap-2 border-b border-line/40 font-western font-bold text-accent">
        <span>{t('contracts.title')}</span>
        <span className={`text-xs ${all ? 'text-good' : 'text-ink/70'}`}>{t(all ? 'contracts.allDone' : 'contracts.renew')}</span>
      </h3>
      <ul className="space-y-2">
        {ids.map((id) => {
          const { goal } = CONTRACTS_BY_ID[id]
          const value = contractProgress(game, id)
          return (
            <li key={id} className="ui-card rounded border-2 border-line bg-surface px-3 py-2">
              <div className="flex justify-between gap-2">
                <span className="font-bold">{t(`contracts.list.${id}`, { count: goal, goal: formatNumber(goal) })}</span>
                <span className={`shrink-0 ${done[id] ? 'font-bold text-good' : ''}`}>{done[id] ? t('contracts.done') : `${formatNumber(value)} / ${formatNumber(goal)}`}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded border border-line bg-shade/60"><span className={`block h-full ${done[id] ? 'bg-good' : 'bg-coin'}`} style={{ width: `${(100 * value) / goal}%` }} /></div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-center">{t('contracts.pay', { value: formatNumber(eventGain(game, CONTRACT.gain)) })}</p>
    </section>
  )
}

/** Décor de la rue : celui de la ville, ou celui d'une gare ouverte. */
function Scenery() {
  const scenery = useGame((s) => s.game.permanent.settings.scenery)
  const update = useGame((s) => s.updateSettings)
  const line = useGame((s) => s.game.permanent.line)
  const choices = ['', ...ROUTE.filter((id) => (line[id]?.builtAt ?? 0) > 0)]
  return (
    <section>
      <h3 className="ui-heading mb-2 border-b border-line/40 font-western font-bold text-accent">{t('line.scenery')}</h3>
      <div className="flex flex-wrap gap-1">
        {choices.map((id) => (
          <button key={id} type="button" aria-pressed={scenery === id} onClick={() => update({ scenery: id })} className={`ui-chip rounded border border-line px-3 py-1 font-bold ${scenery === id ? 'bg-bar text-gold' : 'bg-surface hover:bg-shade/50'}`}>
            {id ? t(`line.stations.${id}.name`) : t('line.sceneryTown')}
          </button>
        ))}
      </div>
    </section>
  )
}
