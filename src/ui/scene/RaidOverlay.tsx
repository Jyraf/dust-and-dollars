import { useEffect, useRef, type PointerEvent } from 'react'
import { play } from '../../audio/sound'
import { Sprite } from '../../assets/sprites'
import { RAID_STAGES, raidEnemy, weakDamage } from '../../content/raid'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { friendsHere, gunsNow, hpLeft, myFighter, useRaid, type RaidNews } from '../../store/raidStore'
import type { Raid } from '../../sync/raid'
import { useEffectsLayer } from '../effects/useEffectsLayer'
import { WEAK_SPOT } from './RaidCast'
import { enemyName } from './raidText'
import { StageBar } from './StageBar'
import { useServerClock } from './useServerClock'

/** Au doigt, la cible est plus large que son dessin. */
const REACH_PX = 24
/** Sur le train, elle court : un peu d'indulgence. */
const REACH_RUNNING_PX = 32
const NAMES_SHOWN = 6
const HELP_MS = 7_000, NEWS_MS = 4_500

/** Étapes, consignes et butin du siège en coop (GDD §9.12). Un clic n'importe où tire. */
export function RaidOverlay() {
  const fighting = useRaid((s) => s.fighting)
  const raid = useRaid((s) => s.raid)
  return fighting && raid ? <Fight raid={raid} /> : null
}

const onWeakSpot = (x: number, y: number, reach: number): boolean => {
  const box = document.getElementById(WEAK_SPOT)?.getBoundingClientRect()
  return !!box && Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) <= Math.max(reach, box.width / 2)
}

