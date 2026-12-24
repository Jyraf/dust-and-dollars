import { useEffect, useRef, type PointerEvent } from 'react'
import { play } from '../../audio/sound'
import { Sprite } from '../../assets/sprites'
import { cannons, fightEnd, fightStart, RAID, raidEnemy } from '../../content/raid'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { hpLeft, useRaid, type RaidResult } from '../../store/raidStore'
import type { Raid } from '../../sync/raid'
import { useEffectsLayer } from '../effects/useEffectsLayer'
import { chiefOf, WEAK_SPOT } from './RaidCast'
import { clock, useServerClock } from './useServerClock'

/** Au doigt, la cible est plus large que son dessin. */
const REACH_PX = 24
const NAMES_SHOWN = 6

/** Vie, chrono, consignes et butin du combat en coop (GDD §9.12). Un clic n'importe où tire. */
export function RaidOverlay() {
  const fighting = useRaid((s) => s.fighting)
  const raid = useRaid((s) => s.raid)
  return fighting && raid ? <Fight raid={raid} /> : null
}

const onWeakSpot = (x: number, y: number): boolean => {
  const box = document.getElementById(WEAK_SPOT)?.getBoundingClientRect()
  return !!box && Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) <= Math.max(REACH_PX, box.width / 2)
}

export const enemyName = (startedAt: number): string => (raidEnemy(startedAt) === 'fort' ? t('raid.fort.name') : t('raid.gang.name', { name: t(`bosses.${chiefOf(startedAt)}.name`) }))

