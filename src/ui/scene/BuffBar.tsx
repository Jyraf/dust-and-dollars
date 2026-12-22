import { useRef } from 'react'
import { BUFFS, EVENTS, type BuffDef } from '../../content/events'
import { eventDurationMultiplier } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'

/** En dessous (ms), la barre rougit : le bonus va s'arrêter. */
const ENDING_MS = 5_000

/** Bonus temporaires actifs, compte à rebours et barre qui se vide, sous le compteur (GDD §9.2). */
export function BuffBar() {
  const buffs = useGame((s) => s.game.run.buffs)
  const active = BUFFS.filter((b) => buffs[b.id] > 0)
  if (active.length === 0) return null
  return (
    <ul className="mt-1 space-y-1">
      {active.map((b) => (
        <Buff key={b.id} def={b} left={buffs[b.id]} />
      ))}
    </ul>
  )
}

function Buff({ def, left }: { def: BuffDef; left: number }) {
  // Barre pleine = ce qu'il restait au dernier ramassage. Au rechargement, on repart de la durée normale du bonus.
  const usual = useGame((s) => usualAmount(def) * eventDurationMultiplier(s.game))
  const full = useRef(Math.max(left, usual))
  const before = useRef(left)
  if (left > before.current) full.current = left
  before.current = left

  const ending = def.unit === 'time' && left < ENDING_MS
  return (
    <li className="fx-pop-in overflow-hidden rounded border border-gold bg-wood text-xs text-paper">
      <div className="flex justify-between gap-2 px-2 py-0.5">
        <span>{t(`buffs.${def.id}`)}</span>
        <span className="shrink-0 font-bold tabular-nums text-gold">
          {def.unit === 'kills' ? t('buffs.kills', { count: left }) : countdown(left)}
        </span>
      </div>
      <div className="h-1.5 bg-black/40" aria-hidden>
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${ending ? 'bg-wanted' : 'bg-gold'}`}
          style={{ width: `${Math.min(100, (left / full.current) * 100)}%` }}
        />
      </div>
    </li>
  )
}

/** Quantité donnée par l'événement qui offre ce bonus. */
function usualAmount(def: BuffDef): number {
  const event = EVENTS.find((e) => e.effect.type === 'buff' && e.effect.buff === def.id)
  return event?.effect.type === 'buff' ? event.effect.amount : 1
}

function countdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
