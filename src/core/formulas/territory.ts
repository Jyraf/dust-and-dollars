import { GOVERNOR, type DecreeId, type LawId } from '../../content/laws'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'

/** Territoire en cours (GDD §10.7) : lois, rudesse, et totaux depuis le tout début. */
export const hasLaw = (state: GameState, id: LawId): boolean => state.layer1.laws.includes(id)
export const hasDecree = (state: GameState, id: DecreeId): boolean => (state.permanent.governor.unlocked[id] ?? 0) > 0
/** Territoires déjà quittés. */
export const territoriesLeft = (state: GameState): number => state.permanent.governor.archive.length
/**
 * Les territoires suivants sont plus rudes : ce que valent les bonus gardés d'un territoire à l'autre y est divisé,
 * et s'ajoute au rapport normal du jeu : un bonus de plus compte toujours. Sans ce 1, la première prime vaudrait 0 et le premier bâtiment serait hors de prix.
 */
export const harshen = (state: GameState, kept: number): number => (territoriesLeft(state) > 0 ? 1 + kept * GOVERNOR.income : kept)

/** Villes fondées et lingots gagnés, tous territoires compris : ce qu'ils ont ouvert ne se referme pas. */
export const townsEver = (state: GameState): number => state.permanent.governor.towns + state.layer1.townsFounded
export const ingotsEver = (state: GameState): Decimal => state.permanent.governor.ingots.add(state.layer1.ingotsEarned)

/** « Mains propres » : les tirs ne paient plus, sauf sans aucun bâtiment, pour pouvoir acheter le premier. */
export const shotsPay = (state: GameState): boolean => !hasLaw(state, 'cleanHands') || !Object.values(state.run.buildings).some((count) => count > 0)
