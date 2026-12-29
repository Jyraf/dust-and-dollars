import { useState } from 'react'
import { Sprite } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { figure } from '../../assets/street/figures'
import { ALLIES } from '../../content/allies'
import { EXPEDITION, LENGTHS, PLACES, PLACES_BY_ID, placeMs, type PlaceDef } from '../../content/expeditions'
import { hasCompanion } from '../../core/engine/companions'
import { canLeave, freeGuides, isBack, isIdeal, openPlaces, restingCompanions, suggestGroup, tripLeft, tripReward, tripSlots, type TripReport } from '../../core/engine/expeditions'
import { governorOpen } from '../../core/engine/governor'
import { companionStage, isMythicAlly } from '../../core/formulas/modifiers'
import { formatDuration, formatNumber } from '../../core/numbers/format'
import type { GameState, Trip } from '../../core/state/types'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { Landscape } from './Landscape'

const guideName = (id: string) => t(`${ALLIES.find((a) => a.id === id)!.i18nKey}.name`)
const guideSprite = (game: GameState, id: string) => `ally.${id}${isMythicAlly(game, id) ? '.mythic' : ''}`
const petName = (id: string) => t(`companions.${id}.name`)
const petSprite = (game: GameState, id: string) => `companion.${id}${companionStage(game, id) > 0 ? '.mythic' : ''}`
/** La girafe est bien plus haute que large. */
const petWidth = (id: string, usual: string, tall: string) => (id === 'giraffe' ? tall : usual)

/** Panneau « Expéditions » (GDD §10.10) : les retours, les voyages en cours, puis le prochain départ. */
export function ExpeditionsPanel() {
  const game = useCalmGame()
  const [reports, setReports] = useState<TripReport[]>([])
  const { trips } = game.permanent.expeditions, slots = tripSlots(game)
  const welcome = (startedAt: number) => {
    const report = useGame.getState().welcomeTrip(startedAt)
    if (report) setReports((all) => [report, ...all])
  }
  return (
    <div className="@container text-sm">
      <p className="mb-3 italic text-ink/70">{t('expeditions.intro')}</p>
      {reports.map((report) => <Report key={`${report.place}${report.guide}`} report={report} game={game} close={() => setReports((all) => all.filter((r) => r !== report))} />)}
      {trips.map((trip) => <Journey key={trip.startedAt} trip={trip} game={game} welcome={() => welcome(trip.startedAt)} />)}
      {trips.length < slots ? <Departure game={game} /> : <p className="mt-2 text-xs text-ink/70">{t(slots > 1 ? 'expeditions.fullTwo' : 'expeditions.full')}</p>}
      {slots === 1 && governorOpen(game) && <p className="mt-1 text-xs text-ink/70">{t('expeditions.governor')}</p>}
    </div>
  )
}

/** Le groupe dans son paysage. */
function Group({ game, place, guide, animals, away }: { game: GameState; place: string; guide: string; animals: readonly string[]; away?: boolean }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded border border-line @xl:w-84 @xl:self-start">
      <Landscape place={place} className="h-44 max-sm:h-36" />
      <div className="absolute inset-x-0 bottom-1 flex items-end justify-center gap-3">
        <span className={away ? 'fx-trek' : ''}><PixelSprite canvas={figure(`${guide}${isMythicAlly(game, guide) ? '.mythic' : ''}`)} className="!h-28 w-auto max-sm:!h-24" /></span>
        {animals.map((id, i) => (
          <span key={id} className={away ? 'fx-trek' : ''} style={{ animationDelay: `${(i + 1) * -190}ms` }}><Sprite id={petSprite(game, id)} className={petWidth(id, 'w-20 max-sm:w-16', 'w-14 max-sm:w-12')} /></span>
        ))}
      </div>
    </div>
  )
}

