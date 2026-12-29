import { DUEL } from '../../content/events'
import { Decimal } from '../numbers/decimal'
import { bossReactionBonus, duelGainMultiplier, equipmentLevel, rescueReactionBonus, trinketValue } from '../formulas/modifiers'
import type { GameState } from '../state/types'
import { LAW } from '../../content/laws'
import { hasLaw } from '../formulas/territory'
import { counterBase, rescueReady, rescueRetryMs, withAlly } from './allies'
import { creditEventGain, eventGain } from './events'
import { addChests } from './trinkets'

/** Duels contre un chef de gang (GDD §9.4) et duels de sauvetage (§9.5). Le chronomètre est côté interface. `reactionMs` à 0 : une victoire sans réflexe à mesurer (la mèche de la Dynamiteuse). */
export type DuelOutcome = { type: 'win'; reactionMs: number } | { type: 'lose' } | { type: 'falseStart' }

/** Temps que met un chef de gang à tirer : il s'adapte à ta réputation. */
export function bossReactionMs(state: GameState): number {
  const base = DUEL.bossReactionMs - DUEL.bossReactionPerWin * state.permanent.stats.bossDuelsWon
  return Math.max(DUEL.bossReactionMin, base) + bossReactionBonus(state)
}

/** Temps que met le ravisseur à tirer : plus rapide à chaque niveau, plus lent à chaque défaite. */
export function rescueReactionMs(state: GameState, allyId: string): number {
  const ally = state.permanent.allies[allyId]
  const target = Math.max(1, ally?.notice ?? 1)
  const base =
    DUEL.rescueReactionMs - DUEL.rescueReactionPerLevel * (target - 1) + DUEL.rescueReactionPerDefeat * (ally?.defeats ?? 0)
  return Math.min(DUEL.rescueReactionMax, base) + rescueReactionBonus(state)
}

/** Touches à placer pour gagner, et balles que Billy peut encaisser : l'équipement compte (GDD §9.5). */
export function rescueRules(state: GameState, allyId: string): { rounds: number; shields: number } {
  const target = Math.max(1, state.permanent.allies[allyId]?.notice ?? 1)
  const head = equipmentLevel(state, 'revolver') >= DUEL.revolverHitLevel ? 1 : 0
  return {
    rounds: Math.max(1, DUEL.rescueRounds[target - 1] - head),
    shields: equipmentLevel(state, 'vest') >= DUEL.vestShieldLevel ? 1 : 0,
  }
}

/** Temps de l'adversaire après `hits` touches : il s'échauffe, sauf s'il était déjà au plancher. */
export function heatedReactionMs(baseMs: number, hits: number): number {
  return Math.max(Math.min(baseMs, DUEL.rescueReactionMin), baseMs - DUEL.rescueReactionPerHit * hits)
}

export function canRescue(state: GameState, allyId: string): boolean {
  return rescueReady(state, allyId) && rescueRetryMs(state, allyId) === 0
}

export function countDuel(state: GameState, outcome: DuelOutcome): GameState {
  const stats = { ...state.permanent.stats }
  if (outcome.type === 'win') {
    stats.duelsWon++
    if (outcome.reactionMs > 0) stats.bestReactionMs = stats.bestReactionMs > 0 ? Math.min(stats.bestReactionMs, outcome.reactionMs) : outcome.reactionMs
  } else {
    stats.duelsLost++
    if (outcome.type === 'falseStart') stats.duelsFalseStarts++
  }
  return { ...state, permanent: { ...state.permanent, stats } }
}

/** `bossId` : le chef affronté, dont l'affiche rejoint le mur des primes en cas de victoire, avec une malle. Avec l'As dans la manche, un duel perdu paie quand même en partie. */
export function resolveBossDuel(state: GameState, outcome: DuelOutcome, bossId?: string): { state: GameState; gain: Decimal } {
  const counted = countDuel(state, outcome)
  const full = eventGain(state, DUEL.bossGain).mul(duelGainMultiplier(state))
  if (outcome.type !== 'win') {
    const share = trinketValue(state, 'lostDuel')
    if (share <= 0) return { state: counted, gain: new Decimal(0) }
    return { state: creditEventGain(counted, full.mul(share)), gain: full.mul(share) }
  }
  const { stats } = counted.permanent
  const won: GameState = {
    ...counted,
    permanent: {
      ...counted.permanent,
      stats: { ...stats, bossDuelsWon: stats.bossDuelsWon + 1 },
      bosses: bossId ? { ...counted.permanent.bosses, [bossId]: (counted.permanent.bosses[bossId] ?? 0) + 1 } : counted.permanent.bosses,
    },
  }
  // « Loi du duel » : toutes les cinq victoires, des malles en plus.
  const extra = hasLaw(state, 'duelLaw') && won.permanent.stats.bossDuelsWon % LAW.duelLaw.chestEvery === 0 ? LAW.duelLaw.chests : 0
  return { state: addChests(creditEventGain(won, full), 1 + extra), gain: full }
}

/** Victoire : l'allié gagne un niveau. Défaite : rien n'est perdu, nouvel essai après un délai. */
export function resolveRescue(state: GameState, allyId: string, outcome: DuelOutcome): GameState {
  if (!canRescue(state, allyId)) return state
  const counted = countDuel(state, outcome)
  const { stats } = counted.permanent
  const ally = counted.permanent.allies[allyId]
  if (outcome.type !== 'win') {
    const lost: GameState = {
      ...counted,
      permanent: { ...counted.permanent, stats: { ...stats, rescueDefeats: stats.rescueDefeats + 1 } },
    }
    return withAlly(lost, allyId, { defeats: ally.defeats + 1, retryAt: stats.playTimeMs + DUEL.rescueRetryMs })
  }
  const saved: GameState = {
    ...counted,
    run: { ...counted.run, rescued: { ...counted.run.rescued, [allyId]: 1 } },
    permanent: {
      ...counted.permanent,
      stats: {
        ...stats,
        rescues: stats.rescues + 1,
        flawlessRescues: stats.flawlessRescues + (ally.defeats === 0 ? 1 : 0),
      },
    },
  }
  return withAlly(saved, allyId, { level: ally.notice, notice: 0, defeats: 0, retryAt: 0, base: counterBase(saved, allyId) })
}
