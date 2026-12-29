import { describe, expect, it } from 'vitest'
import { COMPANIONS } from '../../content/companions'
import { EXPEDITION, LENGTHS, PLACES, PLACES_BY_ID } from '../../content/expeditions'
import { STATIONS } from '../../content/line'
import { t } from '../../i18n'
import { decide, playerActions } from '../../sync/protocol'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { canRide, hireSecond, selectCompanion } from './companions'
import { canLeave, debugTripsBack, expeditionsOpen, freeGuides, openPlaces, restingCompanions, settleClock, startTrip, suggestGroup, tripLeft, tripReward, tripsBack, tripSlots, welcomeTrip } from './expeditions'
import { foundTown } from './prestige'

const HOUR = 3_600_000, T0 = 1_000 * HOUR
const ids = (list: readonly { id: string }[]) => list.map((one) => one.id)
/** Dix villes, la première gare, deux alliés libres, et cinq compagnons dont un au travail. */
function game(patch: (s: GameState) => void = () => {}): GameState {
  const state = createInitialState(0, createRng(1))
  state.layer1.townsFounded = 10
  state.run.buildings.saloon = 100
  state.permanent.line.canyon = { ...state.permanent.line.canyon, builtAt: 1 }
  for (const id of ['papyPepite', 'rosieLasso']) state.permanent.allies[id].level = 1
  state.permanent.companion.unlocked = { armadillo: 1, raccoon: 1, giraffe: 1, coyote: 1, vulture: 1 }
  state.permanent.companion.active = 'armadillo'
  patch(state)
  return state
}
const open = (s: GameState, ...places: string[]) => { for (const id of places) s.permanent.line[id] = { ...s.permanent.line[id], builtAt: 1 } }
const gone = (s = game()) => startTrip(s, 'canyon', 'papyPepite', ['vulture', 'raccoon'], T0)
const rng = () => createRng(3)

