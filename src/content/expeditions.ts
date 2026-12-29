import type { CompanionId } from './companions'
import type { GainDef } from './events'

/**
 * Expéditions (GDD §10.10) : un guide et deux compagnons au repos partent quelques heures, même jeu fermé.
 * Une destination par gare ouverte. Ajouter une destination = une ligne ici et ses textes (`expeditions.places.<id>`).
 */
export type TripLength = 'short' | 'medium' | 'long'
interface LengthDef {
  hours: number
  /** Complicité gagnée par chaque animal. */
  bond: number
  gain: GainDef
  /** Chance de rapporter une malle. */
  chest: number
}
export const LENGTHS: Record<TripLength, LengthDef> = {
  short: { hours: 1, bond: 500, gain: { productionSeconds: 300, bounties: 750 }, chest: 0 },
  medium: { hours: 4, bond: 1_800, gain: { productionSeconds: 900, bounties: 2_250 }, chest: 0.5 },
  long: { hours: 8, bond: 3_500, gain: { productionSeconds: 1_500, bounties: 3_750 }, chest: 1 },
}

export interface PlaceDef {
  /** La gare qui l'ouvre, et son paysage. */
  id: string
  length: TripLength
  /** Chez eux ici : si l'un d'eux est du voyage, tout rapporte davantage. */
  ideal: readonly CompanionId[]
}
export const PLACES: readonly PlaceDef[] = [
  { id: 'canyon', length: 'short', ideal: ['mule', 'vulture', 'raven'] },
  { id: 'plains', length: 'medium', ideal: ['buffalo', 'coyote', 'giraffe'] },
  { id: 'rockies', length: 'long', ideal: ['grizzly', 'raccoon'] },
  { id: 'saltLake', length: 'short', ideal: ['rattlesnake', 'armadillo'] },
  { id: 'sierra', length: 'medium', ideal: ['beaver', 'opossum', 'skunk'] },
  { id: 'pacific', length: 'long', ideal: ['turtle', 'hen'] },
]
export const PLACES_BY_ID: Record<string, PlaceDef> = Object.fromEntries(PLACES.map((p) => [p.id, p]))
export const placeMs = (place: PlaceDef): number => LENGTHS[place.length].hours * 3_600_000

export const EXPEDITION = {
  /** Compagnons par voyage : deux, ou un seul si les autres sont pris. */
  animals: 2,
  /** Récompenses avec un animal du coin (la malle, elle, reste une malle). */
  ideal: 1.25,
  /** Voyages en même temps, puis pour un Gouverneur. */
  trips: 1,
  governorTrips: 2,
  /** Récits de retour écrits pour chaque destination. */
  stories: 3,
} as const
