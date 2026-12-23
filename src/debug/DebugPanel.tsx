import { useState, type ReactNode } from 'react'
import { ALLIES } from '../content/allies'
import { EVENTS, type EventId } from '../content/events'
import { bountyFor, bountyMultiplier, critChance, shotProduction } from '../core/formulas/combat'
import {
  achievementMultiplier,
  bossReactionBonus,
  costModifier,
  eventDurationMultiplier,
  eventFrequencyMultiplier,
  offlineSettings,
  productionMultiplier,
  rescueReactionBonus,
} from '../core/formulas/modifiers'
import { formatNumber } from '../core/numbers/format'
import { parseNumber } from '../core/numbers/parse'
import { t } from '../i18n'
import { DAY_MS } from '../content/daylight'
import { useDuel } from '../store/duelStore'
import { useUi } from '../store/uiStore'
import { useGame } from '../store/gameStore'

const SPEEDS = [1, 10, 100]
const TUMBLEWEED = 'tumbleweed'
const BUTTON = 'flex-1 rounded bg-sienna px-1 py-1 hover:bg-burnt disabled:opacity-40 disabled:hover:bg-sienna'

function Button({ onClick, active = false, disabled = false, children }: { onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={active ? 'flex-1 rounded bg-gold px-1 py-1 text-wood' : BUTTON}>
      {children}
    </button>
  )
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex gap-1">{children}</div>

/** Menu d'actions : choisir une option la déclenche, puis le menu revient à son libellé. */
function DebugSelect({ label, options, onPick }: { label: string; options: { id: string; name: string }[]; onPick: (id: string) => void }) {
  return (
    <select
      value=""
      aria-label={label}
      onChange={(e) => {
        onPick(e.target.value)
        e.target.blur()
      }}
      className="rounded bg-sienna px-1 py-1 hover:bg-burnt"
    >
      <option value="" disabled>
        {label}
      </option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  )
}

/** Montant saisi comme il s'affiche dans le jeu : « 33,2 billiards », « 1,5 Md », « 12 aa ». */
function AddAmount() {
  const [text, setText] = useState('')
  const amount = parseNumber(text)
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        if (amount) useGame.getState().debugAddDollars(amount)
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('debug.amountPlaceholder')}
        aria-label={t('debug.amount')}
        className="rounded bg-paper px-1.5 py-1 text-wood"
      />
      <button type="submit" disabled={!amount} className={BUTTON}>
        {text.trim() && !amount ? t('debug.amountInvalid') : t('debug.addAmount', { amount: amount ? formatNumber(amount) : '…' })}
      </button>
    </form>
  )
}

