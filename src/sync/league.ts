import type { GameState } from '../core/state/types'
import { wantedCard } from '../core/engine/wantedCard'
import { Decimal } from '../core/numbers/decimal'

/** Classement entre amis (GDD §9.8), sans réseau ni interface. */
export interface Score {
  name: string
  town: string
  /** Fortune amassée, en notation « 1.234567e30 ». */
  earned: string
  towns: number
  reaction: number
  posters: number
  kills: number
  achievements: number
  /** Le panneau debug a été ouvert au moins une fois. */
  debug: boolean
}
export interface Rival extends Score {
  updatedAt: number
  me: boolean
}

export function toScore(state: GameState): Score {
  const card = wantedCard(state)
  const { mantissa, exponent } = card.reward
  // Un arrondi à 10 changerait la puissance : 9,9999999 reste 9,999999.
  const digits = card.reward.gte(1) ? Math.min(9.999999, Math.max(1, Math.abs(mantissa))) : 0
  return {
    name: card.name,
    town: card.town,
    earned: digits ? `${Number(digits.toFixed(6))}e${exponent}` : '0e0',
    towns: state.layer1.townsFounded,
    reaction: Math.round(card.bestReactionMs),
    posters: card.posters.found,
    kills: Math.floor(card.kills),
    achievements: card.achievements.done,
    debug: state.permanent.stats.debugOpened > 0,
  }
}

export const RANKINGS = ['fortune', 'duel', 'towns', 'posters', 'kills', 'achievements'] as const
export type Ranking = (typeof RANKINGS)[number]

/** Négatif si `a` est devant `b`. Personne sans duel gagné n'est classé au duel. */
const ORDER: Record<Ranking, (a: Rival, b: Rival) => number> = {
  fortune: (a, b) => new Decimal(b.earned).cmp(a.earned),
  duel: (a, b) => (a.reaction || Infinity) === (b.reaction || Infinity) ? 0 : (a.reaction || Infinity) - (b.reaction || Infinity),
  towns: (a, b) => b.towns - a.towns,
  posters: (a, b) => b.posters - a.posters,
  kills: (a, b) => b.kills - a.kills,
  achievements: (a, b) => b.achievements - a.achievements,
}
const scored: Record<Ranking, (r: Rival) => boolean> = {
  fortune: (r) => new Decimal(r.earned).gt(0), duel: (r) => r.reaction > 0, towns: (r) => r.towns > 0, posters: (r) => r.posters > 0, kills: (r) => r.kills > 0, achievements: (r) => r.achievements > 0,
}

export interface Placed {
  rival: Rival
  /** 1 = premier ; à égalité, même rang. */
  rank: number
  /** Catégories où il est premier. */
  titles: Ranking[]
}

export function rank(rivals: readonly Rival[], by: Ranking): Placed[] {
  const sorted = [...rivals].sort((a, b) => ORDER[by](a, b) || ORDER.fortune(a, b))
  const titles = (r: Rival) => (rivals.length < 2 ? [] : RANKINGS.filter((k) => scored[k](r) && rivals.every((o) => ORDER[k](r, o) <= 0)))
  return sorted.map((rival) => ({ rival, rank: 1 + sorted.filter((o) => ORDER[by](o, rival) < 0).length, titles: titles(rival) }))
}
