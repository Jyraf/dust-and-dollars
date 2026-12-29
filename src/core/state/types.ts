import type { BuffId } from '../../content/events'
import type { Decimal } from '../numbers/decimal'
import type { NumberStyle } from '../numbers/format'

/**
 * État complet du jeu, découpé en portées de reset (GDD §10.6) :
 * - `run`       : remis à zéro par la fondation d'une ville (couche 1) ;
 * - `layer1`    : remis à zéro par le départ vers un nouveau territoire (couche 2 : lingots, arbre, historique, lois) ;
 * - `permanent` : jamais remis à zéro (succès, stats globales, réglages…).
 */
export interface GameState {
  run: RunState
  layer1: Layer1State
  permanent: PermanentState
}

export interface BanditState {
  level: number
  /** Indices dans les listes de prénoms / surnoms. */
  firstNameIndex: number
  nicknameIndex: number
  /** Bandit en or : il rapporte un gros lot à celui qui l'abat. */
  golden: boolean
}

export interface RunStats {
  earned: Decimal
  earnedFromClicks: Decimal
  earnedFromProduction: Decimal
  /** Événements, virevoltants et duels. */
  earnedFromEvents: Decimal
  earnedOffline: Decimal
  /** Tirs et trouvailles du compagnon. */
  earnedFromCompanion: Decimal
  clicks: number
  kills: number
  crits: number
  playTimeMs: number
  spent: Decimal
  buildingsBought: number
  /** Temps écoulé depuis le dernier tir (succès secret « Le vrai idle »). */
  msSinceLastClick: number
}

export interface RunState {
  dollars: Decimal
  buildings: Record<string, number>
  /** Niveau (0 à 5) de chaque emplacement d'équipement. */
  equipment: Record<string, number>
  /** Niveaux achetés par le Tailleur dans cette ville. */
  tailored: number
  bandit: BanditState
  /** Bonus temporaires restants (ms, ou bandits pour `wanted`) ; 0 = inactif. */
  buffs: Record<BuffId, number>
  /** Crans de la série de tirs, de 0 à 100. */
  streak: number
  /** Temps restant avant de pouvoir relancer l'heure de gloire (ms). */
  gloryWaitMs: number
  /** Alliés déjà sauvés dans cette ville (1 = oui) : un seul sauvetage par allié et par ville. */
  rescued: Record<string, number>
  /** Allié dont le grand duel a été gagné dans cette ville ; vide = aucun (un seul par ville). */
  mythicAlly: string
  stats: RunStats
  startedAt: number
}

/** Une ville quittée (GDD §10.4). */
export interface TownRecord {
  name: string
  /** 1 = la ville de départ. */
  number: number
  startedAt: number
  playTimeMs: number
  earned: Decimal
  ingots: Decimal
}

export interface Layer1State {
  /** Lingots en poche. */
  ingots: Decimal
  /** Lingots gagnés en fondant des villes, dépensés ou non. */
  ingotsEarned: Decimal
  ingotsSpent: Decimal
  townsFounded: number
  /** Nom de la ville actuelle. */
  townName: string
  /** Niveau de chaque nœud de l'arbre de prestige. */
  nodes: Record<string, number>
  history: TownRecord[]
  /** Dollars gagnés dans ce territoire : c'est sur eux que se comptent les lingots. */
  earned: Decimal
  /** Lois votées en arrivant (GDD §10.7), et bâtiment choisi pour « Monopole ». */
  laws: string[]
  monopoly: string
  /** Temps de jeu total à l'arrivée (ms). */
  startedPlayMs: number
}

/** Un territoire quitté. */
export interface TerritoryRecord {
  /** 1 = le territoire de départ. */
  number: number
  laws: string[]
  monopoly: string
  towns: number
  ingots: Decimal
  signatures: number
  playTimeMs: number
  endedAt: number
}

/** Gouverneur (GDD §10.7). */
export interface GovernorState {
  /** Signatures en poche. */
  signatures: number
  /** Lois payantes débloquées et décrets signés (1). */
  unlocked: Record<string, number>
  /** Villes fondées et lingots gagnés dans les territoires quittés. */
  towns: number
  ingots: Decimal
  archive: TerritoryRecord[]
  /** 1 dès que le panneau a été ouvert ; revient à 0 quand on arrive avec des signatures à dépenser. */
  seen: number
  /** Bâtiments achetés par le Contremaître : comptés à part, le joueur n'a rien fait (synchro, bruitages). */
  autoBuilt: number
}

