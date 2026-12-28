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

/**
 * Change dès que le joueur fait quelque chose, mais pas quand le jeu tourne tout seul :
 * un onglet oublié sur le PC ne doit pas entrer en conflit avec le téléphone.
 */
export function playerActions({ run, layer1, permanent }: GameState): string {
  const { stats } = permanent
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)
  return [permanent.createdAt, stats.clicks, stats.buildingsBought, sum(run.equipment) + sum(permanent.mythics), sum(layer1.nodes), layer1.townsFounded, stats.eventsCaught, stats.tumbleweedsCaught, stats.duelsWon, stats.duelsLost, permanent.companion.active].join('/') + permanent.league.group
}

export type Decision = 'send' | 'take' | 'ask'

/** `rev` : version en ligne ; `acted` : le joueur a agi ici depuis le dernier échange. */
export function decide(link: SyncLink, rev: number, acted: boolean): Decision {
  if (rev === link.rev) return 'send'
  return acted ? 'ask' : 'take'
}
