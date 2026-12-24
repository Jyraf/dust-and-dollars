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

const station = (id: string, dollars: string, ingots: number, prodMult: number): StationDef => ({ id, cost: { dollars: new Decimal(dollars), ingots: new Decimal(ingots) }, prodMult })
export const STATIONS: readonly StationDef[] = [
  station('canyon', '5e19', 1_000, 2),
  station('plains', '5e20', 2_500, 2),
  station('rockies', '2e22', 10_000, 2),
]
export const STATIONS_BY_ID: Record<string, StationDef> = Object.fromEntries(STATIONS.map((s) => [s.id, s]))

/** Tout le trajet, gares à venir comprises. */
export const ROUTE = ['canyon', 'plains', 'rockies', 'saltLake', 'sierra', 'pacific'] as const

export const LINE = {
  /** Villes fondées avant que le chantier s'ouvre. */
  unlockTowns: 10,
  /** Malles offertes à l'ouverture d'une gare. */
  chests: 3,
} as const

/** Fausses pistes : chapeau ou cornet acoustique (Le Sourd), piège à loup ou gourde (le Trappeur blanc). */
export type Gesture = 'hat' | 'ear' | 'trap' | 'flask'

/** Un tireur, pour une manche ou plus. Temps en ms. */
export interface Shooter {
  sprite: string
  waitMs: readonly [number, number]
  /** Temps entre son geste et sa balle, sans aucune touche ni défaite. */
  reactionMs: number
  /** Crie de faux signaux (`duel.feints`) en attendant. */
  feints?: boolean
}
export interface LegendDef {
  /** Un seul tireur fait toutes les manches ; plusieurs se relaient, un par touche. */
  shooters: readonly Shooter[]
  /** « DÉGAINEZ ! » s'affiche et sonne. Sinon, silence : tout se lit sur ses mains. */
  signal: boolean
  gestures: readonly Gesture[]
  /** Apparaît et disparaît dans la neige ; il ne tire qu'en réapparaissant, à l'une des `appearances` premières fois. */
  blink?: { seenMs: number; hiddenMs: readonly [number, number]; appearances: readonly [number, number]; gestureChance: number }
}

/** Règles propres à chaque légende (GDD §9.11). */
export const LEGENDS: Record<string, LegendDef> = {
  // Le Sourd : aucun signal. Le temps est large, car il faut reconnaître son geste.
  canyon: { shooters: [{ sprite: 'legend.canyon', waitMs: [2_500, 6_500], reactionMs: 720 }], signal: false, gestures: ['hat', 'ear'] },
  // La Fratrie : l'aîné fait attendre, le cadet crie n'importe quoi, le benjamin tire avant tout le monde.
  plains: {
    shooters: [
      { sprite: 'legend.plains.tall', waitMs: [5_000, 9_000], reactionMs: 560 },
      { sprite: 'legend.plains.wide', waitMs: [3_500, 7_000], reactionMs: 600, feints: true },
      { sprite: 'legend.plains.small', waitMs: [900, 2_600], reactionMs: 480 },
    ],
    signal: true,
    gestures: [],
  },
  // Le Trappeur blanc : visible une seconde sur deux.
  rockies: {
    shooters: [{ sprite: 'legend.rockies', waitMs: [0, 0], reactionMs: 740 }],
    signal: false,
    gestures: ['trap', 'flask'],
    blink: { seenMs: 1_000, hiddenMs: [700, 1_300], appearances: [1, 4], gestureChance: 0.7 },
  },
}
/** Le tireur de la manche, après `hits` touches. */
export const shooterOf = (id: string, hits: number): Shooter => { const { shooters } = LEGENDS[id]; return shooters[Math.min(hits, shooters.length - 1)] }

/** Ce que tous les duels de légende ont en commun. Temps en ms. */
export const LEGEND = {
  rounds: 3,
  /** Un tireur seul s'échauffe à chaque touche reçue. */
  reactionPerHit: 40,
  reactionPerDefeat: 30,
  reactionMax: 900,
  gestureMs: 750,
  /** Calme avant une fausse piste, et calme garanti avant le vrai geste. */
  calmMs: [600, 1_700],
  settleMs: 450,
  /**
   * Entrée en scène, début de chaque plan : la rue se vide, la silhouette dans le soleil, la botte, la main, les regards
   * (ses yeux se plissent, Billy répond), les coupes rapides, le noir, puis son nom et trois balles. Revanche : seulement le nom.
   */
  intro: {
    sunMs: 1_700, bootMs: 3_700, /** Entre deux bottes de la Fratrie. */ stepMs: 260, handMs: 4_900, lookMs: 6_300, squintMs: 7_300, answerMs: 7_650,
    cutsMs: [8_200, 8_500, 8_760, 8_960], blackMs: 9_120, nameMs: 9_450, holesMs: [260, 470, 680], fullMs: 11_600, shortMs: 1_900,
  },
  /** Dernière touche : la balle au ralenti. */
  bulletMs: 1_300,
} as const