export type BuyMode = 1 | 10 | 100 | 'max'

export interface Settings {
  buyMode: BuyMode
  debugUnlocked: boolean
  /** « 33,2 billiards » ou « 33,2 Bd ». */
  numberStyle: NumberStyle
  /** S'ajoute au réglage du système (prefers-reduced-motion). */
  reduceMotion: boolean
  /** Animations de la rue ; `auto` les allège si l'appareil ne suit pas. */
  quality: Quality
  /** Petits « +X $ » au-dessus des bâtiments. */
  floatingProduction: boolean
  muted: boolean
  /** Volume des bruitages, de 0 à 1. */
  volume: number
  /** Cycle du jour et de la nuit. */
  dayNight: boolean
  /** Couleurs de l'interface ; `auto` suit l'appareil. La rue ne change pas. */
  theme: 'light' | 'dark' | 'auto'
  /** Habillage des panneaux, clair ou sombre selon `theme`. */
  style: PanelStyle
  /** Nom choisi pour la carte WANTED ; vide = Dusty Billy. */
  outlawName: string
  /** Skin choisi (GDD §9.9) ; vide = l'équipement du moment. */
  skin: string
  /** Décor choisi : une gare ouverte (GDD §10.8) ; vide = celui de la ville. */
  scenery: string
  /** Le Contremaître et le Tailleur (GDD §10.7) : au travail ou non, et minutes de production à laisser dans la bourse. */
  foreman: boolean
  tailor: boolean
  reserve: number
  /** Bâtiments que le Contremaître n'a pas le droit d'acheter ; un bâtiment nouveau est donc accepté d'office. */
  foremanSkips: string[]
}

export const QUALITIES = ['auto', 'full', 'light'] as const
export type Quality = (typeof QUALITIES)[number]

/** Styles de l'interface (GDD §14.1) : textures dans ui/looks, noms dans `options.styles`. */
export const PANEL_STYLES = ['planches', 'cuir', 'gazette', 'velours', 'vapeur', 'papier'] as const
export type PanelStyle = (typeof PANEL_STYLES)[number]

export interface AllyState {
  level: number
  /** Niveau visé par l'avis d'enlèvement en attente ; 0 = pas d'avis. Un avis apparu reste acquis. */
  notice: number
  /** Défaites consécutives sur le sauvetage en cours. */
  defeats: number
  /** Temps de jeu total (ms) à partir duquel on peut retenter. */
  retryAt: number
  /** Compteurs cumulés (bandits, critiques, duels) : valeur à partir de laquelle on compte vers le prochain enlèvement. */
  base: number
  /** Allié mythique (GDD §6.8) : 0 non, 1 ravisseur battu mais encore attaché, 2 oui. */
  mythic: number
  /** Essais ratés pour le détacher. */
  slips: number
  /** Étoiles gagnées une fois mythique, sans limite. */
  stars: number
}

export interface CompanionState {
  /** Compagnons obtenus : identifiant → date (ms). */
  unlocked: Record<string, number>
  /** Compagnon au travail ; vide = aucun. */
  active: string
  /** Expérience commune à tous : un point par bandit abattu. */
  xp: number
  /** Temps accumulé vers le prochain tir, et vers la prochaine trouvaille (ms). */
  chargeMs: number
  treasureMs: number
  shots: number
  /** Le second compagnon au travail, avec ses propres compteurs (gare des Grandes Plaines). */
  second: { id: string; chargeMs: number; treasureMs: number; shots: number }
  /** Complicité de chaque animal : bandits abattus depuis sa dernière étape. */
  bonds: Record<string, number>
  /** 1 = mythique, puis une étoile de plus à chaque étape. */
  mythic: Record<string, number>
  /** Chutes au rodéo : la prochaine monte est plus douce. */
  falls: Record<string, number>
}

/** Malles et accessoires (GDD §5.9). */
export interface TrinketsState {
  /** Malles à ouvrir, et malles déjà ouvertes. */
  chests: number
  opened: number
  /** Malles ouvertes depuis le dernier légendaire. */
  dry: number
  /** Niveau de chaque accessoire ; 0 = pas encore trouvé. */
  levels: Record<string, number>
  /** Accessoires portés ; vide = place libre. */
  slots: string[]
}

