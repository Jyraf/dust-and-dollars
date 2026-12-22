import { BALANCE } from '../../content/balance'
import { BANDIT_FIRST_NAMES, BANDIT_NICKNAMES } from '../../content/bandits'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { BanditState, GameState } from '../state/types'
import { alwaysCrit, bountyModifier, critBonus, critCap, damageMultiplier } from './modifiers'

/** PV d'un bandit de niveau L : 4 × 1,6^(L−1). */
export function banditHp(level: number): Decimal {
  return Decimal.pow(BALANCE.banditHpGrowth, level - 1).mul(BALANCE.banditHpBase)
}

/** Prime de base d'un bandit de niveau L : 4 × 2^(L−1). */
export function banditBaseBounty(level: number): Decimal {
  return Decimal.pow(BALANCE.banditBountyGrowth, level - 1).mul(BALANCE.banditBountyBase)
}

/** Plus haut niveau tel que PV(L) ≤ 12 × dégâts (minimum 1). */
export function banditLevelForDamage(damage: Decimal): number {
  const limit = damage.mul(BALANCE.banditShotsPerKill)
  if (limit.lt(BALANCE.banditHpBase)) return 1
  // Résolution directe par logarithme, puis correction des erreurs d'arrondi.
  let level = Math.floor(limit.div(BALANCE.banditHpBase).log10() / Math.log10(BALANCE.banditHpGrowth)) + 1
  while (level > 1 && banditHp(level).gt(limit)) level--
  while (banditHp(level + 1).lte(limit)) level++
  return Math.max(1, level)
}

/** Dégâts par clic : D = 1 × multiplicateurs (GDD §7). */
export function clickDamage(state: GameState): Decimal {
  return new Decimal(damageMultiplier(state))
}

/** Chance de coup critique : c = min(plafond, 2 % + bonus) (GDD §3.4). */
export function critChance(state: GameState): number {
  if (alwaysCrit(state)) return 1
  return Math.min(critCap(state), BALANCE.baseCritChance + critBonus(state))
}

/** Multiplicateur de prime, agrégé dans modifiers.ts. */
export function bountyMultiplier(state: GameState): Decimal {
  return new Decimal(bountyModifier(state))
}

export function bountyFor(state: GameState, level: number): Decimal {
  return banditBaseBounty(level).mul(bountyMultiplier(state))
}

/**
 * Revenu moyen d'un clic (GDD §3.5) : R = prime(L) × [c + (1 − c) × min(1, D / PV(L))],
 * où L est le niveau choisi pour les dégâts D et c la chance de critique.
 */
export function expectedIncomePerClick(state: GameState): Decimal {
  const damage = clickDamage(state)
  const level = banditLevelForDamage(damage)
  const crit = critChance(state)
  const fraction = Math.min(1, damage.div(banditHp(level)).toNumber())
  return bountyFor(state, level).mul(crit + (1 - crit) * fraction)
}

export function spawnBandit(level: number, rng: Rng): BanditState {
  const hp = banditHp(level)
  return {
    level,
    hp,
    maxHp: hp,
    firstNameIndex: Math.floor(rng() * BANDIT_FIRST_NAMES.length),
    nicknameIndex: Math.floor(rng() * BANDIT_NICKNAMES.length),
  }
}
