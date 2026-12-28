import { equipmentLevel } from '../core/formulas/modifiers'
import { formatDuration, formatNumber } from '../core/numbers/format'
import { t } from '../i18n'
import { useGame } from '../store/gameStore'
import { Billy, Horse } from './scene/Billy'

/** Fenêtre de retour après une absence (GDD §11). */
export function OfflineDialog() {
  const report = useGame((s) => s.offlineReport)
  const horse = useGame((s) => equipmentLevel(s.game, 'horse'))
  const dismiss = useGame((s) => s.dismissOfflineReport)
  if (!report) return null
  const capped = report.absenceMs > report.creditedMs

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-wood/60 p-4">
      <div
        role="dialog"
        aria-modal
        aria-label={t('offline.title')}
        className="paper ui-tip fx-pop-in flex w-80 max-w-full flex-col items-center gap-2 rounded border-2 border-line p-5 text-center shadow-[4px_4px_0_rgba(59,36,22,0.6)]"
      >
        <h2 className="font-western text-xl font-bold text-accent">{t('offline.title')}</h2>
        <div className="pointer-events-none flex items-end justify-center gap-2">
          <div className="w-20"><Billy /></div>
          {horse > 0 && <div className="w-32"><Horse /></div>}
        </div>
        <p>{t('offline.intro')}</p>
        <p className="font-western text-3xl font-bold text-good">+{formatNumber(report.gain)} $</p>
        <p className="text-sm">
          {t('offline.credited', { duration: formatDuration(report.creditedMs), rate: Math.round(report.rate * 100) })}
        </p>
        {report.shots.gt(0) && <p className="text-sm">{t('offline.turtle', { gain: formatNumber(report.shots) })}</p>}
        {capped && (
          <p className="text-sm italic text-ink/80">
            {t(horse > 0 ? 'offline.cappedHorse' : 'offline.cappedOnFoot', {
              cap: formatDuration(report.creditedMs),
              absence: formatDuration(report.absenceMs),
            })}
          </p>
        )}
        <button
          type="button"
          autoFocus
          onClick={dismiss}
          className="ui-danger mt-2 rounded bg-wanted px-6 py-1.5 font-western text-lg font-bold text-paper hover:brightness-110"
        >
          {t('offline.close')}
        </button>
      </div>
    </div>
  )
}
