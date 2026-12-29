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
import { formatDecimal, formatNumber } from '../core/numbers/format'
import { parseNumber } from '../core/numbers/parse'
import { t } from '../i18n'
import { DAY_MS } from '../content/daylight'
import { useRaid } from '../store/raidStore'
import { useDuel } from '../store/duelStore'
import { COMPANIONS } from '../content/companions'
import { useEscape } from '../store/escapeStore'
import { useRodeo } from '../store/rodeoStore'
import { MYTHIC_ALLIES } from '../content/mythicAllies'
import { useUi } from '../store/uiStore'
import { useCalmGame } from '../store/calm'
import { useGame } from '../store/gameStore'

const SPEEDS = [1, 10, 100]
const TUMBLEWEED = 'tumbleweed'
const BUTTON = 'ui-chip flex-1 rounded border border-line px-1 py-1 hover:bg-highlight disabled:opacity-40'

function Button({ onClick, active = false, disabled = false, children }: { onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={active ? 'ui-chip flex-1 rounded border border-line bg-bar px-1 py-1 text-gold' : BUTTON}>
      {children}
    </button>
  )
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-1">{children}</div>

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
      className="ui-chip rounded border border-line bg-surface px-1 py-1 hover:bg-highlight"
    >
      <option value="" disabled className="bg-surface text-ink">
        {label}
      </option>
      {options.map((o) => (
        <option key={o.id} value={o.id} className="bg-surface text-ink">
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
        className="rounded border border-line bg-surface px-1.5 py-1 text-ink placeholder:text-ink/60"
      />
      <button type="submit" disabled={!amount} className={BUTTON}>
        {text.trim() && !amount ? t('debug.amountInvalid') : t('debug.addAmount', { amount: amount ? formatNumber(amount) : '…' })}
      </button>
    </form>
  )
}

/** Modificateurs effectifs, toutes sources comprises. */
function Modifiers() {
  const game = useCalmGame()
  const offline = offlineSettings(game)
  const mult = (value: number) => `×${value < 1000 ? formatDecimal(value, 2) : formatNumber(value)}`
  const rows: [string, string][] = [
    ['banditLevel', String(game.run.bandit.level)],
    ['shot', `${formatNumber(bountyFor(game).add(shotProduction(game)))} $`],
    ['crit', `${formatDecimal(critChance(game) * 100, 1)} %`],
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
          <dt className="text-ink/70">{t(`debug.modifiers.${key}`)}</dt>
          <dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Panneau debug (GDD §15.7). Visible en développement, ou en production après avoir tapé « yeehaw ». */
export function DebugPanel() {
  const rehearsing = useRaid((s) => s.rehearsing)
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
        className="fixed bottom-2 left-2 z-50 max-sm:bottom-20 ui-chip ui-fab rounded border border-line bg-surface px-2 py-1 text-xs font-bold text-ink shadow"
      >
        🐞 {speed > 1 ? t('debug.speed', { speed }) : 'Debug'}
      </button>
    )
  }

  return (
    <div className="fixed bottom-2 left-2 z-50 flex max-h-[calc(100vh-1rem)] paper ui-frame w-64 flex-col gap-1 overflow-y-auto rounded border-2 border-line p-2 text-xs text-ink shadow-lg">
      <div className="flex items-center justify-between">
        <span className="font-western text-base font-bold text-accent">{t('debug.title')}</span>
        <button type="button" onClick={() => setOpen(false)} className="px-1 hover:text-accent">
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
        {(['pay', 'all', 'reset'] as const).map((action) => <Button key={action} onClick={() => actions.debugForge(action)}>{t(`debug.forge.${action}`)}</Button>)}
      </Row>
      <Row>
        <Button onClick={actions.debugCompanions}>{t('debug.companions')}</Button>
        <Button onClick={actions.debugCompanionLevel}>{t('debug.companionLevel')}</Button>
      </Row>
      <Row>
        {(['fill', 'all', 'reset'] as const).map((action) => <Button key={action} onClick={() => actions.debugBonds(action)}>{t(`debug.bonds.${action}`)}</Button>)}
      </Row>
      <DebugSelect label={t('debug.rodeo')} options={COMPANIONS.map((c) => ({ id: c.id, name: t(`companions.${c.id}.name`) }))} onPick={(id) => useRodeo.getState().start(id, true)} />
      <Row>
        <Button onClick={() => actions.debugTripsBack()}>{t('debug.trips')}</Button>
        {(['pay', 'open', 'reset'] as const).map((action) => <Button key={action} onClick={() => actions.debugLine(action)}>{t(`debug.line.${action}`)}</Button>)}
      </Row>
      <Row>
        {(['open', 'signatures'] as const).map((action) => <Button key={action} onClick={() => actions.debugGovernor(action)}>{t(`debug.governor.${action}`)}</Button>)}
      </Row>
      <DebugSelect
        label={t('debug.events')}
        options={[...EVENTS.map((e) => ({ id: e.id as string, name: t(`events.${e.id}.name`) })), { id: TUMBLEWEED, name: t('events.tumbleweed') }]}
        onPick={(id) => (id === TUMBLEWEED ? actions.debugSpawnTumbleweed() : actions.debugSpawnEvent(id as EventId))}
      />
      <Row>
        <DebugSelect label={t('debug.grandDuel')} options={ALLIES.map((a) => ({ id: a.id, name: t(`${a.i18nKey}.name`) }))} onPick={(id) => { actions.debugGrandDuel(id); useDuel.getState().startGrandDuel() }} />
        <DebugSelect label={t('debug.allyStar')} options={ALLIES.map((a) => ({ id: a.id, name: t(`${a.i18nKey}.name`) }))} onPick={(id) => { actions.debugAllyStar(id); useDuel.getState().startGrandDuel() }} />
        <DebugSelect label={t('debug.escape')} options={(['rosieLasso', 'gedeonBourde', 'ebenezerGrosSous', 'dynamiteDan'] as const).map((id) => ({ id, name: t(`escape.${MYTHIC_ALLIES[id].escape}.title`) }))} onPick={(id) => useEscape.getState().start(id, true)} />
      </Row>
      <Row>
        <Button onClick={() => actions.debugMythicAllies(true)}>{t('debug.mythicAll')}</Button>
        <Button onClick={() => actions.debugMythicAllies(false)}>{t('debug.mythicNone')}</Button>
        <Button onClick={actions.debugNugget}>{t('debug.nugget')}</Button>
      </Row>
      <DebugSelect label={t('debug.kidnap')} options={ALLIES.map((a) => ({ id: a.id, name: t(`${a.i18nKey}.name`) }))} onPick={actions.debugKidnap} />
      <Row>
        <Button onClick={() => useUi.getState().shiftTime(DAY_MS / 4)}>{t('debug.time')}</Button>
        <Button onClick={() => useDuel.getState().startBossDuel()}>{t('debug.duel')}</Button>
        <Button onClick={() => useRaid.getState().rehearse()}>{t('debug.raid')}</Button>
        {!rehearsing && <Button onClick={() => useRaid.getState().rehearse(3)}>{t('debug.raidTrain')}</Button>}
        {rehearsing && <Button onClick={() => useRaid.getState().skipStage()}>{t('debug.raidSkip')}</Button>}
        {rehearsing && <Button onClick={() => useRaid.getState().endRehearsal()}>{t('debug.raidEnd')}</Button>}
        <Button onClick={actions.debugMedals}>{t('debug.medals')}</Button>
        <Button onClick={() => actions.debugGolden()}>{t('debug.golden')}</Button>
        <Button onClick={() => actions.debugChests(10)}>{t('debug.chests')}</Button>
        <Button onClick={() => useUi.getState().toggleAllSkins()}>{t('debug.skins')}</Button>
      </Row>
      <Row>
        <Button active={details} onClick={() => setDetails(!details)}>
          {t('debug.showModifiers')}
        </Button>
      </Row>
      {details && <Modifiers />}
      <button
        type="button"
        className="ui-danger rounded bg-wanted px-2 py-1 font-bold text-paper hover:brightness-110"
        onClick={() => {
          if (window.confirm(t('debug.resetConfirm'))) actions.resetAll()
        }}
      >
        {t('debug.reset')}
      </button>
      <p className="text-[10px] text-ink/60">{t('debug.autofire')}</p>
    </div>
  )
}
