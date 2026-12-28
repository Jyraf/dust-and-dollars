import { useState } from 'react'
import { Sprite } from '../../assets/sprites'
import { ALLIES } from '../../content/allies'
import { WALL } from '../../content/bosses'
import { wallSeries } from '../../core/engine/wall'
import { isBuilt } from '../../core/formulas/modifiers'
import { formatDecimal, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { WantedCard } from './WantedCard'

/** Mur des primes (GDD §9.6) : une affiche par chef battu, rangées par série. */
export function WallPanel() {
  const game = useCalmGame()
  // Les ravisseurs de la Ligne n'apparaissent qu'avec leur première gare.
  const series = wallSeries(game).filter((s) => !s.extra || ALLIES.some((a) => a.station && isBuilt(game, a.station)))
  const posters = series.filter((s) => !s.extra).flatMap((s) => s.posters)
  const found = posters.filter((p) => p.beaten > 0).length
  const complete = series.filter((s) => s.complete).length
  const full = found === posters.length
  const [card, setCard] = useState(false)
  if (card) return <WantedCard onBack={() => setCard(false)} />
  return (
    <div className="space-y-4 text-sm">
      <button type="button" onClick={() => setCard(true)} className="mx-auto block ui-danger rounded bg-wanted px-4 py-1.5 font-western font-bold text-paper hover:brightness-110">
        {t('wanted.open')}
      </button>
      <div className="text-center">
        <p className="font-western text-lg font-bold">{t('wall.progress', { count: found, total: posters.length })}</p>
        <p>{t('wall.bonus', { value: Math.round(complete * WALL.seriesBounty * 100) })}</p>
        <p className={full ? 'font-bold text-good' : 'text-ink/70'}>{t(full ? 'wall.full' : 'wall.fullGoal', { value: formatDecimal(WALL.fullProduction) })}</p>
        <p className="mt-1 text-xs italic text-ink/70">{t('wall.help')}</p>
      </div>
      {series.map((s) => (
        <section key={s.id}>
          <h3 className="mb-2 flex items-baseline justify-between gap-2 ui-heading border-b border-line/40 font-western font-bold text-accent">
            <span>{t(`wall.series.${s.id}`)}</span>
            <span className={`text-xs ${s.complete ? 'text-good' : 'text-ink/70'}`}>
              {s.complete ? t('wall.seriesDone', { value: WALL.seriesBounty * 100 }) : `${s.posters.filter((p) => p.beaten > 0).length} / ${s.posters.length}`}
            </span>
          </h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3">
            {s.posters.map((p) => <Poster key={p.id} id={p.id} beaten={p.beaten} kidnapper={s.id === 'kidnappers' || !!s.extra} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Poster({ id, beaten, kidnapper }: { id: string; beaten: number; kidnapper: boolean }) {
  const known = beaten > 0
  const name = known ? t(kidnapper ? `allies.${id}.kidnapper` : `bosses.${id}.name`) : t('wall.unknown')
  return (
    <li className={`relative flex flex-col items-center border-2 px-2 pb-2 pt-1 text-center shadow-[2px_2px_0_rgba(59,36,22,0.45)] ${known ? 'theme-light border-[#8a6a42] bg-[#ead2a0]' : 'border-dashed border-line/40 bg-shade/30'}`}>
      <span aria-hidden className="absolute left-1/2 top-0.5 size-1.5 -translate-x-1/2 rounded-full bg-[#5a4a42]" />
      <span className={`mt-1 font-western text-xl font-bold tracking-widest ${known ? 'text-[#5a2a16]' : 'text-ink/40'}`}>WANTED</span>
      {/* Portrait : le haut du dessin seulement */}
      <span className={`relative my-1 block aspect-[6/5] w-full overflow-hidden border ${known ? 'border-[#8a6a42] bg-[#d9b67c]' : 'border-line/30 bg-shade/40'}`}>
        <Sprite id={`boss.${id}`} className={`absolute left-[5%] top-[4%] w-[90%] ${known ? 'sepia-[0.25]' : 'opacity-35 brightness-0'}`} />
        {known && (
          <span className="absolute bottom-1 right-1 -rotate-12 border-2 border-wanted bg-[#ead2a0]/80 px-1 font-western text-[11px] font-bold text-alert">
            {beaten > 1 ? t('wall.beatenTimes', { count: formatNumber(beaten) }) : t('wall.beaten')}
          </span>
        )}
      </span>
      <span className="font-western text-xs font-bold leading-tight">{name}</span>
      {known && <span className="mt-0.5 text-[10px] italic leading-tight">{kidnapper ? t('wall.kidnapperCrime', { ally: t(`allies.${id}.name`).replace(/^L(?=e |a |’|')/, 'l') }) : t(`bosses.${id}.crime`)}</span>}
      {known && !kidnapper && <span className="mt-auto pt-1 font-western text-[11px] font-bold text-[#5a2a16]">{t(`bosses.${id}.reward`)}</span>}
    </li>
  )
}
