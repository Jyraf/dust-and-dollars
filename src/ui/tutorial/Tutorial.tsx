import { BUFFS } from '../../content/events'
import { hasNextButton, tutorialStep, TUTORIAL_INTRO, type TutorialTarget } from '../../core/engine/tutorial'
import { t } from '../../i18n'
import { useDuel } from '../../store/duelStore'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'

/** Vrai quand la bulle du tuto montre cet élément. */
export const useTutorialTarget = (target: TutorialTarget): boolean => useGame((s) => tutorialStep(s.game)?.target === target)

/** Bulle du mini-tuto (GDD §14.8), sous le compteur : elle laisse jouer. */
export function Tutorial() {
  const step = useGame((s) => tutorialStep(s.game))
  const next = useGame((s) => step !== null && hasNextButton(s.game, step))
  const read = useGame((s) => s.readTutorialStep)
  const skip = useGame((s) => s.skipTutorial)
  const away = useGame((s) => s.offlineReport !== null)
  const duelling = useDuel((s) => s.duel !== null)
  const panel = useUi((s) => s.panel)
  const buffs = useGame((s) => BUFFS.filter((b) => s.game.run.buffs[b.id] > 0).length)
  if (!step || away || duelling || panel) return null
  const index = TUTORIAL_INTRO.indexOf(step)

  return (
    <aside
      key={step.id}
      role="status"
      aria-label={t('tutorial.label')}
      // Les bonus actifs allongent le compteur : la bulle descend pour ne pas les cacher.
      style={{ marginTop: `${buffs * 3}rem` }}
      className="paper ui-tip fx-pop-in pointer-events-none absolute [&_button]:pointer-events-auto left-2 top-[7.25rem] z-20 w-72 max-w-[calc(100%-1rem)] rounded border-2 border-line p-2.5 text-sm shadow-[3px_3px_0_rgba(59,36,22,0.5)] max-sm:left-1 max-sm:top-24 max-sm:w-auto max-sm:p-1.5 max-sm:text-xs"
    >
      <h2 className="font-western font-bold text-accent">{t(`tutorial.steps.${step.id}.title`)}</h2>
      <p className="mt-0.5">{t(`tutorial.steps.${step.id}.text`)}</p>
      <footer className="mt-2 flex items-center justify-between gap-2 max-sm:mt-1">
        {index >= 0 ? (
          <span className="flex gap-1" aria-label={`${index + 1} / ${TUTORIAL_INTRO.length}`}>
            {TUTORIAL_INTRO.map(({ id }, i) => (
              <span key={id} className={`size-2 rounded-full border border-line ${i <= index ? 'bg-gold' : ''}`} />
            ))}
          </span>
        ) : (
          <span />
        )}
        <span className="flex items-center gap-2">
          {index >= 0 && index < TUTORIAL_INTRO.length - 1 && (
            <button type="button" onClick={skip} className="text-xs text-ink/70 underline hover:text-ink">
              {t('tutorial.skip')}
            </button>
          )}
          {next && (
            <button type="button" onClick={() => read(step.id)} className="rounded bg-bar px-3 py-0.5 font-western text-gold hover:brightness-125">
              {t(index >= 0 && index < TUTORIAL_INTRO.length - 1 ? 'tutorial.next' : 'tutorial.done')}
            </button>
          )}
        </span>
      </footer>
    </aside>
  )
}
