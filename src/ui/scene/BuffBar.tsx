import { BUFFS } from '../../content/events'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'

/** Bonus temporaires actifs et leur compte à rebours, sous le compteur (GDD §9.2). */
export function BuffBar() {
  const buffs = useGame((s) => s.game.run.buffs)
  const active = BUFFS.filter((b) => buffs[b.id] > 0)
  if (active.length === 0) return null
  return (
    <ul className="mt-1 space-y-1">
      {active.map((b) => {
        const left = buffs[b.id]
        return (
          <li key={b.id} className="fx-pop-in flex justify-between gap-2 rounded border border-gold bg-wood px-2 py-0.5 text-xs text-paper">
            <span>{t(`buffs.${b.id}`)}</span>
            <span className="shrink-0 font-bold tabular-nums text-gold">
              {b.unit === 'kills' ? t('buffs.kills', { count: left }) : countdown(left)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function countdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
