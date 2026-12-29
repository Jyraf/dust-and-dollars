import { useEffect, useState } from 'react'
import { BUILDINGS } from '../../content/buildings'
import { GOVERNOR, LAWS, type LawId } from '../../content/laws'
import { ballotError, canLeave, governorOpen, ingotsForSignatures, isLawUnlocked, lawsClash, lawsCost, seats, signaturesFor, territoryIngots } from '../../core/engine/governor'
import { isForSale } from '../../core/formulas/buildings'
import { territoriesLeft } from '../../core/formulas/territory'
import { formatDuration, formatNumber } from '../../core/numbers/format'
import type { GameState, TerritoryRecord } from '../../core/state/types'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { Sprite } from '../../assets/sprites'
import { Decrees } from './Decrees'
import { lawText, signatures } from './lawText'

const heading = 'ui-heading mb-2 border-b border-line/40 font-western font-bold text-accent'

/** Le bureau de l'Union (GDD §10.7) : lois en vigueur, signatures, vote du prochain territoire, archives. */
export function GovernorPanel() {
  const game = useCalmGame()
  const seen = useGame((s) => s.seeGovernor)
  useEffect(seen, [seen])
  if (!governorOpen(game)) return <p className="py-6 text-center italic">{t('governor.locked')}</p>
  const { archive } = game.permanent.governor
  return (
    <div className="space-y-4 text-sm">
      <p className="text-center italic">{t(archive.length ? 'governor.introAgain' : 'governor.intro')}</p>
      {game.layer1.laws.length > 0 && (
        <section>
          <h3 className={heading}>{t('governor.inForce', { number: territoriesLeft(game) + 1 })}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {game.layer1.laws.map((id) => <li key={id} className="ui-card rounded border-2 border-line bg-surface p-2"><Law id={id as LawId} monopoly={game.layer1.monopoly} /></li>)}
          </ul>
        </section>
      )}
      <Count game={game} />
      <section>
        <h3 className={heading}>{t('decrees.title')}</h3>
        <Decrees game={game} />
      </section>
      <Vote game={game} />
      {archive.length > 0 && <Archive list={archive} />}
    </div>
  )
}

function Law({ id, monopoly }: { id: LawId; monopoly?: string }) {
  const { name, good, bad } = lawText(id, monopoly)
  return (
    <>
      <b className="block font-western text-base">{name}</b>
      <span className="block text-good">+ {good}</span>
      <span className="block text-alert">− {bad}</span>
    </>
  )
}