function Fight({ raid }: { raid: Raid }) {
  const { damage, stunnedUntil, enteredAt, calmUntil, news, won, offline } = useRaid()
  const now = useServerClock(100)
  const area = useRef<HTMLDivElement>(null)
  const { layer, floatText, dropBills } = useEffectsLayer()
  const guns = won ? 'calm' : gunsNow(raid, calmUntil, now)
  const stunned = !won && now < stunnedUntil
  const train = raidEnemy(raid.number) === 'train'
  const name = enemyName(raid), weak = weakDamage(friendsHere(raid))
  const fresh = !won && news && Date.now() - news.at < NEWS_MS ? news : null

  useEffect(() => {
    if (guns === 'warning') play(train ? 'whistle' : 'challenge')
    if (guns === 'firing') play(train ? 'tunnel' : 'cannon')
  }, [guns])
  useEffect(() => {
    if (!news || !area.current) return
    const { clientWidth, clientHeight } = area.current
    for (let i = 0; i < (won ? 4 : 2); i++) dropBills(clientWidth * (0.45 + i * 0.12), clientHeight * 0.45, 9)
  }, [news])

  const press = (e: PointerEvent) => {
    // Chaque doigt compte, seulement le bouton gauche à la souris.
    if (e.button !== 0 || !area.current) return
    const onSpot = onWeakSpot(e.clientX, e.clientY, train ? REACH_RUNNING_PX : REACH_PX)
    if (useRaid.getState().shoot(onSpot) !== 'hit') return
    const box = area.current.getBoundingClientRect()
    floatText(e.clientX - box.left - 8 + (Math.random() - 0.5) * 24, e.clientY - box.top - 24, `−${onSpot ? weak : 1}`, onSpot ? 'jackpot' : 'crit')
  }

  return (
    <div ref={area} role="dialog" aria-label={name} onPointerDown={press} onMouseDown={(e) => e.preventDefault()} className="absolute inset-0 z-50 flex cursor-crosshair touch-none select-none flex-col overflow-hidden">
      <header className="bg-bar px-3 py-1.5 text-center text-paper">
        <div className="mb-0.5 flex items-center justify-between gap-2">
          <h2 className="truncate font-western text-lg tracking-widest text-gold max-sm:text-sm max-sm:tracking-normal">{name} <span className="font-sans text-xs tracking-normal text-paper max-sm:hidden">{t('raid.number', { n: raid.number })}</span></h2>
          {!won && <Button onClick={() => useRaid.getState().leave()} className="shrink-0 border-2 border-gold !bg-gold text-sm !text-wood max-sm:text-xs">{`← ${t('raid.leave')}`}</Button>}
        </div>
        <StageBar raid={raid} left={hpLeft(raid, damage)} />
      </header>
      <Ranking raid={raid} damage={damage} />
      <div className="flex flex-1 justify-center px-3 pt-1 text-center">
        {won ? <Result raid={raid} news={news} /> : (
          <div className="[text-shadow:2px_2px_0_#2a1614,-1px_-1px_0_#2a1614]">
            {guns !== 'calm' ? (
              <p role="alert" className={`fx-pop-in font-western text-4xl font-bold max-sm:text-3xl ${guns === 'firing' ? 'text-[#ff8a5c]' : 'text-[#ff6a55]'}`}>{t(train && guns === 'firing' ? 'raid.tunnel' : `raid.${guns}`)}</p>
            ) : fresh ? <Broken raid={raid} news={fresh} />
              : now - enteredAt < HELP_MS && !stunned && <p className="fx-pop-in rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t(train ? 'raid.instructionTrain' : 'raid.instruction', { n: weak })}</p>}
            {stunned && <p className="mt-1 font-western text-2xl font-bold text-gold">{t('raid.stunned')} <span className="block font-sans text-xs text-paper">{t(train ? 'raid.stunnedTunnel' : 'raid.stunnedText')}</span></p>}
            {offline && <p className="mt-1 rounded bg-wood/85 px-2 text-xs text-paper">{t('raid.lost')}</p>}
          </div>
        )}
      </div>
      {layer}
    </div>
  )
}

/** Une étape vient de céder ; le combat continue derrière. */
function Broken({ raid, news: { stage, reward } }: { raid: Raid; news: RaidNews }) {
  const enemy = raidEnemy(raid.number)
  return (
    <div role="status" className="fx-pop-in">
      <p className="font-western text-3xl font-bold text-gold max-sm:text-2xl">{t(`raid.broken.${enemy}.${RAID_STAGES[enemy][stage]}`)}</p>
      {reward && <p className="inline-flex items-center gap-1.5 rounded bg-wood/85 px-3 py-0.5 font-bold text-paper [text-shadow:none]">+{formatNumber(reward.gain)} $ <Sprite id="raid.medal" className="w-4" />{t('raid.medals', { count: reward.medals })}</p>}
    </div>
  )
}

/** Qui a tapé combien ; ses propres tirs sont à jour tout de suite. Les absents sont en retrait. */
function Ranking({ raid, damage }: { raid: Raid; damage: number }) {
  const list = raid.fighters.map((f) => (f.me ? { ...f, damage: Math.max(f.damage, damage) } : f)).sort((a, b) => b.damage - a.damage)
  const shown = list.filter((f, i) => i < NAMES_SHOWN || f.me)
  return (
    <ol className="flex flex-wrap justify-center gap-1 p-1.5 text-[11px] font-bold text-paper">
      {shown.map((f) => <li key={f.id} className={`flex max-w-36 gap-1 rounded px-1.5 ${f.me ? 'bg-gold text-wood' : f.here ? 'bg-wood/80' : 'bg-wood/50 opacity-70'}`}><span className="truncate">{f.name}</span><span className="tabular-nums">{formatNumber(f.damage)}</span></li>)}
      {list.length > shown.length && <li className="rounded bg-wood/80 px-1.5">+{list.length - shown.length}</li>}
    </ol>
  )
}

const Button = ({ onClick, className = '', children }: { onClick: () => void; className?: string; children: string }) => (
  <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onClick} className={`rounded bg-bar px-3 py-0.5 font-western text-gold hover:brightness-125 ${className}`}>{children}</button>
)

function Result({ raid, news }: { raid: Raid; news: RaidNews | null }) {
  const { busy, damage, offline } = useRaid()
  const enemy = raidEnemy(raid.number), reward = news?.reward
  return (
    <div className="paper ui-tip fx-pop-in h-fit w-80 max-w-full rounded border-2 border-line p-3 shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
      <p className="font-western text-xl font-bold text-accent">{t(`raid.${enemy}.won`)}</p>
      <p className="text-sm italic">{t(`raid.${enemy}.wonLine`)}</p>
      {reward && (
        <>
          <p className="mt-1 font-western text-xl font-bold text-good">+{formatNumber(reward.gain)} $</p>
          <p className="flex items-center justify-center gap-1.5 font-bold"><Sprite id="raid.medal" className="w-5" />{t('raid.medals', { count: reward.medals })}</p>
          {reward.chest && <p className="font-bold text-coin">{t('raid.chest')}</p>}
        </>
      )}
      <p className="mt-1 text-sm">{t('raid.gone', { count: Math.max(damage, myFighter(raid)?.damage ?? 0) })}</p>
      {offline && <p className="mt-1 text-xs font-bold text-alert">{t('raid.offline')}</p>}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button onClick={() => void useRaid.getState().launch()}>{t(busy ? 'raid.launching' : 'raid.next')}</Button>
        <Button onClick={() => useRaid.getState().leave()}>{t('raid.leave')}</Button>
      </div>
    </div>
  )
}
