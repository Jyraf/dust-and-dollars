import { t } from '../i18n'
import { useGame } from '../store/gameStore'

/** Affiché quand le jeu a été ouvert dans un autre onglet (voir claimSave). */
export function TakenOverDialog() {
  const takenOver = useGame((s) => s.takenOver)
  if (!takenOver) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-wood/70 p-4">
      <div role="alertdialog" aria-modal aria-label={t('takenOver.title')} className="paper ui-tip flex w-80 max-w-full flex-col items-center gap-3 rounded border-2 border-line p-5 text-center">
        <h2 className="font-western text-xl font-bold text-accent">{t('takenOver.title')}</h2>
        <p>{t('takenOver.text')}</p>
        {/* Recharger relit la partie la plus récente et reprend la main. */}
        <button type="button" onClick={() => window.location.reload()} className="ui-danger rounded bg-wanted px-6 py-1.5 font-western text-lg font-bold text-paper hover:brightness-110">
          {t('takenOver.resume')}
        </button>
      </div>
    </div>
  )
}
