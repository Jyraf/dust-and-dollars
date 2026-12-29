import { territoriesLeft } from '../core/formulas/territory'
import { ACHIEVEMENTS } from '../content/achievements'
import { formatDuration, formatNumber } from '../core/numbers/format'
import type { GameState } from '../core/state/types'
import { t } from '../i18n'
import { useGame } from '../store/gameStore'
import { useSync } from '../store/syncStore'

/** Deux parties différentes sur deux appareils : le joueur choisit laquelle continuer (GDD §15.10). */
export function SyncDialog() {
  const choice = useSync((s) => s.choice)
  const choose = useSync((s) => s.choose)
  const local = useGame((s) => (choice ? s.game : null))
  const duelling = useGame((s) => s.eventsPaused)
  if (!choice || !local || duelling) return null
  const remote = choice.remote.state
  const [mine, theirs] = [local.permanent.stats.totalEarned, remote.permanent.stats.totalEarned]
  const date = new Date(choice.updatedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-wood/60 p-4">
      <div role="dialog" aria-modal aria-label={t('sync.choiceTitle')} className="paper ui-tip fx-pop-in max-h-full w-[34rem] max-w-full space-y-3 overflow-y-auto rounded border-2 border-line p-4 text-sm shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
        <h2 className="text-center font-western text-xl font-bold text-accent">{t('sync.choiceTitle')}</h2>
        <p className="text-center">{t(choice.joining ? 'sync.choiceJoin' : 'sync.choiceBoth')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Side title={t('sync.here')} note={t('sync.now')} game={local} best={mine.gt(theirs)} onPick={() => void choose('local')} />
          <Side title={t('sync.online')} note={date} game={remote} best={theirs.gt(mine)} onPick={() => void choose('remote')} />
        </div>
        <p className="text-center text-xs text-ink/70">{t('sync.choiceUndo')}</p>
        {choice.joining && (
          <button type="button" onClick={() => void choose('cancel')} className="mx-auto block text-xs underline hover:text-accent">
            {t('options.cancel')}
          </button>
        )}
      </div>
    </div>
  )
}

function Side({ title, note, game, best, onPick }: { title: string; note: string; game: GameState; best: boolean; onPick: () => void }) {
  const { stats, achievements } = game.permanent
  const rows = [
    [t('sync.town'), `${game.layer1.townName} (n° ${game.layer1.townsFounded + 1}${territoriesLeft(game) ? t('governor.where', { number: territoriesLeft(game) + 1 }) : ''})`],
    [t('sync.fortune'), `${formatNumber(stats.totalEarned)} $`],
    [t('stats.achievements'), `${Object.keys(achievements).length} / ${ACHIEVEMENTS.length}`],
    [t('stats.playTime'), formatDuration(stats.playTimeMs)],
  ]
  return (
    <section className={`flex flex-col rounded border-2 bg-surface p-3 ${best ? 'border-good' : 'border-line/40'}`}>
      <h3 className="font-western font-bold">{title}</h3>
      <p className="text-xs text-ink/70">{note}{best && <b className="ml-2 text-good">{t('sync.ahead')}</b>}</p>
      <dl className="my-2 flex-1 space-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd className="text-right font-bold">{value}</dd></div>
        ))}
      </dl>
      <button type="button" onClick={onPick} className="rounded bg-bar px-3 py-1 font-western text-gold hover:brightness-125">{t('sync.pick')}</button>
    </section>
  )
}