function Journey({ trip, game, welcome }: { trip: Trip; game: GameState; welcome: () => void }) {
  const place = PLACES_BY_ID[trip.place], now = Date.now(), back = isBack(trip, now), left = tripLeft(trip, now)
  const team = [guideName(trip.guide), ...trip.animals.map(petName)].join(', ')
  return (
    <section className={`mb-3 ui-card rounded border-2 bg-surface p-2 ${back ? 'border-gold' : 'border-line'}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="font-western text-base font-bold">{t(`line.stations.${trip.place}.name`)}</h3>
        <span className="shrink-0 font-bold">{back ? t('expeditions.back') : t('expeditions.left', { time: formatDuration(left) })}</span>
      </div>
      <div className="flex flex-col gap-x-3 @xl:flex-row">
      <Group game={game} place={trip.place} guide={trip.guide} animals={trip.animals} away={!back} />
      <div className="flex min-w-0 flex-1 flex-col justify-center">
      <p className="mt-1 text-ink/80">{team}</p>
      {back ? (
        <button type="button" onClick={welcome} className="mt-1 w-full rounded bg-bar py-1.5 font-western text-base font-bold text-gold fx-glow hover:brightness-110">{t('expeditions.welcome')}</button>
      ) : (
        <div className="mt-1 h-2.5 overflow-hidden rounded-sm border border-line bg-ink/20"><div className="h-full bg-gold" style={{ width: `${(1 - left / placeMs(place)) * 100}%` }} /></div>
      )}
      </div>
      </div>
    </section>
  )
}

function Report({ report, game, close }: { report: TripReport; game: GameState; close: () => void }) {
  const names = { guide: guideName(report.guide), animal: petName(report.animals[0]) }
  return (
    <section className="mb-3 ui-card rounded border-2 border-gold bg-surface p-2 fx-pop-in">
      <h3 className="mb-1 font-western text-base font-bold text-accent">{t('expeditions.report', { place: t(`line.stations.${report.place}.name`) })}</h3>
      <div className="flex flex-col gap-x-3 @xl:flex-row">
      <Group game={game} place={report.place} guide={report.guide} animals={report.animals} />
      <div className="min-w-0 flex-1">
      <p className="my-2 italic">{t(`expeditions.stories.${report.place}.${report.story}`, names)}</p>
      <ul className="space-y-0.5 font-bold">
        {report.animals.map((id) => <li key={id}>{t('expeditions.gotBond', { name: petName(id), value: formatNumber(report.bond) })}{report.stars.includes(id) && <span className="text-accent"> · {t('companions.star')}</span>}</li>)}
        <li>+{formatNumber(report.gain)} $</li>
        {report.chest && <li className="flex items-center gap-1.5"><Sprite id="ui.chest" className="w-6" />{t('expeditions.gotChest')}</li>}
      </ul>
      {report.ideal && <p className="text-xs text-good">{t('expeditions.idealDone')}</p>}
      </div>
      </div>
      <button type="button" onClick={close} className="ui-chip mt-2 w-full rounded border border-line bg-surface py-1 font-western font-bold hover:bg-shade/50">{t('expeditions.close')}</button>
    </section>
  )
}

/** Le prochain départ : une destination, et le groupe proposé d'office, à changer si on veut. */
function Departure({ game }: { game: GameState }) {
  const places = openPlaces(game)
  const [placeId, setPlace] = useState(places[0]?.id ?? '')
  const [chosen, setChosen] = useState<{ guide: string; animals: string[] } | null>(null)
  const place = PLACES_BY_ID[placeId]
  if (!place) return null
  const guides = freeGuides(game), resting = restingCompanions(game)
  // Un choix devenu impossible (allié parti, animal remis au travail) laisse la place à la proposition.
  const kept = chosen && guides.includes(chosen.guide) && chosen.animals.every((id) => resting.some((def) => def.id === id)) ? chosen : null
  const group = kept ?? suggestGroup(game, place)
  const reward = tripReward(game, place, group.animals)
  const toggle = (id: string) => {
    const animals = group.animals.includes(id) ? group.animals.filter((one) => one !== id) : [...group.animals, id].slice(-EXPEDITION.animals)
    setChosen({ ...group, animals })
  }
  const start = () => {
    useGame.getState().startTrip(placeId, group.guide, group.animals)
    setChosen(null)
  }
  return (
    <section>
      <h3 className="ui-heading mb-2 border-b border-line/40 font-western text-base font-bold text-accent">{t('expeditions.where')}</h3>
      <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
        {places.map((p) => <Place key={p.id} place={p} game={game} active={p.id === placeId} choose={() => { setPlace(p.id); setChosen(null) }} />)}
      </div>
      {places.length < PLACES.length && <p className="mt-1 text-xs text-ink/70">{t('expeditions.morePlaces')}</p>}

      <h3 className="ui-heading mb-2 mt-3 border-b border-line/40 font-western text-base font-bold text-accent">{t('expeditions.guide')}</h3>
      {guides.length === 0 ? <p className="text-xs text-ink/70">{t('expeditions.noGuide')}</p> : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {guides.map((id) => (
              <button key={id} type="button" title={guideName(id)} aria-label={guideName(id)} aria-pressed={group.guide === id} onClick={() => setChosen({ ...group, guide: id })} className={`ui-chip rounded border-2 p-1 ${group.guide === id ? 'border-gold bg-bar' : 'border-line/50 bg-surface hover:bg-shade/50'}`}>
                <Sprite id={guideSprite(game, id)} className="h-11 w-8" />
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs"><b>{group.guide && guideName(group.guide)}</b> <span className="text-ink/70">{t('expeditions.guideHelp')}</span></p>
        </>
      )}

      <h3 className="ui-heading mb-2 mt-3 border-b border-line/40 font-western text-base font-bold text-accent">{t('expeditions.animals')}</h3>
      {resting.length === 0 ? <p className="text-xs text-ink/70">{t('expeditions.noAnimal')}</p> : (
        <div className="grid grid-cols-3 gap-1.5 @md:grid-cols-4 @xl:grid-cols-6">
          {resting.map(({ id }) => {
            const on = group.animals.includes(id)
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} className={`ui-chip relative flex min-w-0 flex-col items-center justify-end rounded border-2 p-1 ${on ? 'border-gold bg-bar text-gold' : 'border-line/50 bg-surface hover:bg-shade/50'}`}>
                <span className="flex h-12 items-end"><Sprite id={petSprite(game, id)} className="max-h-full w-14" /></span>
                <span className="mt-0.5 line-clamp-2 w-full text-center text-[11px] leading-tight">{petName(id)}</span>
                {isIdeal(place, [id]) && <span className="text-[11px] font-bold leading-4">★ {t('expeditions.local')}</span>}
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-3 ui-card rounded border-2 border-line bg-surface p-2">
        <p className="font-bold">{t('expeditions.reward', { bond: formatNumber(reward.bond), gain: formatNumber(reward.gain) })}{reward.chest > 0 && ` · ${t(reward.chest === 1 ? 'expeditions.chest' : 'expeditions.maybeChest')}`}</p>
        <p className={`text-xs ${reward.ideal ? 'text-good' : 'text-ink/70'}`}>{t(reward.ideal ? 'expeditions.idealOn' : 'expeditions.idealOff')}</p>
        <button type="button" disabled={!canLeave(game, placeId, group.guide, group.animals)} onClick={start} className="mt-2 w-full rounded bg-bar py-1.5 font-western text-base font-bold text-gold hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
          {t('expeditions.leave', { time: formatDuration(placeMs(place)) })}
        </button>
        <p className="mt-1 text-xs text-ink/70">{t('expeditions.rules')}</p>
      </div>
    </section>
  )
}

function Place({ place, game, active, choose }: { place: PlaceDef; game: GameState; active: boolean; choose: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={choose} className={`ui-chip flex flex-col overflow-hidden rounded border-2 text-left ${active ? 'border-gold bg-bar text-gold' : 'border-line bg-surface hover:bg-shade/50'}`}>
      <Landscape place={place.id} className="h-28 max-sm:h-22" />
      <span className="flex w-full flex-1 flex-col px-1.5 py-1">
        <span className="flex w-full flex-wrap items-baseline justify-between gap-x-1 font-western font-bold leading-tight"><span>{t(`line.stations.${place.id}.name`)}</span><span>{LENGTHS[place.length].hours} h</span></span>
        <span className="mt-auto flex h-7 items-end gap-1.5 pt-1">
          {place.ideal.map((id) => (
            <span key={id} title={hasCompanion(game, id) ? petName(id) : t('companions.unknown')} className={`flex h-full items-end ${hasCompanion(game, id) ? '' : 'opacity-35 brightness-0'}`}><Sprite id={petSprite(game, id)} className="max-h-full w-8" /></span>
          ))}
        </span>
      </span>
    </button>
  )
}
