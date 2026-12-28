import { BALANCE } from '../../content/balance'
import { BANDIT_FIRST_NAMES, BANDIT_NICKNAMES } from '../../content/bandits'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { BanditState, GameState } from '../state/types'
import { totalProduction } from './buildings'
import { alwaysCrit, bountyModifier, goldenChanceMultiplier, shotShareBonus, critBonus, critCap, critMultiplier, fameMultiplier, shotMultiplier } from './modifiers'

/** Un tir abat toujours le bandit (GDD §3) : tout se joue sur la prime. */

/** Niveau du bandit attiré par la renommée de Billy (Chapeau, Revolver, Armurier, nœuds) : +1 à chaque doublement. */
export function banditLevelForFame(fame: number): number {
  // L'epsilon absorbe les erreurs d'arrondi du logarithme aux doublements exacts.
  return Math.max(1, 1 + Math.floor(BALANCE.banditLevelOffset + Math.log2(fame) + 1e-9))
}

export const banditLevel = (state: GameState): number => banditLevelForFame(fameMultiplier(state))

/** Chance de coup critique : c = min(plafond, 2 % + bonus) (GDD §3.4). */
export function critChance(state: GameState): number {
  if (alwaysCrit(state)) return 1
  return Math.min(critCap(state), BALANCE.baseCritChance + critBonus(state))
}

/** Multiplicateur de prime, renommée comprise. */
export function bountyMultiplier(state: GameState): Decimal {
  return new Decimal(fameMultiplier(state)).mul(bountyModifier(state))
}

/** Prime d'un bandit, sans critique ni part de production. */
export function bountyFor(state: GameState): Decimal {
  return bountyMultiplier(state).mul(BALANCE.banditBounty)
}

/** Part de la production par tir : 1 %, et un peu plus à chaque niveau de bandit. Les plus connus rapportent plus. */
export const shotShare = (state: GameState): number => Math.min(BALANCE.shotShareMax, BALANCE.shotProductionShare + BALANCE.shotSharePerLevel * (banditLevel(state) - 1)) + shotShareBonus(state)

/** Chance que le prochain bandit soit en or. */
export const goldenChance = (state: GameState): number => BALANCE.goldenChance * goldenChanceMultiplier(state)

/** Part de la production ajoutée à chaque tir. Les bonus de prime ne la multiplient pas, sauf le vautour, qui vaut pour tout le tir. */
export function shotProduction(state: GameState): Decimal {
  return totalProduction(state).mul(shotShare(state) * shotMultiplier(state))
}

/** Revenu moyen d'un tir : (prime + part de production) × [1 + c × (critique − 1)]. */
export function expectedIncomePerClick(state: GameState): Decimal {
  return bountyFor(state).add(shotProduction(state)).mul(1 + critChance(state) * (critMultiplier(state) - 1))
}

export function spawnBandit(level: number, rng: Rng): BanditState {
  return {
    level,
    firstNameIndex: Math.floor(rng() * BANDIT_FIRST_NAMES.length),
    nicknameIndex: Math.floor(rng() * BANDIT_NICKNAMES.length),
    golden: false,
  }
}

/** Compte les tirs qui ont droit à la part de production : `perSecond` au plus, avec une réserve d'une seconde. */
export function createShotLimiter(perSecond: number = BALANCE.shotProductionPerSecond): (nowMs: number) => boolean {
  let tokens = perSecond
  let last = -Infinity
  return (nowMs) => {
    tokens = Math.min(perSecond, tokens + Math.max(0, (nowMs - last) / 1000) * perSecond)
    last = nowMs
    if (tokens < 1) return false
    tokens--
    return true
  }
}
