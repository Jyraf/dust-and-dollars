import { townsEver } from '../core/formulas/territory'
import type { GameState } from '../core/state/types'

/** Règles de la synchro (GDD §15.10), sans réseau ni interface. */

/** Lettres et chiffres sans I, L, O, U : rien à confondre en recopiant. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const CODE_LENGTH = 20
/** Code d'un groupe du classement : plus court, on se le dicte. */
export const CREW_CODE_LENGTH = 8

export function newCode(length = CODE_LENGTH): string {
  // 256 est un multiple de 32 : chaque caractère a la même chance.
  return [...crypto.getRandomValues(new Uint8Array(length))].map((b) => ALPHABET[b % 32]).join('')
}

/** « ABCD-EFGH-… », plus facile à recopier. */
export const showCode = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? ''

/** Code tapé ou collé par le joueur, ou null s'il n'est pas complet. */
export function readCode(text: string, length = CODE_LENGTH): string | null {
  const clean = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0')
  return clean.length === length && [...clean].every((c) => ALPHABET.includes(c)) ? clean : null
}

/** Ce que cet appareil retient du dernier échange réussi. */
export interface SyncLink {
  code: string
  rev: number
  /** Empreinte des actions du joueur à ce moment-là. */
  actions: string
  /** Même empreinte pour un envoi resté sans réponse. */
  sent?: string
}

/** Bâtiments achetés par le joueur lui-même, sans ceux du Contremaître. */
const ownPurchases = ({ stats, governor }: GameState['permanent']): number => stats.buildingsBought - governor.autoBuilt

/**
 * Change dès que le joueur fait quelque chose, mais pas quand le jeu tourne tout seul :
 * un onglet oublié sur le PC ne doit pas entrer en conflit avec le téléphone.
 */
export function playerActions({ run, layer1, permanent }: GameState): string {
  const { stats, governor, expeditions } = permanent
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)
  return [permanent.createdAt, stats.clicks, ownPurchases(permanent), sum(run.equipment) - run.tailored + sum(permanent.mythics), sum(layer1.nodes), townsEver({ run, layer1, permanent }), governor.archive.length + sum(governor.unlocked), stats.eventsCaught, stats.tumbleweedsCaught, stats.duelsWon, stats.duelsLost, permanent.companion.active].join('/') + permanent.league.group
    // Ajouté seulement après un premier départ : les empreintes d'avant restent valables.
    + (expeditions.left > 0 ? `/${expeditions.left}/${expeditions.done}` : '')
}

/** Vrai si `game` ne peut pas être la suite de `before` : autre partie, ou compteur qui a reculé. */
export function goesBack(game: GameState, before: GameState): boolean {
  const [a, b] = [game.permanent, before.permanent]
  if (a.createdAt !== b.createdAt || townsEver(game) < townsEver(before)) return true
  if (ownPurchases(a) < ownPurchases(b)) return true
  const counters = ['clicks', 'eventsCaught', 'duelsWon', 'duelsLost'] as const
  return counters.some((key) => a.stats[key] < b.stats[key])
}

export type Decision = 'send' | 'take' | 'ask'
/** Au-delà, ce que l'autre appareil a gagné tout seul mérite une question. */
const IDLE_GAIN = 1.5

/** La partie en ligne a changé depuis notre dernier échange : que faire ? */
export function decide(link: SyncLink, local: GameState, remote: GameState): Decision {
  // Rien fait ici : on prend la suite, si c'en est bien une.
  if (playerActions(local) === link.actions) return goesBack(remote, local) ? 'ask' : 'take'
  // Rien fait là-bas : c'est un appareil resté ouvert tout seul, la partie d'ici est la suite.
  const idle = playerActions(remote) === link.actions && remote.permanent.stats.totalEarned.lte(local.permanent.stats.totalEarned.mul(IDLE_GAIN))
  return idle ? 'send' : 'ask'
}
