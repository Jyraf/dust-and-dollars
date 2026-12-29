import { ALLIES } from '../../content/allies'
import { COMPANIONS, type CompanionDef } from '../../content/companions'
import { EXPEDITION, LENGTHS, PLACES, PLACES_BY_ID, placeMs, type PlaceDef } from '../../content/expeditions'
import { companionStage, isAway, workingCompanions } from '../formulas/modifiers'
import { territoriesLeft } from '../formulas/territory'
import type { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { GameState, Trip } from '../state/types'
import { canRide, growBond, hasCompanion } from './companions'
import { creditEventGain, eventGain } from './events'
import { isBuilt } from './line'
import { addChests } from './trinkets'

/** Expéditions (GDD §10.10). Tout se compte à l'heure de l'appareil : le voyage continue, jeu fermé. */

const withTrips = (state: GameState, trips: Trip[], extra: { left?: number; done?: number } = {}): GameState =>
  ({ ...state, permanent: { ...state.permanent, expeditions: { ...state.permanent.expeditions, ...extra, trips } } })

export const openPlaces = (state: GameState): PlaceDef[] => PLACES.filter((p) => isBuilt(state, p.id))
export const expeditionsOpen = (state: GameState): boolean => openPlaces(state).length > 0
export const tripSlots = (state: GameState): number => (territoriesLeft(state) > 0 ? EXPEDITION.governorTrips : EXPEDITION.trips)

/** Temps restant (ms) ; 0 : le groupe est rentré. */
export const tripLeft = (trip: Trip, now: number): number => {
  const total = placeMs(PLACES_BY_ID[trip.place])
  return Math.max(0, Math.min(total, trip.startedAt + total - now))
}
export const isBack = (trip: Trip, now: number): boolean => tripLeft(trip, now) === 0

/** Alliés libérés qui ne guident pas déjà un voyage. */
export const freeGuides = (state: GameState): string[] =>
  ALLIES.filter(({ id }) => (state.permanent.allies[id]?.level ?? 0) > 0 && !state.permanent.expeditions.trips.some((t) => t.guide === id)).map(({ id }) => id)
/** Compagnons au repos. */
export function restingCompanions(state: GameState): CompanionDef[] {
  const team = workingCompanions(state).map((def) => def.id)
  return COMPANIONS.filter(({ id }) => hasCompanion(state, id) && !team.includes(id) && !isAway(state, id))
}
export const isIdeal = (place: PlaceDef, animals: readonly string[]): boolean => place.ideal.some((id) => animals.includes(id))

/** Le groupe proposé d'office : un animal du coin, puis les plus proches de leur rodéo ; ceux qui l'attendent restent. */
export function suggestGroup(state: GameState, place: PlaceDef): { guide: string; animals: string[] } {
  const guides = freeGuides(state), { lastGuide } = state.permanent.expeditions
  const bond = (id: string) => (canRide(state, id) ? -2 : companionStage(state, id) > 0 ? -1 : (state.permanent.companion.bonds[id] ?? 0))
  const resting = restingCompanions(state).map((def) => def.id as string).sort((a, b) => bond(b) - bond(a))
  const local = resting.find((id) => isIdeal(place, [id]))
  const animals = local ? [local, ...resting.filter((id) => id !== local)] : resting
  return { guide: guides.includes(lastGuide) ? lastGuide : (guides[0] ?? ''), animals: animals.slice(0, EXPEDITION.animals) }
}

export function canLeave(state: GameState, placeId: string, guide: string, animals: readonly string[]): boolean {
  const place = PLACES_BY_ID[placeId], resting = restingCompanions(state).map((def) => def.id as string)
  return !!place && isBuilt(state, placeId) && state.permanent.expeditions.trips.length < tripSlots(state) && freeGuides(state).includes(guide)
    && animals.length > 0 && animals.length <= EXPEDITION.animals && new Set(animals).size === animals.length && animals.every((id) => resting.includes(id))
}
export function startTrip(state: GameState, placeId: string, guide: string, animals: readonly string[], now: number): GameState {
  if (!canLeave(state, placeId, guide, animals)) return state
  const { trips, left } = state.permanent.expeditions
  const next = withTrips(state, [...trips, { place: placeId, guide, animals: [...animals], startedAt: now }], { left: left + 1 })
  return { ...next, permanent: { ...next.permanent, expeditions: { ...next.permanent.expeditions, lastGuide: guide } } }
}

/** Ce que ce voyage rapporterait, rentré maintenant. */
export function tripReward(state: GameState, place: PlaceDef, animals: readonly string[]): { bond: number; gain: Decimal; chest: number; ideal: boolean } {
  const { bond, gain, chest } = LENGTHS[place.length], ideal = isIdeal(place, animals), mult = ideal ? EXPEDITION.ideal : 1
  return { bond: Math.round(bond * mult), gain: eventGain(state, gain).mul(mult), chest, ideal }
}

/** Ce que le groupe raconte en rentrant. */
export interface TripReport {
  place: string
  guide: string
  animals: string[]
  bond: number
  gain: Decimal
  chest: boolean
  ideal: boolean
  /** Animaux à qui il a poussé une étoile. */
  stars: string[]
  /** Numéro du récit, de 1 à EXPEDITION.stories. */
  story: number
}
export function welcomeTrip(state: GameState, startedAt: number, now: number, rng: Rng): { state: GameState; report: TripReport } | null {
  const { trips, done } = state.permanent.expeditions
  const trip = trips.find((t) => t.startedAt === startedAt)
  if (!trip || !isBack(trip, now)) return null
  const { bond, gain, chest, ideal } = tripReward(state, PLACES_BY_ID[trip.place], trip.animals)
  const found = rng() < chest, stars: string[] = []
  let next = creditEventGain(withTrips(state, trips.filter((t) => t !== trip), { done: done + 1 }), gain)
  for (const id of trip.animals) {
    const grown = growBond(next, id, bond)
    if (grown.star) stars.push(id)
    next = grown.state
  }
  if (found) next = addChests(next, 1)
  return { state: next, report: { place: trip.place, guide: trip.guide, animals: trip.animals, bond, gain, chest: found, ideal, stars, story: 1 + Math.floor(rng() * EXPEDITION.stories) } }
}

/** Horloge reculée depuis le départ : le voyage repart de maintenant, plutôt que de durer des jours. */
export function settleClock(state: GameState, now: number): GameState {
  const { trips } = state.permanent.expeditions
  if (!trips.some((t) => t.startedAt > now)) return state
  return withTrips(state, trips.map((t, i) => (t.startedAt > now ? { ...t, startedAt: now - i } : t)))
}
export const tripsBack = (state: GameState, now: number): Trip[] => state.permanent.expeditions.trips.filter((t) => isBack(t, now))
/** Debug : tout le monde rentre. */
export const debugTripsBack = (state: GameState): GameState => withTrips(state, state.permanent.expeditions.trips.map((t) => ({ ...t, startedAt: t.startedAt - placeMs(PLACES_BY_ID[t.place]) })))

/** Voyages lus dans une sauvegarde : seulement ce que le jeu sait raconter. */
export function cleanTrips(trips: unknown): Trip[] {
  if (!Array.isArray(trips)) return []
  return trips.filter((t: Partial<Trip> | null): t is Trip => !!t && typeof t.place === 'string' && t.place in PLACES_BY_ID && typeof t.guide === 'string' && ALLIES.some((a) => a.id === t.guide)
    && typeof t.startedAt === 'number' && Array.isArray(t.animals) && t.animals.length > 0 && t.animals.every((id) => COMPANIONS.some((c) => c.id === id)))
}
