import { Decimal } from '../core/numbers/decimal'

/**
 * La Ligne du Pacifique (GDD §10.8) : des gares permanentes, construites dans l'ordre.
 * Ajouter une gare = une ligne ici, ses textes (`line.stations.<id>`), sa légende et son décor.
 */
export interface StationDef {
  id: string
  cost: { dollars: Decimal; ingots: Decimal }
  /** Production multipliée pour toujours une fois la gare ouverte. */
  prodMult: number
}

export const STATIONS: readonly StationDef[] = [{ id: 'canyon', cost: { dollars: new Decimal('5e19'), ingots: new Decimal(1_000) }, prodMult: 2 }]
export const STATIONS_BY_ID: Record<string, StationDef> = Object.fromEntries(STATIONS.map((s) => [s.id, s]))

/** Tout le trajet, gares à venir comprises. */
export const ROUTE = ['canyon', 'plains', 'rockies', 'saltLake', 'sierra', 'pacific'] as const

export const LINE = {
  /** Villes fondées avant que le chantier s'ouvre. */
  unlockTowns: 10,
  /** Malles offertes à l'ouverture d'une gare. */
  chests: 3,
} as const

/** Duel contre Le Sourd : aucun signal, il faut lire son geste (GDD §9.11). Temps en ms. */
export const LEGEND = {
  rounds: 3,
  waitMs: [2_500, 6_500],
  /** Temps entre son geste et sa balle : large, car il faut le reconnaître. */
  reactionMs: 720,
  reactionPerHit: 40,
  reactionPerDefeat: 30,
  reactionMax: 900,
  /** Fausses pistes : il touche son chapeau, ou lève son cornet acoustique. */
  gestures: ['hat', 'ear'],
  gestureMs: 750,
  /** Calme avant une fausse piste, et calme garanti avant le vrai geste. */
  calmMs: [600, 1_700],
  settleMs: 450,
  /** Entrée en scène : il arrive, les regards se croisent, ses yeux se plissent, son nom claque. Pour une revanche, seulement le nom. */
  intro: { lookMs: 1_700, squintMs: 2_700, nameMs: 3_500, fullMs: 5_000, shortMs: 1_500 },
} as const
export type Gesture = (typeof LEGEND.gestures)[number]
