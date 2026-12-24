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
  /**
   * Entrée en scène, début de chaque plan : la rue se vide, la silhouette dans le soleil, la botte, la main, les regards
   * (ses yeux se plissent, Billy répond), les coupes rapides, le noir, puis son nom et trois balles. Revanche : seulement le nom.
   */
  intro: {
    sunMs: 1_700, bootMs: 3_700, handMs: 4_900, lookMs: 6_300, squintMs: 7_300, answerMs: 7_650,
    cutsMs: [8_200, 8_500, 8_760, 8_960], blackMs: 9_120, nameMs: 9_450, holesMs: [260, 470, 680], fullMs: 11_600, shortMs: 1_900,
  },
  /** Dernière touche : la balle au ralenti. */
  bulletMs: 1_300,
} as const
export type Gesture = (typeof LEGEND.gestures)[number]
