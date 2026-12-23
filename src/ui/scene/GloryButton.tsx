import { gloryReady } from '../../core/engine/trinkets'
import { trinketValue } from '../../core/formulas/modifiers'
import { play } from '../../audio/sound'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'

/** Lance l'heure de gloire, si elle est prête (touche G). */
export function startGlory(): void {
  if (!gloryReady(useGame.getState().game) || useGame.getState().eventsPaused) return
  useGame.getState().startGlory()
  play('win')
}

/** Bouton de l'Étoile du shérif (GDD §5.9), sous la série : on choisit son moment. */
export function GloryButton() {
  const worn = useGame((s) => trinketValue(s.game, 'glory') > 0)
  const ready = useGame((s) => gloryReady(s.game))
  const running = useGame((s) => s.game.run.buffs.glory > 0)
  const seconds = useGame((s) => Math.ceil(s.game.run.gloryWaitMs / 1000))
  // Pendant l'heure de gloire, la barre du bonus suffit.
  if (!worn || running) return null
  const wait = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <button
      type="button"
      onClick={startGlory}
      disabled={!ready}
      title="G"
      className={`pointer-events-auto mt-1 w-full truncate rounded border px-2 py-0.5 text-xs font-bold ${ready ? 'fx-glow border-gold bg-gold text-[#3a2410] hover:brightness-110' : 'border-line bg-bar text-paper/60'}`}
    >
      ★ {t(ready ? 'glory.ready' : seconds > 0 ? 'glory.wait' : 'glory.needStreak', { time: wait })}
    </button>
  )
}
