import { useRef, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { play } from '../../audio/sound'
import { Sprite } from '../../assets/sprites'
import { EVENT_TIMING } from '../../content/events'
import { pickBoss } from '../../core/engine/wall'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useDuel } from '../../store/duelStore'
import { useEscape } from '../../store/escapeStore'
import { useRodeo } from '../../store/rodeoStore'
import { useHeist } from '../../store/heistStore'
import { useRaid } from '../../store/raidStore'
import { useGame } from '../../store/gameStore'
import { useEffectsLayer } from '../effects/useEffectsLayer'
import { at, COACH_LANE, u } from './stage'

/** Ligne du sol où passent les roues de la diligence, en pixels de la scène. */
const COACH_Y = 250

/** Événements et virevoltants cliquables, au-dessus de la rue (GDD §9). */
export function EventsLayer() {
  const active = useGame((s) => s.events.active)
  const tumbleweed = useGame((s) => s.events.tumbleweed)
  const duel = useDuel((s) => s.duel !== null)
  const heist = useHeist((s) => s.heist !== null)
  const raid = useRaid((s) => s.fighting)
  const nugget = useGame((s) => s.events.nugget)
  const escaping = useEscape((s) => s.escape !== null)
  const riding = useRodeo((s) => s.rodeo !== null)
  const duelling = riding || duel || heist || raid || escaping
  const { layer, floatText, dropBills, puff } = useEffectsLayer()
  const ref = useRef<HTMLDivElement>(null)

  const position = (e: MouseEvent) => {
    const box = ref.current!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  // Le chef qui défie est celui du duel ; `x` est tiré au hasard à chaque apparition.
  const bosses = useGame((s) => s.game.permanent.bosses)
  const bossId = pickBoss(active?.x ?? 0, bosses).id

  const catchActive = (e: MouseEvent) => {
    e.preventDefault()
    const { x, y } = position(e)
    const caught = useGame.getState().catchEvent()
    if (!caught) return
    if (caught.id === 'gangBoss') {
      useDuel.getState().startBossDuel(bossId)
      return
    }
    if (caught.id === 'trainHeist') {
      useHeist.getState().start()
      return
    }
    floatText(x, y - 24, t(`events.${caught.id}.caught`), 'crit')
    if (caught.gain) {
      floatText(x, y, `+${formatNumber(caught.gain)} $`, 'money')
      dropBills(x, y, 12)
    }
  }

  const catchWeed = (e: MouseEvent) => {
    e.preventDefault()
    const { x, y } = position(e)
    const gain = useGame.getState().catchTumbleweed()
    if (!gain) return
    floatText(x, y, `+${formatNumber(gain)} $`, 'money')
    puff(x, y)
    dropBills(x, y, 3)
  }

  const pickNugget = (e: MouseEvent) => {
    e.preventDefault()
    const { x, y } = position(e)
    const gain = useGame.getState().catchNugget()
    if (!gain) return
    play('coins')
    floatText(x, y, `+${formatNumber(gain)} $`, 'jackpot')
    dropBills(x, y, 8)
  }

  const lane = document.getElementById(COACH_LANE)

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      {!duelling && tumbleweed && (
        <button
          key={tumbleweed.key}
          type="button"
          aria-label={t('events.tumbleweed')}
          onPointerDown={catchWeed}
          className="fx-cross pointer-events-auto absolute w-12 cursor-pointer p-1"
          style={{ top: `${84 + tumbleweed.y * 7}%`, animationDuration: `${EVENT_TIMING.tumbleweedVisibleMs}ms` }}
        >
          <Sprite id="fx.tumbleweed" className="fx-tumble w-full" />
        </button>
      )}

      {/* Posée par terre, au bord du chemin. */}
      {!duelling && nugget && (
        <button
          key={nugget.key}
          type="button"
          title={t('mythicAllies.nugget')}
          aria-label={t('mythicAllies.nugget')}
          onPointerDown={pickNugget}
          className="fx-pop-in pointer-events-auto absolute w-14 cursor-pointer p-2 drop-shadow-[0_0_8px_#ffe29a]"
          style={{ left: `${10 + nugget.x * 26}%`, top: '80%', opacity: nugget.leftMs < 1500 ? 0.5 : 1 }}
        >
          <Sprite id="event.nugget" className="fx-wiggle w-full" />
        </button>
      )}

      {!duelling && (active?.id === 'gangBoss' || active?.id === 'trainHeist') && (
        <div
          key={active.key}
          className="paper ui-tip fx-pop-in pointer-events-auto absolute left-1/2 top-1/4 max-sm:fixed flex w-60 max-w-[90%] -translate-x-1/2 flex-col items-center gap-2 rounded border-2 border-wanted p-3 text-center shadow-[4px_4px_0_rgba(59,36,22,0.6)]"
        >
          {active.id === 'trainHeist' ? <Sprite id="event.trainHeist" className="w-full" /> : <Sprite id={`boss.${bossId}`} className="w-28" />}
          {active.id === 'gangBoss' && !bosses[bossId] && <span className="rounded bg-gold px-1.5 text-xs font-bold text-wood">{t('wall.missing')}</span>}
          <p className="font-western font-bold text-accent">{active.id === 'trainHeist' ? t('events.trainAlert') : t('events.bossChallenge', { name: t(`bosses.${bossId}.name`) })}</p>
          <div className="flex gap-2">
            <button type="button" onClick={catchActive} className="ui-danger rounded bg-wanted px-3 py-1 font-bold text-paper hover:brightness-110">
              {t(active.id === 'trainHeist' ? 'events.join' : 'events.accept')}
            </button>
            <button
              type="button"
              onClick={() => useGame.getState().dismissEvent()}
              className="ui-chip rounded border border-line bg-surface px-3 py-1 hover:bg-shade/50"
            >
              {t(active.id === 'trainHeist' ? 'events.skip' : 'events.refuse')}
            </button>
          </div>
          <span className="text-xs text-ink/70">{Math.ceil(active.leftMs / 1000)} s</span>
        </div>
      )}

      {!duelling && active && active.id !== 'gangBoss' && active.id !== 'trainHeist' && active.id !== 'goldenCoach' && (
        <button
          key={active.key}
          type="button"
          title={t(`events.${active.id}.name`)}
          aria-label={t(`events.${active.id}.name`)}
          onPointerDown={catchActive}
          className="fx-pop-in pointer-events-auto absolute w-14 cursor-pointer drop-shadow-[0_0_10px_#ffe29a]"
          style={{ left: `${8 + active.x * 70}%`, top: `${20 + active.y * 28}%`, opacity: active.leftMs < 1500 ? 0.5 : 1 }}
        >
          <Sprite id={`event.${active.id}`} className="fx-wiggle w-full" />
        </button>
      )}
      {/* Roues sur le sable : la diligence traverse la rue dans la scène elle-même. */}
      {!duelling && active?.id === 'goldenCoach' && lane && createPortal(
        <button
          key={active.key}
          type="button"
          title={t('events.goldenCoach.name')}
          aria-label={t('events.goldenCoach.name')}
          onPointerDown={catchActive}
          className="fx-cross pointer-events-auto absolute cursor-pointer"
          style={{ ...at(0, COACH_Y - 60, 122), left: undefined, animationDuration: `${active.totalMs}ms` }}
        >
          <span className="absolute left-[3%] h-[14%] w-[94%] rounded-[50%] bg-[#3a1820]/45" style={{ top: u(54) }} />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} aria-hidden className="fx-dust-trail absolute rounded-full bg-[#ecd2a4]" style={{ ...at(-4, 52, 8), height: u(7), animationDelay: `${i * -225}ms` }} />
          ))}
          <Sprite id="event.goldenCoach" className="fx-roll relative w-full drop-shadow-[0_0_6px_#ffe29a]" />
        </button>,
        lane,
      )}
      {layer}
    </div>
  )
}