function Fight({ raid }: { raid: Raid }) {
  const { damage, stunnedUntil, result, offline } = useRaid()
  const now = useServerClock(100)
  const area = useRef<HTMLDivElement>(null)
  const { layer, floatText, dropBills } = useEffectsLayer()
  const elapsed = now - fightStart(raid.startedAt)
  const guns = result ? 'calm' : cannons(raid.startedAt, elapsed)
  const stunned = !result && now < stunnedUntil
  const name = enemyName(raid.startedAt)
  const ended = !result && now >= fightEnd(raid.startedAt)

  useEffect(() => {
    if (guns === 'warning') play('challenge')
    if (guns === 'firing') play('cannon')
  }, [guns])
  useEffect(() => {
    if (!result?.won || !area.current) return
    const { clientWidth, clientHeight } = area.current
    for (let i = 0; i < 4; i++) dropBills(clientWidth * (0.45 + i * 0.12), clientHeight * 0.45, 9)
  }, [result])

  const press = (e: PointerEvent) => {
    // Chaque doigt compte, seulement le bouton gauche à la souris.
    if (e.button !== 0 || !area.current) return
    const weak = onWeakSpot(e.clientX, e.clientY)
    if (useRaid.getState().shoot(weak) !== 'hit') return
    const box = area.current.getBoundingClientRect()
    floatText(e.clientX - box.left - 8 + (Math.random() - 0.5) * 24, e.clientY - box.top - 24, `−${weak ? RAID.weakDamage : 1}`, weak ? 'jackpot' : 'crit')
  }

  return (
    <div ref={area} role="dialog" aria-label={name} onPointerDown={press} onMouseDown={(e) => e.preventDefault()} className="absolute inset-0 z-50 flex cursor-crosshair touch-none select-none flex-col overflow-hidden">
      <header className="bg-bar px-3 py-1.5 text-center text-paper">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="truncate font-western text-lg tracking-widest text-gold max-sm:text-sm max-sm:tracking-normal">{name}</h2>
          <span role="timer" className={`font-western text-lg font-bold tabular-nums ${!result && RAID.fightMs - elapsed < 15_000 ? 'text-[#ff9c88]' : ''}`}>{result ? '' : clock(RAID.fightMs - elapsed)}</span>
        </div>
        <Life raid={raid} damage={damage} />
      </header>
      <Ranking raid={raid} damage={damage} />
      <div className="flex flex-1 justify-center px-3 pt-1 text-center">
        {result ? <Result result={result} enemy={raidEnemy(raid.startedAt)} /> : (
          <div className="[text-shadow:2px_2px_0_#2a1614,-1px_-1px_0_#2a1614]">
            {guns !== 'calm' ? (
              <p role="alert" className={`fx-pop-in font-western text-4xl font-bold max-sm:text-3xl ${guns === 'firing' ? 'text-[#ff8a5c]' : 'text-[#ff6a55]'}`}>{t(`raid.${guns}`)}</p>
            ) : ended ? <p className="font-western text-2xl font-bold text-paper">{t('raid.last')}</p>
              : elapsed < 7_000 && !stunned && <p className="fx-pop-in rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t('raid.instruction', { n: RAID.weakDamage })}</p>}
            {stunned && <p className="mt-1 font-western text-2xl font-bold text-gold">{t('raid.stunned')} <span className="block font-sans text-xs text-paper">{t('raid.stunnedText')}</span></p>}
            {offline && <p className="mt-1 rounded bg-wood/85 px-2 text-xs text-paper">{t('raid.lost')}</p>}
            {offline && now > fightEnd(raid.startedAt) + RAID.graceMs && <Leave label={t('raid.leave')} />}
          </div>
        )}
      </div>
      {layer}
    </div>
  )
}

function Life({ raid, damage }: { raid: Raid; damage: number }) {
  const left = hpLeft(raid, damage)
  return (
    <div className="relative mt-0.5 h-5 overflow-hidden rounded border-2 border-gold/70 bg-black/50" role="progressbar" aria-label={t('raid.life')} aria-valuemin={0} aria-valuemax={raid.hp} aria-valuenow={left}>
      <span className="block h-full bg-wanted transition-[width] duration-200" style={{ width: `${(100 * left) / raid.hp}%` }} />
      <span className="absolute inset-0 text-xs font-bold leading-4 tabular-nums [text-shadow:1px_1px_0_#2a1614]">{formatNumber(left)} / {formatNumber(raid.hp)}</span>
    </div>
  )
}

/** Qui a tapé combien ; ses propres tirs sont à jour tout de suite. */
function Ranking({ raid, damage }: { raid: Raid; damage: number }) {
  const list = raid.fighters.map((f) => (f.me ? { ...f, damage: Math.max(f.damage, damage) } : f)).sort((a, b) => b.damage - a.damage)
  const shown = list.filter((f, i) => i < NAMES_SHOWN || f.me)
  return (
    <ol className="flex flex-wrap justify-center gap-1 p-1.5 text-[11px] font-bold text-paper">
      {shown.map((f) => <li key={f.id} className={`flex max-w-36 gap-1 rounded px-1.5 ${f.me ? 'bg-gold text-wood' : 'bg-wood/80'}`}><span className="truncate">{f.name}</span><span className="tabular-nums">{f.damage}</span></li>)}
      {list.length > shown.length && <li className="rounded bg-wood/80 px-1.5">+{list.length - shown.length}</li>}
    </ol>
  )
}

const Leave = ({ label }: { label: string }) => (
  <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => useRaid.getState().close()} className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold [text-shadow:none] hover:brightness-125">{label}</button>
)

function Result({ result: { won, damage, reward }, enemy }: { result: RaidResult; enemy: 'fort' | 'gang' }) {
  return (
    <div className="paper ui-tip fx-pop-in h-fit w-80 max-w-full rounded border-2 border-line p-3 shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
      <p className="font-western text-xl font-bold text-accent">{t(`raid.${enemy}.${won ? 'won' : 'lost'}`)}</p>
      <p className="text-sm italic">{t(`raid.${enemy}.${won ? 'wonLine' : 'lostLine'}`)}</p>
      {reward ? (
        <>
          <p className="mt-1 font-western text-xl font-bold text-good">+{formatNumber(reward.gain)} $</p>
          <p className="flex items-center justify-center gap-1.5 font-bold"><Sprite id="raid.medal" className="w-5" />{t('raid.medals', { count: reward.medals })}</p>
          {reward.chest && <p className="font-bold text-coin">{t('raid.chest')}</p>}
        </>
      ) : <p className="mt-1 text-sm font-bold">{t(damage > 0 ? 'raid.paid' : 'raid.nothing')}</p>}
      <p className={`mt-1 text-sm ${reward?.record ? 'font-bold text-alert' : ''}`}>{t('raid.damage', { count: damage })}{reward?.record && ` · ${t('raid.record')}`}</p>
      <Leave label={t('duel.continue')} />
    </div>
  )
}
