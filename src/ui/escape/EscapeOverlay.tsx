import { useEffect, useMemo, useRef } from 'react'
import { Sprite } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { figure } from '../../assets/street/figures'
import { ALLIES_BY_ID } from '../../content/allies'
import { t, tList } from '../../i18n'
import { useEscape, type Escape } from '../../store/escapeStore'
import { allyName, allyPowerText } from '../shop/allyText'
import { FuseGame } from './FuseGame'
import { KnotsGame } from './KnotsGame'
import { LockGame } from './LockGame'
import { SafeGame } from './SafeGame'
import { useBoardWidth } from './useBoard'

const GAMES = { knots: KnotsGame, lock: LockGame, safe: SafeGame, fuse: FuseGame } as const

/** Libérer un allié après le grand duel (GDD §6.8) : son mini-jeu, puis son retour en tenue de mythe. */
export function EscapeOverlay() {
  const escape = useEscape((s) => s.escape)
  if (!escape) return null
  const { allyId, kind, phase } = escape
  return (
    <div role="dialog" aria-label={t(`escape.${kind}.title`)} onMouseDown={(e) => e.preventDefault()} className="absolute inset-0 z-50 flex select-none flex-col bg-[#1c0f10]/85 text-paper">
      <header className="shrink-0 bg-bar px-3 py-2 text-center">
        <h2 className="font-western text-lg tracking-widest text-gold">{t(`escape.${kind}.title`)}</h2>
        {phase !== 'free' && <p className="mx-auto max-w-xl text-sm">{t(`escape.${kind}.hint`)}</p>}
      </header>
      {phase === 'free' ? <Freed allyId={allyId} /> : <Board escape={escape} />}
    </div>
  )
}

function Board({ escape }: { escape: Escape }) {
  const box = useRef<HTMLDivElement>(null), width = useBoardWidth(box)
  const { allyId, kind, phase, slips, messy } = escape
  const Game = GAMES[kind]
  const line = useMemo(() => {
    const grumbles = tList('escape.grumble')
    return messy ? grumbles[slips % grumbles.length] : t(`mythicAllies.${allyId}.plea`)
  }, [messy, slips, allyId])
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2 p-3">
      <div className="flex w-full max-w-xl shrink-0 items-end justify-center gap-3">
        <div key={messy ? slips : 0} className={`w-16 shrink-0 sm:w-20 ${messy ? 'fx-pop-in' : ''}`}><Sprite id={`ally.${allyId}.${messy ? 'messy' : 'tied'}`} className="w-full" /></div>
        <p className="paper ui-tip mb-3 rounded border-2 border-line px-3 py-1.5 text-sm italic text-ink">«&nbsp;{line}&nbsp;»</p>
      </div>
      {/* La planche garde de la place pour sa ligne d'état. */}
      <div className="relative min-h-0 w-full flex-1">
        <div ref={box} className="absolute inset-x-2 bottom-8 top-0" />
        <div className="absolute inset-0 flex flex-col items-center"><Game escape={escape} width={width} /></div>
      </div>
      <button type="button" disabled={phase === 'opening'} onClick={() => useEscape.getState().leave()} className="shrink-0 rounded border border-paper/50 px-3 py-1 text-sm hover:bg-paper/10 disabled:invisible">
        {t('escape.leave')}
      </button>
    </div>
  )
}

function Freed({ allyId }: { allyId: string }) {
  const def = ALLIES_BY_ID[allyId], shownAt = useRef(0)
  useEffect(() => { shownAt.current = performance.now() }, [])
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-3 text-center">
      <div className="fx-legend-flash pointer-events-none absolute inset-0 bg-white" />
      <div className="paper ui-tip fx-pop-in max-w-md rounded border-4 border-gold p-4 text-ink shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
        <p className="font-western text-3xl font-bold text-good">{t('escape.freed')}</p>
        <PixelSprite canvas={figure(`${allyId}.mythic`)} className="mx-auto my-2 w-36 max-sm:w-28" />
        <p className="font-western text-xl font-bold">{allyName(def)}</p>
        <p className="font-western text-accent">{t(`mythicAllies.${allyId}.title`)}</p>
        <p className="mt-2 text-sm font-bold">{t('mythicAllies.power', { text: allyPowerText(allyId, 0) })}</p>
        <p className="mt-1 text-sm italic">«&nbsp;{t(`mythicAllies.${allyId}.free`)}&nbsp;»</p>
        {/* Le doigt qui vient de finir le mini-jeu ne doit pas fermer la fiche. */}
        <button type="button" onClick={() => { if (performance.now() - shownAt.current > 350) useEscape.getState().leave() }} className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold hover:brightness-125">
          {t('escape.done')}
        </button>
      </div>
    </div>
  )
}