/** Une gare de la Ligne du Pacifique (GDD §10.8) : versements, défaites contre sa légende, date d'ouverture (0 = en chantier). */
export interface StationState {
  dollars: Decimal
  ingots: Decimal
  defeats: number
  builtAt: number
}

/** Un groupe parti en expédition ; `startedAt` (heure de l'appareil) sert aussi d'identifiant. */
export interface Trip {
  place: string
  guide: string
  animals: string[]
  startedAt: number
}
/** Expéditions (GDD §10.10). */
export interface ExpeditionsState {
  trips: Trip[]
  /** Départs et retours fêtés, depuis toujours. */
  left: number
  done: number
  lastGuide: string
}

/** Contrats du jour (GDD §10.9). */
export interface ContractsState {
  /** Jour des contrats affichés ; 0 = aucun. */
  day: number
  /** Compteurs au début du jour, et contrats remplis (1). */
  base: Record<string, number>
  done: Record<string, number>
  /** Contrats remplis depuis toujours. */
  total: number
}

/** Sièges en coop (GDD §9.12). */
export interface RaidsState {
  /** Heure (serveur) de la dernière étape payée : ses récompenses ne tombent qu'une fois. */
  last: number
  /** Jour de la dernière malle gagnée. */
  chestDay: number
  medals: number
  /** Sièges gagnés. */
  won: number
  /** Dégâts infligés en tout. */
  damage: number
  /** Skins échangés contre des médailles (1). */
  skins: Record<string, number>
}

export interface PermanentState {
  stats: {
    totalEarned: Decimal
    clicks: number
    kills: number
    crits: number
    playTimeMs: number
    bestBounty: Decimal
    maxBanditLevel: number
    totalSpent: Decimal
    /** Temps d'absence crédité (ms), distinct du temps de jeu. */
    offlineMs: number
    buildingsBought: number
    /** Clics sur Dusty Billy lui-même (succès secret). */
    billyClicks: number
    /** 1 dès que le panneau debug a été ouvert (succès secret). */
    debugOpened: number
    eventsCaught: number
    tumbleweedsCaught: number
    /** Trains attaqués, et plus grand nombre de sacs ramassés en une fois. */
    trainsRobbed: number
    bestHeist: number
    /** Tous les duels gagnés, sauvetages compris. */
    duelsWon: number
    /** Duels gagnés contre des chefs de gang uniquement (Chasseur de primes, vitesse des chefs). */
    bossDuelsWon: number
    /** Meilleur temps de réaction (ms) ; 0 = aucun duel gagné. */
    bestReactionMs: number
    duelsLost: number
    duelsFalseStarts: number
    rescues: number
    rescueDefeats: number
    flawlessRescues: number
  }
  allies: Record<string, AllyState>
  /** Allié que le joueur cherche à rendre mythique ; vide = aucun. */
  trackedAlly: string
  /** Minuteries des pouvoirs mythiques (ms). */
  powers: Record<string, number>
  companion: CompanionState
  trinkets: TrinketsState
  /** Équipement mythique (GDD §5.10) : 0 = pas forgé, 1 = forgé, puis une étoile par niveau. */
  mythics: Record<string, number>
  /** Dollars versés dans la Forge pour la prochaine pièce ; acquis d'une ville à l'autre. */
  forge: Decimal
  line: Record<string, StationState>
  governor: GovernorState
  contracts: ContractsState
  expeditions: ExpeditionsState
  raids: RaidsState
  /** Victoires contre chaque chef de gang : les affiches du mur des primes. */
  bosses: Record<string, number>
  /** Succès obtenus : identifiant → date d'obtention (ms). */
  achievements: Record<string, number>
  /** Mini-tuto : étapes lues (1), `skipped` s'il est passé, `replay` pendant une relecture. */
  tutorial: Record<string, number>
  /** Temps de jeu total (ms) à partir duquel rappeler de sauvegarder la partie dans un fichier. */
  nextBackupAt: number
  /** Classement entre amis : code du groupe et secret du joueur ; vides = pas de groupe. */
  league: { group: string; player: string }
  /** Bâtiments déjà révélés au moins une fois (ils restent révélés dans les villes suivantes). */
  revealedBuildings: string[]
  settings: Settings
  createdAt: number
}
