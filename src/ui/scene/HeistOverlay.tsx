import { useEffect, useState } from 'react'
import { HEIST } from '../../content/events'
import { heistGain } from '../../core/engine/events'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useHeist, type Heist } from '../../store/heistStore'

/** Consigne, compte à rebours et butin de l'attaque du train (GDD §9.10). Un clic n'importe où ramasse un sac. */
export function HeistOverlay() {
  const heist = useHeist((s) => s.heist)
  if (!heist) return null
  return (
    <div
      role="dialog"
      aria-label={t('heist.title')}
      onPointerDown={(e) => {
        // Chaque doigt compte, seulement le bouton gauche à la souris.
        if (e.button === 0) useHeist.getState().grab()
      }}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute inset-0 z-50 flex cursor-crosshair touch-none select-none flex-col overflow-hidden"
    >
      <header className="bg-bar px-3 py-2 text-center text-paper">
        <h2 className="font-western text-lg tracking-widest text-gold">{t('heist.title')}</h2>
        {heist.phase === 'over' ? <p className="font-western">{t('heist.done')}</p> : <Timer key={heist.phase} heist={heist} />}
      </header>
      <div className="flex flex-1 justify-center p-3 text-center">
        {heist.phase === 'ready' && (
          <div className="fx-pop-in mt-[4%] [text-shadow:2px_2px_0_#2a1614]">
            <p className="font-western text-4xl font-bold text-gold">{t('heist.ready')}</p>
            <p className="mt-3 rounded bg-wood/85 px-3 py-1 text-sm text-paper">{t('heist.instruction')}</p>
          </div>
        )}
        {heist.phase === 'grab' && <Tally bags={heist.bags} />}
        {heist.phase === 'over' && <Result heist={heist} />}
      </div>
    </div>
  )
}

function Timer({ heist: { phase, endsAt } }: { heist: Heist }) {
  const left = () => Math.max(0, endsAt - performance.now())
  const [ms, setMs] = useState(left)
  useEffect(() => {
    const timer = window.setInterval(() => setMs(left()), 100)
    return () => window.clearInterval(timer)
  }, [endsAt])
  const grabbing = phase === 'grab'
  const hurry = grabbing && ms < 3_000
  return (
    <div className="mx-auto mt-1 flex max-w-sm items-center gap-2" role="timer">
      <span className="h-3 flex-1 overflow-hidden rounded-full border border-gold/70 bg-black/40">
        <span className={`block h-full ${hurry ? 'bg-wanted' : 'bg-gold'}`} style={{ width: `${grabbing ? (100 * ms) / HEIST.grabMs : 100}%` }} />
      </span>
      <span className={`w-12 text-right font-western font-bold tabular-nums ${hurry ? 'text-[#ff9c88]' : ''}`}>{((grabbing ? ms : HEIST.grabMs) / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s</span>
    </div>
  )
}

function Tally({ bags }: { bags: number }) {
  const game = useGame((s) => s.game)
  return (
    <div className="mt-[2%] [text-shadow:2px_2px_0_#2a1614,-1px_-1px_0_#2a1614]" aria-live="off">
      <p key={bags} className="fx-tap font-western text-6xl font-bold text-gold">{bags}</p>
      <p className="font-western text-2xl font-bold text-paper">+{formatNumber(heistGain(game, bags))} $</p>
    </div>
  )
}

function Result({ heist: { bags, gain, record } }: { heist: Heist }) {
  const best = useGame((s) => s.game.permanent.stats.bestHeist)
  const line = bags === 0 ? 'none' : bags < 30 ? 'low' : bags < 60 ? 'good' : bags < 90 ? 'great' : 'insane'
  return (
    <div className="paper ui-tip fx-pop-in h-fit w-72 max-w-full rounded border-2 border-line p-4 shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
      <p className="font-western text-2xl font-bold text-accent">{t('heist.bags', { count: bags })}</p>
      {gain && <p className="mt-1 font-western text-xl font-bold text-good">+{formatNumber(gain)} $</p>}
      <p className="mt-1 text-sm italic">{t(`heist.lines.${line}`)}</p>
      <p className={`mt-1 text-sm font-bold ${record ? 'text-alert' : 'text-ink/70'}`}>{t(record ? 'heist.record' : 'heist.best', { count: best })}</p>
      <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => useHeist.getState().close()} className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold hover:brightness-125">
        {t('duel.continue')}
      </button>
    </div>
  )
}
