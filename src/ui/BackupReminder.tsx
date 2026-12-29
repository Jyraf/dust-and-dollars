import { useState } from 'react'
import { BUFFS } from '../content/events'
import { backupDue } from '../core/engine/backup'
import { tutorialStep } from '../core/engine/tutorial'
import { t } from '../i18n'
import { useGame } from '../store/gameStore'
import { useSync } from '../store/syncStore'
import { useUi } from '../store/uiStore'
import { downloadSave } from './saveFile'

/** Rappel de sauvegarde (GDD §15.5), à la place de la bulle du tuto quand celle-ci n'y est pas. */
export function BackupReminder() {
  const due = useGame((s) => s.offlineReport === null && backupDue(s.game) && tutorialStep(s.game) === null)
  const later = useGame((s) => s.backupLater)
  const buffs = useGame((s) => BUFFS.filter((b) => s.game.run.buffs[b.id] > 0).length)
  const duelling = useGame((s) => s.eventsPaused)
  const panel = useUi((s) => s.panel)
  // Reliée à un autre appareil, la partie est déjà en lieu sûr.
  const linked = useSync((s) => s.link !== null)
  // … sauf si elle n'arrive plus en ligne : le joueur doit le savoir avant de changer d'appareil.
  const stuck = useSync((s) => s.stuck)
  const [hidden, setHidden] = useState(false)
  const cut = linked && stuck && !hidden
  if (!(cut || (due && !linked)) || duelling || panel) return null
  return (
    <aside
      role="status"
      aria-label={t(cut ? 'backup.stuckTitle' : 'backup.title')}
      style={{ marginTop: `${buffs * 3}rem` }}
      className="paper ui-tip fx-pop-in pointer-events-none absolute [&_button]:pointer-events-auto left-2 top-[7.25rem] z-20 w-72 max-w-[calc(100%-1rem)] rounded border-2 border-line p-2.5 text-sm shadow-[3px_3px_0_rgba(59,36,22,0.5)] max-sm:left-1 max-sm:top-24 max-sm:w-auto max-sm:p-1.5 max-sm:text-xs"
    >
      <h2 className="font-western font-bold text-accent">{t(cut ? 'backup.stuckTitle' : 'backup.title')}</h2>
      <p className="mt-0.5">{t(cut ? 'backup.stuckText' : 'backup.text')}</p>
      <footer className="mt-2 flex items-center justify-end gap-3 max-sm:mt-1">
        <button type="button" onClick={() => (cut ? setHidden(true) : later())} className="text-xs text-ink/70 underline hover:text-ink">
          {t('backup.later')}
        </button>
        <button type="button" onClick={downloadSave} className="rounded bg-bar px-3 py-0.5 font-western text-gold hover:brightness-125">
          {t('backup.save')}
        </button>
      </footer>
    </aside>
  )
}