describe('expéditions (GDD §10.10)', () => {
  it('une destination par gare, chaque compagnon a la sienne, et tout a son texte', () => {
    expect(ids(PLACES)).toEqual(ids(STATIONS))
    expect(PLACES.flatMap((p) => p.ideal).sort()).toEqual(ids(COMPANIONS).sort())
    for (const { id } of PLACES) for (let n = 1; n <= EXPEDITION.stories; n++) expect(t(`expeditions.stories.${id}.${n}`, { guide: 'A', animal: 'B' })).not.toContain('expeditions.')
  })

  it('ouvre avec la première gare, et montre une destination par gare ouverte', () => {
    expect(expeditionsOpen(createInitialState(0, createRng(1)))).toBe(false)
    expect(ids(openPlaces(game()))).toEqual(['canyon'])
    expect(ids(openPlaces(game((s) => open(s, 'plains', 'rockies'))))).toEqual(['canyon', 'plains', 'rockies'])
  })

  it('ne laisse partir que des alliés libres et des compagnons au repos', () => {
    const state = game()
    expect(freeGuides(state)).toEqual(['rosieLasso', 'papyPepite'].sort((a, b) => freeGuides(state).indexOf(a) - freeGuides(state).indexOf(b)))
    expect(ids(restingCompanions(state))).not.toContain('armadillo')
    const no = (guide: string, animals: string[], place = 'canyon') => expect(startTrip(state, place, guide, animals, T0)).toBe(state)
    no('luckyLou', ['vulture'])
    no('papyPepite', ['armadillo'])
    no('papyPepite', ['beaver'])
    no('papyPepite', [])
    no('papyPepite', ['vulture', 'vulture'])
    no('papyPepite', ['vulture', 'raccoon', 'coyote'])
    no('papyPepite', ['vulture'], 'plains')
    // Un seul animal suffit si les autres sont pris.
    expect(canLeave(state, 'canyon', 'papyPepite', ['vulture'])).toBe(true)
  })

  it('un voyageur ne travaille pas et ne fait pas de rodéo ; le guide garde son bonus', () => {
    const state = gone(game((s) => { s.permanent.companion.bonds.vulture = 30_000 }))
    expect(selectCompanion(state, 'vulture')).toBe(state)
    expect(canRide(state, 'vulture')).toBe(false)
    expect(state.permanent.allies).toBe(state.permanent.allies)
    expect(state.permanent.allies.papyPepite.level).toBe(1)
    const two = hireSecond({ ...state, permanent: { ...state.permanent, line: { ...state.permanent.line, plains: { ...state.permanent.line.plains, builtAt: 1 } } } })
    expect(['vulture', 'raccoon']).not.toContain(two.permanent.companion.second.id)
    expect(two.permanent.companion.second.id).not.toBe('')
  })

  it('rentre à l’heure dite, attend sans rien perdre, et paie une seule fois', () => {
    const state = gone(), id = T0
    expect(tripLeft(state.permanent.expeditions.trips[0], T0 + 0.25 * HOUR)).toBe(0.75 * HOUR)
    expect(welcomeTrip(state, id, T0 + HOUR - 1, rng())).toBeNull()
    const back = welcomeTrip(state, id, T0 + 90 * 24 * HOUR, rng())!
    expect(back.report).toMatchObject({ bond: 625, ideal: true, chest: false, stars: [] })
    expect(back.state.permanent.companion.bonds).toMatchObject({ vulture: 625, raccoon: 625 })
    expect(back.state.run.dollars.sub(state.run.dollars).toString()).toBe(back.report.gain.toString())
    expect(back.state.permanent.expeditions).toMatchObject({ trips: [], left: 1, done: 1, lastGuide: 'papyPepite' })
    expect(welcomeTrip(back.state, id, T0 + 91 * 24 * HOUR, rng())).toBeNull()
  })

  it('l’animal du coin rapporte 25 % de plus ; la malle dépend de la durée', () => {
    const state = game((s) => open(s, 'plains', 'rockies'))
    const [plain, local] = [tripReward(state, PLACES_BY_ID.canyon, ['raccoon']), tripReward(state, PLACES_BY_ID.canyon, ['raccoon', 'vulture'])]
    expect([plain.bond, local.bond]).toEqual([500, 625])
    expect(local.gain.div(plain.gain).toNumber()).toBeCloseTo(1.25)
    const chests = (place: string) => Array.from({ length: 400 }, (_, i) => welcomeTrip(startTrip(state, place, 'papyPepite', ['coyote'], T0), T0, T0 + 9 * HOUR, createRng(i * 7919 + 1))!.report.chest).filter(Boolean).length
    expect(chests('canyon')).toBe(0)
    expect(chests('rockies')).toBe(400)
    expect(Math.abs(chests('plains') - 200)).toBeLessThan(60)
  })

  it('un mythique y gagne ses étoiles', () => {
    const state = gone(game((s) => { s.permanent.companion.mythic.vulture = 1; s.permanent.companion.bonds.vulture = 19_900 }))
    const back = welcomeTrip(state, T0, T0 + HOUR, rng())!
    expect(back.report.stars).toEqual(['vulture'])
    expect(back.state.permanent.companion.mythic.vulture).toBe(2)
  })

  it('une expédition à la fois, deux pour un Gouverneur, sans partager personne', () => {
    expect(canLeave(gone(), 'canyon', 'rosieLasso', ['coyote'])).toBe(false)
    const boss = game((s) => { s.permanent.governor.archive = [{} as never] })
    expect(tripSlots(boss)).toBe(2)
    const one = gone(boss)
    expect(canLeave(one, 'canyon', 'papyPepite', ['coyote'])).toBe(false)
    expect(canLeave(one, 'canyon', 'rosieLasso', ['vulture'])).toBe(false)
    const two = startTrip(one, 'canyon', 'rosieLasso', ['coyote', 'giraffe'], T0 + 5)
    expect(two.permanent.expeditions.trips).toHaveLength(2)
    expect(tripsBack(two, T0 + HOUR)).toHaveLength(1)
    expect(welcomeTrip(two, T0 + 5, T0 + 2 * HOUR, rng())!.state.permanent.expeditions.trips[0].guide).toBe('papyPepite')
  })

  it('propose un animal du coin, puis le plus proche de son rodéo, et le dernier guide', () => {
    const state = game((s) => { s.permanent.expeditions.lastGuide = 'rosieLasso'; s.permanent.companion.bonds = { coyote: 9_000, raccoon: 25_000 } })
    expect(suggestGroup(state, PLACES_BY_ID.canyon)).toEqual({ guide: 'rosieLasso', animals: ['vulture', 'coyote'] })
    const { guide, animals } = suggestGroup(state, PLACES_BY_ID.canyon)
    expect(canLeave(state, 'canyon', guide, animals)).toBe(true)
  })

  it('le voyage survit à une nouvelle ville et à la sauvegarde', () => {
    const state = gone(game((s) => { s.layer1.earned = s.layer1.earned.add('1e40') }))
    const moved = foundTown(state, T0, rng())
    const town = 'state' in moved ? (moved as { state: GameState }).state : (moved as GameState)
    expect(town.permanent.expeditions).toEqual(state.permanent.expeditions)
    const loaded = deserializeSave(JSON.parse(JSON.stringify(serializeState(state, T0))), T0, rng()).state
    expect(loaded.permanent.expeditions).toEqual(state.permanent.expeditions)
  })

  it('une vieille sauvegarde n’a pas d’expédition ; une abîmée perd seulement les voyages illisibles', () => {
    const raw = JSON.parse(JSON.stringify(serializeState(gone(), T0)))
    raw.state.permanent.expeditions.trips.push(null, { place: 'lune' }, { place: 'canyon', guide: 'papyPepite', animals: ['licorne'], startedAt: 1 })
    expect(deserializeSave(raw, T0, rng()).state.permanent.expeditions.trips).toHaveLength(1)
    delete raw.state.permanent.expeditions
    expect(deserializeSave(raw, T0, rng()).state.permanent.expeditions).toEqual({ trips: [], left: 0, done: 0, lastGuide: '' })
  })

  it('une horloge reculée ne rallonge pas le voyage de plusieurs jours', () => {
    const state = gone(), past = T0 - 72 * HOUR, fixed = settleClock(state, past)
    expect(tripsBack(fixed, past + HOUR)).toHaveLength(1)
    expect(settleClock(state, T0 + 1)).toBe(state)
  })

  it('partir et accueillir sont des actions pour la synchro ; l’attente, non', () => {
    const before = game(), away = gone(before), home = welcomeTrip(away, T0, T0 + HOUR, rng())!.state
    const prints = [before, away, home].map(playerActions)
    expect(new Set(prints).size).toBe(3)
    // Un autre appareil resté ouvert tout seul ne fait pas perdre le voyage.
    expect(decide({ code: '', rev: 1, actions: playerActions(before) }, away, before)).toBe('send')
    expect(decide({ code: '', rev: 1, actions: playerActions(before) }, before, away)).toBe('take')
  })

  it('reste un complément : moins de 15 % de la production, et jouer donne la complicité plus vite', () => {
    for (const { hours, gain, bond } of Object.values(LENGTHS)) {
      expect((gain.productionSeconds * EXPEDITION.ideal) / (hours * 3_600)).toBeLessThan(0.15)
      expect((bond * EXPEDITION.ideal) / hours).toBeLessThan(1_000)
    }
    expect(tripsBack(debugTripsBack(gone()), T0)).toHaveLength(1)
  })
})
