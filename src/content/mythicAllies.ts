import type { GainDef } from './events'

/**
 * Alliés mythiques (GDD §6.8) : un allié au niveau maximum, suivi par le joueur, puis libéré deux fois :
 * un grand duel contre son tout premier ravisseur, et un mini-jeu pour défaire ses liens.
 * Ajouter un pouvoir = une ligne ici, son effet là où il agit (`hasPower`), et ses textes (`mythicAllies.<id>`).
 */
export type EscapeKind = 'knots' | 'lock' | 'safe' | 'fuse'

export type AllyPower =
  /** Papy Pépite : une pépite à ramasser dans la rue. */
  | 'nugget'
  /** Rosie : attrape les événements que le joueur a laissés filer. */
  | 'lasso'
  /** Lucky Lou : un air de piano, production doublée. */
  | 'tune'
  /** Mortimer : un bandit paie parfois deux fois. */
  | 'twice'
  /** Dynamite Dan : les premiers bâtiments d'une ville sont déjà là. */
  | 'groundwork'
  /** Mabel : une malle de plus à chaque ville. */
  | 'townChest'
  /** Hank : la diligence dorée repasse aussitôt. */
  | 'encore'
  /** Ebenezer : des intérêts sur la bourse. */
  | 'interest'
  /** Gédéon : le premier faux départ de chaque duel ne compte pas. */
  | 'forgiven'
  /** Baron Vapeur : l'attaque du train arrive plus souvent. */
  | 'trains'
  /** L'Armurier : une balle spéciale de temps en temps. */
  | 'bullet'
  /** Calamity Jeanne : un critique sur dix est un super critique. */
  | 'superCrit'
  /** Le Maire : un bâtiment acheté sur dix est offert. */
  | 'bribe'
  /** Le Muet : dénonce un bandit en or. */
  | 'informer'
  /** Dolly : les villes fondées envoient de l'argent. */
  | 'oldTowns'
  /** Eusèbe : un bandit en or en fait tomber d'autres. */
  | 'chain'
  /** Greta : plus de lingots en changeant de ville. */
  | 'toll'

export interface MythicAllyDef {
  power: AllyPower
  escape: EscapeKind
  /** Ce qu'il faut atteindre dans la ville ; pour les compteurs cumulés, depuis son dernier sauvetage. */
  threshold: number
}

/** Niveau 5 d'un allié de bâtiment : 125. Un cran au-dessus. */
const OWNED = 150
/** Bâtiments de la Ligne, bien plus chers (niveau 5 : 80). */
const LINE_OWNED = 100
export const MYTHIC_ALLIES: Record<string, MythicAllyDef> = {
  papyPepite: { power: 'nugget', escape: 'knots', threshold: OWNED },
  rosieLasso: { power: 'lasso', escape: 'knots', threshold: OWNED },
  luckyLou: { power: 'tune', escape: 'lock', threshold: OWNED },
  mortimerLapelle: { power: 'twice', escape: 'lock', threshold: OWNED },
  dynamiteDan: { power: 'groundwork', escape: 'fuse', threshold: OWNED },
  mabelBricABrac: { power: 'townChest', escape: 'knots', threshold: OWNED },
  hankSansFrein: { power: 'encore', escape: 'knots', threshold: OWNED },
  ebenezerGrosSous: { power: 'interest', escape: 'safe', threshold: OWNED },
  gedeonBourde: { power: 'forgiven', escape: 'lock', threshold: OWNED },
  baronVapeur: { power: 'trains', escape: 'safe', threshold: OWNED },
  dollyPointBarre: { power: 'oldTowns', escape: 'knots', threshold: LINE_OWNED },
  eusebeBoum: { power: 'chain', escape: 'fuse', threshold: LINE_OWNED },
  gretaGravier: { power: 'toll', escape: 'safe', threshold: LINE_OWNED },
  gunsmith: { power: 'bullet', escape: 'fuse', threshold: 40_000 },
  sharpshooter: { power: 'superCrit', escape: 'fuse', threshold: 15_000 },
  mayor: { power: 'bribe', escape: 'safe', threshold: 2_200 },
  bountyHunter: { power: 'informer', escape: 'lock', threshold: 6 },
}

/** Étapes d'un allié vers le mythe : rien, ravisseur battu (reste à le détacher), mythique. */
export const MYTHIC_STAGE = { none: 0, tied: 1, free: 2 } as const

/** Réglages des pouvoirs. Temps en ms de jeu ouvert. */
export const POWER = {
  /** Chance de rattraper un événement manqué. */
  lasso: { chance: 1 / 3 },
  nugget: { everyMs: 240_000, visibleMs: 12_000, gain: { productionSeconds: 20, bounties: 60 } as GainDef },
  tune: { everyMs: 300_000, forMs: 15_000 },
  twice: { chance: 0.05 },
  /** Les premiers bâtiments de la liste, et leur nombre au départ d'une ville. */
  groundwork: { kinds: 6, count: 25 },
  /** Part de la bourse, plafonnée en secondes de production. */
  interest: { everyMs: 60_000, share: 0.01, maxSeconds: 8 },
  trains: { weight: 3 },
  bullet: { everyMs: 20_000, mult: 15 },
  superCrit: { every: 10, mult: 5 },
  bribe: { every: 10 },
  informer: { everyMs: 180_000 },
  /** Production en plus par ville fondée. */
  oldTowns: { perTown: 0.01 },
  /** Bandits renversés avec lui. */
  chain: { bandits: 10 },
  toll: { ingots: 0.1 },
} as const

/** Le grand duel : le premier ravisseur revient. Temps en ms. */
export const GRAND_DUEL = {
  rounds: 4,
  reactionMs: 380,
  /** Un Revolver de niveau 5 compte pour une touche, comme lors d'un sauvetage. */
  waitMs: [1_800, 5_500],
} as const
