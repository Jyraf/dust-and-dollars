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
  station('saltLake', '2e24', 25_000, 2),
  station('sierra', '1.5e26', 60_000, 2),
  station('pacific', '5e27', 150_000, 3),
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

/** Fausses pistes : chapeau ou cornet acoustique (Le Sourd), piège à loup ou gourde (le Trappeur blanc), revolver qui tourne ou salut (ton double). `lit` : la Dynamiteuse tient son bâton allumé. */
export type Gesture = 'hat' | 'ear' | 'trap' | 'flask' | 'spin' | 'tip' | 'lit'

/** Un tireur, pour une manche ou plus. Temps en ms. */
export interface Shooter {
  sprite: string
  waitMs: readonly [number, number]
  /** Temps entre son geste et sa balle, sans aucune touche ni défaite. */
  reactionMs: number
  /** Crie de faux signaux (`duel.feints`) en attendant. */
  feints?: boolean
  /** Cette manche se joue sans signal, avec ces fausses pistes. */
  silent?: readonly Gesture[]
  /** Il tire à la vitesse du meilleur duel du joueur. */
  record?: boolean
}
export interface LegendDef {
  /** Un seul tireur fait toutes les manches ; plusieurs se relaient, un par touche. */
  shooters: readonly Shooter[]
  /** « DÉGAINEZ ! » s'affiche et sonne. Sinon, silence : tout se lit sur ses mains. */
  signal: boolean
  gestures: readonly Gesture[]
  /** Apparaît et disparaît dans la neige ; il ne tire qu'en réapparaissant, à l'une des `appearances` premières fois. */
  blink?: { seenMs: number; hiddenMs: readonly [number, number]; appearances: readonly [number, number]; gestureChance: number }
  /** Le Mirage : autant d'images que cela, une seule vraie. Les fausses dégainent aussi, puis tout se mélange dans la brume. */
  images?: { count: number; hazeMs: number; settleMs: number }
  /** La Dynamiteuse : pas de signal à guetter, une mèche qui brûle jusqu'à la zone rouge. */
  fuse?: boolean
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
  // Le Mirage : trois images, une seule a une ombre.
  saltLake: {
    shooters: [{ sprite: 'legend.saltLake', waitMs: [4_000, 9_000], reactionMs: 780 }],
    signal: false,
    gestures: [],
    images: { count: 3, hazeMs: 600, settleMs: 1_000 },
  },
  // La Dynamiteuse : on voit venir le bon moment, alors la fenêtre est plus courte.
  sierra: { shooters: [{ sprite: 'legend.sierra', waitMs: [900, 2_800], reactionMs: 270 }], signal: false, gestures: ['lit'], fuse: true },
  // Ton double : il connaît les tours des autres, et le tien.
  pacific: {
    shooters: [
      { sprite: 'legend.pacific', waitMs: [3_500, 7_000], reactionMs: 560, feints: true },
      { sprite: 'legend.pacific', waitMs: [2_500, 6_500], reactionMs: 680, silent: ['spin', 'tip'] },
      { sprite: 'legend.pacific', waitMs: [900, 5_000], reactionMs: 480, record: true },
    ],
    signal: true,
    gestures: ['spin', 'tip'],
  },
}
/** Cette manche se joue-t-elle sans signal ? L'écran et le son ne doivent alors rien trahir. */
export const isSilent = (id: string, hits: number): boolean => !LEGENDS[id].signal || !!shooterOf(id, hits).silent
/** Un seul corps pour toutes les manches, même si les règles changent de l'une à l'autre. */
export const isAlone = (id: string): boolean => new Set(LEGENDS[id].shooters.map((s) => s.sprite)).size === 1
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
  /** Ton double tire à la vitesse de ton record, plus une marge, dans ces limites. */
  record: { marginMs: 130, minMs: 390, maxMs: 520 },
  /** La mèche : où commence la zone rouge, et le temps d'allure régulière juste avant. */
  fuse: { zone: 0.82, steadyMs: 250 },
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