/** Signatures en poche, et ce que vaudrait un départ maintenant. */
function Count({ game }: { game: GameState }) {
  const ingots = territoryIngots(game), gain = signaturesFor(ingots), next = ingotsForSignatures(gain + 1)
  // Chaque signature demande trois fois plus : la jauge avance au rythme des multiplications, comme le compte.
  const previous = gain > 0 ? ingotsForSignatures(gain) : null
  const progress = previous ? ingots.div(previous).log(GOVERNOR.step) : ingots.div(next).toNumber()
  return (
    <section className="space-y-1 text-center">
      <p>
        {t('governor.gain')}
        <span className="block font-western text-2xl font-bold text-coin">+{signatures(gain)}</span>
      </p>
      <div className="mx-auto h-2.5 max-w-md overflow-hidden rounded border border-line bg-surface" role="progressbar" aria-valuenow={Math.floor(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-gold" style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }} />
      </div>
      <p className="text-xs text-ink/70">{t('governor.next', { now: formatNumber(ingots), next: formatNumber(next) })}</p>
      <p className="text-xs">{t('governor.use')}</p>
      <p className="font-bold">{t('governor.purse', { signatures: signatures(game.permanent.governor.signatures) })}</p>
    </section>
  )
}

function Vote({ game }: { game: GameState }) {
  const [laws, setLaws] = useState<LawId[]>([])
  const [monopoly, setMonopoly] = useState('')
  const [confirming, setConfirming] = useState(false)
  const leave = useGame((s) => s.leaveTerritory)
  const duelling = useGame((s) => s.eventsPaused)
  const closePanel = useUi((s) => s.closePanel)
  const ballot = { laws, monopoly }
  const error = ballotError(game, ballot)
  const ready = canLeave(game)
  const cost = lawsCost(game, laws)
  const most = seats(game), choice = most > GOVERNOR.seats ? t('governor.choice', { min: GOVERNOR.seats, max: most }) : String(most)
  const toggle = (id: LawId) => {
    setConfirming(false)
    // Une de trop remplace la plus ancienne.
    setLaws((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id].slice(-most)))
  }
  return (
    <section>
      <h3 className={heading}>{t('governor.vote', { choice })}</h3>
      <p className="mb-2 text-xs">{t('governor.voteHelp')}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LAWS.map(({ id, cost: price }) => {
          const on = laws.includes(id)
          return (
            <li key={id} className="flex flex-col">
              <button type="button" aria-pressed={on} onClick={() => toggle(id)} className={`ui-card flex flex-1 flex-col items-start justify-start rounded border-2 p-2 text-left ${on ? 'border-gold bg-highlight' : 'border-line bg-surface hover:bg-shade/50'}`}>
                <Law id={id} monopoly={monopoly} />
                <span className="mt-1 block text-xs font-bold text-coin">{on ? `✓ ${t('governor.voted')}` : isLawUnlocked(game, id) ? t('governor.free') : t('governor.price', { signatures: signatures(price) })}</span>
              </button>
              {id === 'monopoly' && on && (
                <select value={monopoly} aria-label={t('governor.building')} onChange={(e) => { setConfirming(false); setMonopoly(e.target.value) }} className="ui-chip mt-1 rounded border border-line bg-surface px-2 py-1">
                  <option value="" disabled className="bg-surface text-ink">{t('governor.building')}</option>
                  {BUILDINGS.filter((def) => isForSale(game, def)).map((def) => <option key={def.id} value={def.id} className="bg-surface text-ink">{t(`${def.i18nKey}.name`)}</option>)}
                </select>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-3 text-center">
        {confirming && !error && ready ? (
          <div ref={(box) => box?.scrollIntoView({ block: 'nearest' })} className="ui-card mx-auto max-w-xl space-y-2 rounded border-2 border-wanted bg-surface p-2">
            <p className="font-bold">{t('governor.confirm')}</p>
            <p className="text-xs">{t('governor.lost')}</p>
            <p className="text-xs">{t('governor.kept')}</p>
            <p className="text-xs font-bold">{t('governor.harsh', { less: formatNumber(1 / GOVERNOR.income) })}</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="ui-chip rounded border border-line px-3 py-1 font-bold hover:bg-shade/50">{t('prestige.cancel')}</button>
              <button type="button" disabled={duelling} onClick={() => leave(ballot) && closePanel()} className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110">{t('governor.confirmButton')}</button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" disabled={!!error || !ready || duelling} onClick={() => setConfirming(true)} className="ui-danger rounded bg-wanted px-4 py-1.5 font-western text-base font-bold text-paper hover:brightness-110 disabled:cursor-not-allowed disabled:bg-ink/30">{t('governor.leave')}</button>
            <p className="mt-1 text-xs italic text-ink/70">
              {!ready ? t('governor.tooPoor', { next: formatNumber(GOVERNOR.firstIngots) }) : lawsClash(laws) ? t('governor.errors.clash') : error ? t(`governor.errors.${error}`, { choice }) : cost > 0 ? t('governor.cost', { signatures: signatures(cost) }) : t('governor.advice')}
            </p>
          </>
        )}
      </div>
    </section>
  )
}

function Archive({ list }: { list: readonly TerritoryRecord[] }) {
  return (
    <section>
      <h3 className={heading}>{t('governor.archive')}</h3>
      <ol className="space-y-1.5">
        {[...list].reverse().map((r) => (
          <li key={r.number} className="flex justify-between gap-3">
            <span className="min-w-0">
              <b>{t('governor.territory', { number: r.number })}</b>
              <span className="block text-xs text-ink/70">{t('governor.record', { count: r.towns, duration: formatDuration(r.playTimeMs), ingots: formatNumber(r.ingots) })}</span>
              <span className="block text-xs italic">{r.laws.length ? r.laws.map((id) => lawText(id as LawId, r.monopoly).title).join(' · ') : t('governor.noLaws')}</span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-bold text-coin">+{signatures(r.signatures)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Les lois en vigueur, rappelées dans la rue. Un clic ouvre le bureau de l'Union. */
export function LawSign({ className = '' }: { className?: string }) {
  const laws = useGame((s) => s.game.layer1.laws), monopoly = useGame((s) => s.game.layer1.monopoly)
  if (laws.length === 0) return null
  return (
    <button type="button" onClick={() => { if (useUi.getState().panel !== 'governor') useUi.getState().togglePanel('governor') }} title={laws.map((id) => { const { title, good, bad } = lawText(id as LawId, monopoly); return `${title} : ${good} ${bad}` }).join('\n')} className={`pointer-events-auto flex w-full items-center gap-1.5 text-left text-[11px] font-bold leading-tight ${className}`}>
      <Sprite id="ui.decree" className="w-4 shrink-0" />
      <span className="min-w-0">{laws.map((id) => lawText(id as LawId, monopoly).title).join(' · ')}</span>
    </button>
  )
}
