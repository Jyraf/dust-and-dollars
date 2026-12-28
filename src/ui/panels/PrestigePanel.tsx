import { useState } from 'react'
import { Sprite } from '../../assets/sprites'
import { PRESTIGE_NODES, type NodeBranch, type NodeEffect, type PrestigeNodeDef } from '../../content/prestigeNodes'
import { affordableNodes, dollarsForIngots, ingotBonus, ingotGain, quoteNode, reachableNodes, totalIngots } from '../../core/formulas/prestige'
import { Decimal } from '../../core/numbers/decimal'
import { formatDecimal, formatDuration, formatNumber } from '../../core/numbers/format'
import type { GameState, TownRecord } from '../../core/state/types'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { WithTooltip } from '../common/WithTooltip'

const BRANCHES: readonly NodeBranch[] = ['economy', 'trigger', 'bounties', 'pioneer']
/** Améliorations citées dans l'aperçu avant fondation. */
const REACHABLE_SHOWN = 5
const ROOT = PRESTIGE_NODES.find((n) => n.branch === 'root')!

/** Panneau Prestige (GDD §10) : fondation, arbre d'améliorations, historique des villes. */
export function PrestigePanel() {
  const game = useCalmGame()
  const { layer1 } = game
  return (
    <div className="space-y-4 text-sm">
      <Foundation game={game} />
      <Tree game={game} />
      {layer1.history.length > 0 && <History towns={layer1.history} />}
    </div>
  )
}

const ingots = (count: Parameters<typeof formatNumber>[0]) => t('prestige.ingots', { n: formatNumber(count), count: new Decimal(count).toNumber() })

function Foundation({ game }: { game: GameState }) {
  const [confirming, setConfirming] = useState(false)
  const foundTown = useGame((s) => s.foundTown)
  const { layer1 } = game
  const bonus = ingotBonus(game)
  const gain = ingotGain(game).add(bonus)
  const ready = gain.gte(1)
  const earned = game.permanent.stats.totalEarned

  // Progression vers le lingot suivant, en dollars gagnés depuis le début de la partie.
  const total = totalIngots(earned)
  const target = layer1.ingotsEarned.gt(total) ? layer1.ingotsEarned.add(1) : total.add(1)
  const previous = dollarsForIngots(target.sub(1))
  const next = dollarsForIngots(target)
  const progress = Math.max(0, Math.min(1, earned.sub(previous).div(next.sub(previous)).toNumber()))

  const purse = layer1.ingots.add(gain)
  const reachable = ready ? reachableNodes(game, purse) : []

  return (
    <section className="space-y-2 text-center">
      <p>
        {t('prestige.gain')}
        <span className="block font-western text-2xl font-bold text-coin">+{ingots(gain)}</span>
        {bonus.gte(1) && <span className="block text-xs text-ink/70">{t('prestige.roads', { n: formatNumber(bonus) })}</span>}
      </p>
      <div>
        <div className="h-2.5 overflow-hidden rounded border border-line bg-surface" role="progressbar" aria-valuenow={Math.floor(progress * 100)}>
          <div className="h-full bg-gold" style={{ width: `${progress * 100}%` }} />
        </div>
        <p className="mt-0.5 text-xs text-ink/70">{t('prestige.next', { amount: formatNumber(Decimal.max(1, next.sub(earned))) })}</p>
      </div>

      {confirming && ready ? (
        <div className="space-y-2 ui-card rounded border-2 border-wanted bg-surface p-2">
          <p className="font-bold">{t('prestige.confirm', { town: layer1.townName })}</p>
          <p className="text-xs">{t('prestige.lost')}</p>
          <p className="text-xs">{t('prestige.kept')}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="ui-chip rounded border border-line px-3 py-1 font-bold hover:bg-shade/50">
              {t('prestige.cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
                foundTown()
              }}
              className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110"
            >
              {t('prestige.confirmButton')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!ready}
          onClick={() => setConfirming(true)}
          className="ui-danger rounded bg-wanted px-4 py-1.5 font-western text-base font-bold text-paper hover:brightness-110 disabled:cursor-not-allowed disabled:bg-ink/30"
        >
          {t('prestige.found')}
        </button>
      )}

      {ready ? (
        <p className="text-xs">
          {reachable.length > 0
            ? t('prestige.reachable', {
                names: reachable.slice(0, REACHABLE_SHOWN).map((n) => t(`nodes.${n.id}.name`)).join(', ') + (reachable.length > REACHABLE_SHOWN ? '…' : ''),
              })
            : t('prestige.nothingReachable')}
        </p>
      ) : null}
      <p className="text-xs italic text-ink/70">{t(ready ? 'prestige.advice' : 'prestige.locked')}</p>
    </section>
  )
}

