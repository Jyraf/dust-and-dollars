import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../content/balance'
import { totalProduction } from '../formulas/buildings'
import { goldenChance, shotShare } from '../formulas/combat'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { clickBandit, goldenGain } from './actions'
import { advanceCompanion } from './companions'
import { applyOffline } from './offline'
import { tick } from './tick'

function game(nodes: Record<string, number> = {}): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.buildings.ranch = 20
  state.layer1.nodes = { ...state.layer1.nodes, ...nodes }
  return state
}
const shootMany = (state: GameState, count: number): GameState => {
  const rng = createRng(5)
  for (let i = 0; i < count; i++) state = clickBandit(state, rng, false).state
  return state
}

describe('série de tirs', () => {
  it('monte d’un cran par tir, plafonne, et augmente la production', () => {
    const calm = totalProduction(game()).toNumber()
    expect(totalProduction(shootMany(game(), 50)).toNumber() / calm).toBeCloseTo(1 + BALANCE.streakBonus / 2)
    const full = shootMany(game(), 150)
    expect(full.run.streak).toBe(BALANCE.streakShots)
    expect(totalProduction(full).toNumber() / calm).toBeCloseTo(1 + BALANCE.streakBonus)
  })

  it('tient pendant le répit, puis redescend jusqu’à zéro', () => {
    const full = shootMany(game(), 100)
    expect(tick(full, BALANCE.streakGraceMs).run.streak).toBe(100)
    expect(tick(full, BALANCE.streakGraceMs + 3_000).run.streak).toBeCloseTo(70)
    expect(tick(full, 60_000).run.streak).toBe(0)
  })

  it('un grand pas donne le même résultat que beaucoup de petits', () => {
    let small = shootMany(game(), 100)
    const big = tick(small, 20_000)
    for (let i = 0; i < 200; i++) small = tick(small, 100)
    expect(small.run.dollars.toNumber()).toBeCloseTo(big.run.dollars.toNumber(), 4)
  })

  it('G2, G4 et G5 la renforcent', () => {
    const calm = totalProduction(game()).toNumber()
    expect(totalProduction(shootMany(game({ G2: 5, G4: 3 }), 100)).toNumber() / calm).toBeCloseTo(1 + BALANCE.streakBonus + 0.25 + 0.3)
    expect(tick(shootMany(game({ G5: 1 }), 100), BALANCE.streakGraceMs + 3_000).run.streak).toBe(100)
  })

  it('ne compte pas hors-ligne', () => {
    const gain = (s: GameState) => applyOffline(s, 3_600_000).report!.gain.toNumber()
    expect(gain(shootMany(game(), 100))).toBeCloseTo(gain(game()))
  })
})

describe('renommée et part de production', () => {
  it('part de 1 %, monte avec le niveau des bandits, plafonnée hors arbre', () => {
    expect(shotShare(game())).toBeCloseTo(0.01 + 2 * BALANCE.shotSharePerLevel)
    const known = game()
    known.run.equipment = { ...known.run.equipment, hat: 5, revolver: 5 }
    expect(shotShare(known)).toBeGreaterThan(0.014)
    expect(shotShare(game({ G1: 20, G3: 5, G4: 3, G6: 1 }))).toBeLessThanOrEqual(BALANCE.shotShareMax + 0.01)
    expect(shotShare(game({ G3: 5 }))).toBeGreaterThan(shotShare(game({ G3: 4 })) + 0.002)
  })
})

describe('bandit en or', () => {
  const withGold = (state: GameState): GameState => ({ ...state, run: { ...state.run, bandit: { ...state.run.bandit, golden: true } } })

  it('verse son lot une seule fois, sans critique ni bonus temporaire', () => {
    const state = withGold(game())
    const result = clickBandit(state, createRng(2), false)
    expect(result.golden!.toNumber()).toBeCloseTo(totalProduction(state).mul(10).max(new Decimal(30)).toNumber())
    expect(result.state.run.dollars.toNumber()).toBeCloseTo(result.bounty.toNumber())
    expect(result.state.run.bandit.golden).toBe(false)
    const rush = { ...state, run: { ...state.run, streak: 100, buffs: { ...state.run.buffs, goldRush: 5_000 } } }
    expect(goldenGain(rush).toNumber()).toBeCloseTo(goldenGain(state).toNumber())
  })

  it('apparaît à la bonne fréquence, et jamais au-delà de la limite de tirs', () => {
    const count = (counted: boolean) => {
      const rng = createRng(9)
      let state = game()
      let seen = 0
      for (let i = 0; i < 20_000; i++) {
        state = clickBandit(state, rng, counted).state
        if (state.run.bandit.golden) seen++
      }
      return seen
    }
    expect(Math.abs(count(true) - 20_000 * BALANCE.goldenChance)).toBeLessThan(30)
    expect(count(false)).toBe(0)
  })

  it('la branche Primes le rend plus fréquent et plus riche', () => {
    expect(goldenChance(game({ P2: 3 })) / goldenChance(game())).toBeCloseTo(1.25 ** 3)
    const big = game({ P1: 4, P4: 5 })
    big.run.buildings.railroad = 50
    const plain = { ...big, layer1: { ...big.layer1, nodes: {} } }
    expect(goldenGain(big).div(goldenGain(plain)).toNumber()).toBeCloseTo(2.2)
  })

  it('le compagnon le laisse à Billy', () => {
    const state = withGold(game())
    state.permanent.companion = { ...state.permanent.companion, unlocked: { armadillo: 1 }, active: 'armadillo' }
    expect(advanceCompanion(state, 10_000, false, createRng(3)).state.run.bandit.golden).toBe(true)
  })
})
