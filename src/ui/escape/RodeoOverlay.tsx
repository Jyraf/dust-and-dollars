import { useEffect, useRef } from 'react'
import { Sprite } from '../../assets/sprites'
import { companionAt } from '../../content/companions'
import { t, tList } from '../../i18n'
import { useRodeo, type Rodeo } from '../../store/rodeoStore'
import { companionTalent } from '../shop/companionText'
import { RodeoGame } from './RodeoGame'
import { useBoardWidth } from './useBoard'

/** Le rodéo d'un compagnon (GDD §6.7), puis sa fiche en tenue de mythe. */
export function RodeoOverlay() {
  const rodeo = useRodeo((s) => s.rodeo)
  if (!rodeo) return null
  return (
    <div role="dialog" aria-label={t('rodeo.title')} onMouseDown={(e) => e.preventDefault()} className="absolute inset-0 z-50 flex select-none flex-col bg-[#1c0f10]/85 text-paper">
      <header className="shrink-0 bg-bar px-3 py-2 text-center">
        <h2 className="font-western text-lg tracking-widest text-gold">{t('rodeo.title')}</h2>
        {rodeo.phase !== 'tamed' && <p className="mx-auto max-w-xl text-sm">{t('rodeo.hint')}</p>}
      </header>
      {rodeo.phase === 'tamed' ? <Tamed id={rodeo.id} /> : <Arena rodeo={rodeo} />}
    </div>
  )
}

function Arena({ rodeo }: { rodeo: Rodeo }) {
  const box = useRef<HTMLDivElement>(null), width = useBoardWidth(box), jokes = tList('rodeo.jokes')
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2 p-3">
      <p className="paper ui-tip shrink-0 rounded border-2 border-line px-3 py-1.5 text-center text-sm italic text-ink">
        {rodeo.falls ? jokes[(rodeo.falls - 1) % jokes.length] : t('rodeo.intro', { name: t(`companions.${rodeo.id}.name`) })}
      </p>
      <div className="relative min-h-0 w-full flex-1">
        <div ref={box} className="absolute inset-x-2 bottom-8 top-0" />
        <div className="absolute inset-0 flex flex-col items-center"><RodeoGame rodeo={rodeo} width={width} /></div>
      </div>
      <button type="button" disabled={rodeo.phase === 'held'} onClick={() => useRodeo.getState().leave()} className="shrink-0 rounded border border-paper/50 px-3 py-1 text-sm hover:bg-paper/10 disabled:invisible">
        {t('escape.leave')}
      </button>
    </div>
  )
}

function Tamed({ id }: { id: string }) {
  const shownAt = useRef(0)
  useEffect(() => { shownAt.current = performance.now() }, [])
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-3 text-center">
      <div className="fx-legend-flash pointer-events-none absolute inset-0 bg-white" />
      <div className="paper ui-tip fx-pop-in max-w-md rounded border-4 border-gold p-4 text-ink shadow-[4px_4px_0_rgba(59,36,22,0.6)]">
        <p className="font-western text-3xl font-bold text-good">{t('rodeo.tamed')}</p>
        <Sprite id={`companion.${id}.mythic`} className={`mx-auto my-2 ${id === 'giraffe' ? 'w-24' : 'w-44 max-sm:w-36'}`} />
        <p className="font-western text-xl font-bold">{t(`companions.${id}.name`)}</p>
        <p className="font-western text-accent">{t(`companions.${id}.title`)}</p>
        <p className="mt-2 text-sm font-bold">{companionTalent(companionAt(id, 1)!, 1)}</p>
        <p className="mt-1 text-sm italic">{t('rodeo.next')}</p>
        <button type="button" onClick={() => { if (performance.now() - shownAt.current > 350) useRodeo.getState().leave() }} className="mt-3 rounded bg-bar px-4 py-1 font-western text-gold hover:brightness-125">
          {t('escape.done')}
        </button>
      </div>
    </div>
  )
}