function Tree({ game }: { game: GameState }) {
  const count = affordableNodes(game).length
  return (
    <section>
      <h3 className="flex items-baseline justify-between gap-2 ui-heading border-b border-line/40 font-western font-bold text-accent">
        {t('prestige.tree')}
        <span className="text-coin">{ingots(game.layer1.ingots)}</span>
      </h3>
      <p className="my-1 min-h-4 text-center text-xs font-bold text-good">{count > 0 && t('prestige.affordable', { count })}</p>
      <div className="flex flex-col items-center">
        <Node game={game} def={ROOT} />
        <Rope />
        <div className="h-1 w-3/4 rounded bg-sienna" />
      </div>
      <div className="grid grid-cols-4">
        {BRANCHES.map((branch) => (
          <div key={branch} className="flex flex-col items-center">
            {PRESTIGE_NODES.filter((n) => n.branch === branch).map((def) => (
              <div key={def.id} className="flex flex-col items-center">
                <Rope />
                <Node game={game} def={def} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

const Rope = () => <div aria-hidden className="h-3 w-1 bg-[repeating-linear-gradient(135deg,var(--color-sienna)_0_2px,var(--color-sepia)_2px_4px)]" />

/** Texte d'un effet cumulé sur `level` niveaux. */
function effectText({ type, value }: NodeEffect, level: number): string {
  let shown: number
  if (type === 'costMult') shown = (1 - value ** level) * 100
  else if (type.endsWith('Mult')) shown = value ** level
  else if (type === 'critAdd' || type === 'critCapAdd' || type === 'offlineRateAdd' || type === 'streakMaxAdd' || type === 'shotShareAdd') shown = value * level * 100
  else if (type === 'streakGraceAdd') shown = (value * level) / 1000
  else shown = value * level
  return t(`nodeEffects.${type}`, {
    value: shown < 1000 ? formatDecimal(shown, type.endsWith('Mult') ? 2 : type === 'goldenSecondsAdd' || type === 'shotShareAdd' ? 1 : 0) : formatNumber(shown),
  })
}

function Node({ game, def }: { game: GameState; def: PrestigeNodeDef }) {
  const buyNode = useGame((s) => s.buyNode)
  const { level, cost, unlocked, affordable } = quoteNode(game, def)
  const name = t(`nodes.${def.id}.name`)
  const tip = (
    <>
      <div className="font-western font-bold">
        {name} · {level}/{def.maxLevel}
      </div>
      <div className="mb-1 text-xs italic text-accent">{t(`nodes.${def.id}.description`)}</div>
      {level > 0 && def.effects.map((e) => <div key={e.type}>{effectText(e, level)}</div>)}
      {cost && (
        <div className={level > 0 ? 'mt-1 border-t border-line/30 pt-1' : ''}>
          <div className="font-bold">{t('prestige.nextLevel')}</div>
          {def.effects.map((e) => (
            <div key={e.type}>{effectText(e, level + 1)}</div>
          ))}
          <div className={`font-bold ${affordable ? 'text-good' : 'text-alert'}`}>{ingots(cost)}</div>
        </div>
      )}
      {!cost && <div className="font-bold text-coin">{t('prestige.maxed')}</div>}
      {!unlocked && def.parent && <div className="text-xs italic">{t('prestige.needsParent', { name: t(`nodes.${def.parent}.name`) })}</div>}
    </>
  )
  return (
    <WithTooltip tip={tip} touch="tap" action={cost ? { label: t('prestige.upgrade'), disabled: !affordable, run: () => buyNode(def.id) } : undefined}>
      <button
        type="button"
        aria-label={`${name} ${level}/${def.maxLevel}`}
        aria-disabled={!affordable}
        onClick={() => buyNode(def.id)}
        className={`flex w-11 flex-col items-center ${affordable ? '' : 'cursor-default'} ${unlocked ? '' : 'opacity-40 grayscale [.theme-dark_&]:opacity-75'}`}
      >
        <span
          className={`flex size-11 items-center justify-center overflow-hidden rounded-full border-2 p-1.5 ${
            affordable ? 'fx-glow border-gold bg-highlight hover:brightness-110' : !cost ? 'border-gold bg-gold/50' : level > 0 ? 'border-line bg-shade' : 'border-line/50 bg-surface [.theme-dark_&]:bg-shade'
          }`}
        >
          <Sprite id={def.sprite} className="max-h-full w-full" />
        </span>
        <span className="text-[10px] font-bold leading-tight">
          {level}/{def.maxLevel}
        </span>
      </button>
    </WithTooltip>
  )
}

function History({ towns }: { towns: readonly TownRecord[] }) {
  return (
    <section>
      <h3 className="mb-1 ui-heading border-b border-line/40 font-western font-bold text-accent">{t('prestige.history')}</h3>
      <ol className="space-y-1">
        {[...towns].reverse().map((town) => (
          <li key={town.number} className="flex justify-between gap-3">
            <span>
              <b>
                {town.number}. {town.name}
              </b>
              <span className="block text-xs text-ink/70">
                {t('prestige.townDetails', {
                  date: new Date(town.startedAt).toLocaleDateString('fr-FR'),
                  duration: formatDuration(town.playTimeMs),
                  earned: formatNumber(town.earned),
                })}
              </span>
            </span>
            <span className="whitespace-nowrap font-bold text-coin">+{ingots(town.ingots)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
