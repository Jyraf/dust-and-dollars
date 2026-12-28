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
  /** Ce que chaque étoile demande de plus que la précédente. */
  step: number
}

/** Niveau 5 d'un allié de bâtiment : 125. Un cran au-dessus. */
const OWNED = 150
/** Bâtiments de la Ligne, bien plus chers (niveau 5 : 80). */
const LINE_OWNED = 100
export const MYTHIC_ALLIES: Record<string, MythicAllyDef> = {
  papyPepite: { power: 'nugget', escape: 'knots', threshold: OWNED, step: 10 },
  rosieLasso: { power: 'lasso', escape: 'knots', threshold: OWNED, step: 10 },
  luckyLou: { power: 'tune', escape: 'lock', threshold: OWNED, step: 10 },
  mortimerLapelle: { power: 'twice', escape: 'lock', threshold: OWNED, step: 10 },
  dynamiteDan: { power: 'groundwork', escape: 'fuse', threshold: OWNED, step: 10 },
  mabelBricABrac: { power: 'townChest', escape: 'knots', threshold: OWNED, step: 10 },
  hankSansFrein: { power: 'encore', escape: 'knots', threshold: OWNED, step: 10 },
  ebenezerGrosSous: { power: 'interest', escape: 'safe', threshold: OWNED, step: 10 },
  gedeonBourde: { power: 'forgiven', escape: 'lock', threshold: OWNED, step: 10 },
  baronVapeur: { power: 'trains', escape: 'safe', threshold: OWNED, step: 10 },
  dollyPointBarre: { power: 'oldTowns', escape: 'knots', threshold: LINE_OWNED, step: 10 },
  eusebeBoum: { power: 'chain', escape: 'fuse', threshold: LINE_OWNED, step: 10 },
  gretaGravier: { power: 'toll', escape: 'safe', threshold: LINE_OWNED, step: 10 },
  gunsmith: { power: 'bullet', escape: 'fuse', threshold: 40_000, step: 2_000 },
  sharpshooter: { power: 'superCrit', escape: 'fuse', threshold: 15_000, step: 1_000 },
  mayor: { power: 'bribe', escape: 'safe', threshold: 2_200, step: 100 },
  bountyHunter: { power: 'informer', escape: 'lock', threshold: 6, step: 1 },
}

/** Étapes d'un allié vers le mythe : rien, ravisseur battu (reste à le détacher), mythique. */
export const MYTHIC_STAGE = { none: 0, tied: 1, free: 2 } as const

/** Étoiles d'un allié mythique, sans limite : force de son pouvoir, et production totale, en plus à chacune. */
export const STAR = { power: 0.1, production: 0.03 } as const

/** Réglages des pouvoirs, à la force `f` (1 sans étoile). Temps en ms de jeu ouvert. */
const powers = (f: number) => ({
  /** Chance de rattraper un événement manqué. */
  lasso: { chance: Math.min(1, f / 3) },
  nugget: { everyMs: 240_000, visibleMs: 12_000, gain: { productionSeconds: 20 * f, bounties: 60 * f } as GainDef },
  tune: { everyMs: 300_000, forMs: 15_000 * f },
  twice: { chance: Math.min(1, 0.05 * f) },
  /** Les premiers bâtiments de la liste, et leur nombre au départ d'une ville. */
  groundwork: { kinds: 6, count: Math.round(25 * f) },
  /** Malles en plus par ville ; une fraction est une chance d'en avoir une autre. */
  townChest: { chests: f },
  /** Gain de la diligence à son second passage. */
  encore: { mult: f },
  /** Part de la bourse, plafonnée en secondes de production. */
  interest: { everyMs: 60_000, share: 0.01 * f, maxSeconds: 8 * f },
  /** Un faux départ pardonné ; ses étoiles ralentissent tous les adversaires. */
  forgiven: { slowMs: Math.min(60, Math.round((f - 1) * 50)) },
  trains: { weight: 3 * f },
  bullet: { everyMs: 20_000, mult: 15 * f },
  superCrit: { every: 10, mult: 5 * f },
  bribe: { every: Math.max(2, 10 / f) },
  informer: { everyMs: Math.max(30_000, 180_000 / f) },
  /** Production en plus par ville fondée. */
  oldTowns: { perTown: 0.01 * f },
  /** Bandits renversés avec lui. */
  chain: { bandits: 10 * f },
  toll: { ingots: 0.1 * f },
})
export type Powers = ReturnType<typeof powers>
export const POWER = powers(1)
const raised = new Map<number, Powers>()
/** Les réglages d'un pouvoir avec ce nombre d'étoiles ; toujours le même objet pour le même nombre. */
export function powersAt(stars: number): Powers {
  if (stars <= 0) return POWER
  const known = raised.get(stars) ?? powers(1 + STAR.power * stars)
  raised.set(stars, known)
  return known
}

/** Le grand duel : le premier ravisseur revient. Temps en ms. */
export const GRAND_DUEL = {
  rounds: 4,
  reactionMs: 380,
  /** À chaque étoile déjà gagnée, il revient un peu plus vif. */
  reactionPerStar: 6,
  reactionMin: 320,
  /** Un Revolver de niveau 5 compte pour une touche, comme lors d'un sauvetage. */
  waitMs: [1_800, 5_500],
} as const