/** Modificateurs effectifs, toutes sources comprises. */
function Modifiers() {
  const game = useGame((s) => s.game)
  const offline = offlineSettings(game)
  const mult = (value: number) => `×${value < 1000 ? value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) : formatNumber(value)}`
  const rows: [string, string][] = [
    ['banditLevel', String(game.run.bandit.level)],
    ['shot', `${formatNumber(bountyFor(game).add(shotProduction(game)))} $`],
    ['crit', `${(critChance(game) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`],
    ['bounty', mult(bountyMultiplier(game).toNumber())],
    ['production', mult(productionMultiplier(game))],
    ['achievements', mult(achievementMultiplier(game))],
    ['cost', mult(costModifier(game))],
    ['eventFrequency', mult(eventFrequencyMultiplier(game))],
    ['eventDuration', mult(eventDurationMultiplier(game))],
    ['reaction', `+${bossReactionBonus(game)} / +${rescueReactionBonus(game)} ms`],
    ['offline', `${Math.round(offline.rate * 100)} %, ${offline.capHours} h`],
  ]
  return (
    <dl className="space-y-0.5 pt-1">
      {rows.map(([key, value]) => (
        <div key={key} className="flex justify-between gap-2">
          <dt className="text-paper/70">{t(`debug.modifiers.${key}`)}</dt>
          <dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Panneau debug (GDD §15.7). Visible en développement, ou en production après avoir tapé « yeehaw ». */
export function DebugPanel() {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState(false)
  const speed = useGame((s) => s.speed)
  const actions = useGame.getState()

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          actions.markDebugOpened()
        }}
        className="fixed bottom-2 left-2 z-50 rounded bg-wanted px-2 py-1 text-xs font-bold text-paper shadow"
      >
        🐞 {speed > 1 ? t('debug.speed', { speed }) : 'Debug'}
      </button>
    )
  }

  return (
    <div className="fixed bottom-2 left-2 z-50 flex max-h-[calc(100vh-1rem)] w-56 flex-col gap-1 overflow-y-auto rounded border-2 border-wanted bg-wood/95 p-2 text-xs text-paper shadow-lg">
      <div className="flex items-center justify-between">
        <span className="font-bold text-gold">{t('debug.title')}</span>
        <button type="button" onClick={() => setOpen(false)} className="px-1 hover:text-gold">
          ✕
        </button>
      </div>
      <Row>
        <Button onClick={() => actions.debugMultiplyDollars(10)}>{t('debug.multiply', { n: 10 })}</Button>
        <Button onClick={() => actions.debugMultiplyDollars(1000)}>{t('debug.multiply', { n: 1000 })}</Button>
      </Row>
      <AddAmount />
      <Row>
        {[10, 1_000].map((n) => (
          <Button key={n} onClick={() => actions.debugAddIngots(n)}>
            {t('debug.addIngots', { n })}
          </Button>
        ))}
      </Row>
      <Row>
        {SPEEDS.map((s) => (
          <Button key={s} active={speed === s} onClick={() => actions.setSpeed(s)}>
            ×{s}
          </Button>
        ))}
      </Row>
      <Row>
        {[1, 8, 48].map((hours) => (
          <Button key={hours} onClick={() => actions.debugOffline(hours)}>
            {t('debug.offline', { hours })}
          </Button>
        ))}
      </Row>
      <Row>
        <Button onClick={actions.debugRevealAll}>{t('debug.revealAll')}</Button>
        <Button onClick={actions.debugMaxEquipment}>{t('debug.maxEquipment')}</Button>
      </Row>
      <Row>
        <Button onClick={actions.debugCompanions}>{t('debug.companions')}</Button>
        <Button onClick={actions.debugCompanionLevel}>{t('debug.companionLevel')}</Button>
      </Row>
      <DebugSelect
        label={t('debug.events')}
        options={[...EVENTS.map((e) => ({ id: e.id as string, name: t(`events.${e.id}.name`) })), { id: TUMBLEWEED, name: t('events.tumbleweed') }]}
        onPick={(id) => (id === TUMBLEWEED ? actions.debugSpawnTumbleweed() : actions.debugSpawnEvent(id as EventId))}
      />
      <DebugSelect label={t('debug.kidnap')} options={ALLIES.map((a) => ({ id: a.id, name: t(`${a.i18nKey}.name`) }))} onPick={actions.debugKidnap} />
      <Row>
        <Button onClick={() => useUi.getState().shiftTime(DAY_MS / 4)}>{t('debug.time')}</Button>
        <Button onClick={() => useDuel.getState().startBossDuel()}>{t('debug.duel')}</Button>
      </Row>
      <Row>
        <Button active={details} onClick={() => setDetails(!details)}>
          {t('debug.showModifiers')}
        </Button>
      </Row>
      {details && <Modifiers />}
      <button
        type="button"
        className="rounded bg-wanted px-2 py-1 hover:brightness-110"
        onClick={() => {
          if (window.confirm(t('debug.resetConfirm'))) actions.resetAll()
        }}
      >
        {t('debug.reset')}
      </button>
      <p className="text-[10px] text-paper/60">{t('debug.autofire')}</p>
    </div>
  )
}
