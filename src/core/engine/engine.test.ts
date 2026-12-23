import { describe, expect, it } from 'vitest'
import { Decimal } from '../numbers/decimal'
import { createRng, type Rng } from '../rng'
import { createInitialState } from '../state/initialState'
import { createShotLimiter } from '../formulas/combat'
import { buyBuilding, clickBandit } from './actions'
import { tick } from './tick'

/** Rng factice : renvoie toujours la même valeur (0,99 = jamais de critique). */
const constRng = (value: number): Rng => () => value

describe('tick', () => {
  it('ajoute production × durée', () => {
    const state = createInitialState(0, createRng(1))
    state.run.buildings.ranch = 3
    const next = tick(state, 2000)
    expect(next.run.dollars.toNumber()).toBeCloseTo(6)
    expect(next.run.stats.earned.toNumber()).toBeCloseTo(6)
    expect(next.permanent.stats.totalEarned.toNumber()).toBeCloseTo(6)
    expect(next.run.stats.playTimeMs).toBe(2000)
  })

  it('10 ticks de 100 ms = 1 tick de 1 s', () => {
    const state = createInitialState(0, createRng(1))
    state.run.buildings.saloon = 2
    let a = state
    for (let i = 0; i < 10; i++) a = tick(a, 100)
    const b = tick(state, 1000)
    expect(a.run.dollars.toNumber()).toBeCloseTo(b.run.dollars.toNumber(), 9)
  })

  it('ne modifie pas l’état d’origine', () => {
    const state = createInitialState(0, createRng(1))
    state.run.buildings.ranch = 1
    tick(state, 1000)
    expect(state.run.dollars.toNumber()).toBe(0)
  })
})

describe('clickBandit', () => {
  it('un tir abat toujours le bandit et paie la prime', () => {
    const state = createInitialState(0, createRng(1))
    const result = clickBandit(state, constRng(0.99))
    expect(result.crit).toBe(false)
    expect(result.bounty.toNumber()).toBe(1.5)
    expect(result.state.run.dollars.toNumber()).toBe(1.5)
    expect(result.state.run.stats).toMatchObject({ clicks: 1, kills: 1, crits: 0 })
  })

  it('un critique multiplie le gain par 10', () => {
    const result = clickBandit(createInitialState(0, createRng(1)), constRng(0))
    expect(result.crit).toBe(true)
    expect(result.bounty.toNumber()).toBe(15)
    expect(result.state.permanent.stats.crits).toBe(1)
  })

  it('chaque tir rapporte aussi une part de la production (1,04 % au départ), critique compris, sans les bonus de prime', () => {
    const state = createInitialState(0, createRng(1))
    state.run.buildings.saloon = 20 // 160 $/s
    expect(clickBandit(state, constRng(0.99)).bounty.toNumber()).toBeCloseTo(1.5 + 1.664)
    expect(clickBandit(state, constRng(0)).bounty.toNumber()).toBeCloseTo(31.64)
    state.run.buffs.wanted = 50
    expect(clickBandit(state, constRng(0.99)).bounty.toNumber()).toBeCloseTo(1.5 * 25 + 1.664)
    state.run.buffs.wanted = 0
    expect(clickBandit(state, constRng(0.99), false).bounty.toNumber()).toBe(1.5)
  })

  it('la part de production compte pour 10 tirs par seconde au plus', () => {
    const allowed = createShotLimiter(10)
    let count = 0
    // 20 tirs par seconde pendant 10 s : la réserve de départ (10), puis 10 par seconde.
    for (let i = 0; i < 200; i++) if (allowed(1_000 + i * 50)) count++
    expect(count).toBeGreaterThanOrEqual(108)
    expect(count).toBeLessThanOrEqual(110)
    const slow = createShotLimiter(10)
    expect(Array.from({ length: 50 }, (_, i) => slow(i * 110)).every(Boolean)).toBe(true)
  })
})

describe('buyBuilding', () => {
  it('achète si abordable et débite le coût', () => {
    const state = createInitialState(0, createRng(1))
    state.run.dollars = new Decimal(100)
    const next = buyBuilding(state, 'prospector', 1)
    expect(next.run.buildings.prospector).toBe(1)
    expect(next.run.dollars.toNumber()).toBeCloseTo(85)
    expect(next.permanent.revealedBuildings).toContain('prospector')
  })

  it('refuse si trop cher', () => {
    const state = createInitialState(0, createRng(1))
    state.run.dollars = new Decimal(10)
    expect(buyBuilding(state, 'prospector', 1)).toBe(state)
    state.run.dollars = new Decimal(100)
    expect(buyBuilding(state, 'prospector', 10)).toBe(state)
  })

  it('le mode Max dépense le plus possible', () => {
    const state = createInitialState(0, createRng(1))
    state.run.dollars = new Decimal(1000)
    const next = buyBuilding(state, 'prospector', 'max')
    expect(next.run.buildings.prospector).toBeGreaterThan(10)
    expect(next.run.dollars.toNumber()).toBeGreaterThanOrEqual(0)
    expect(next.run.dollars.toNumber()).toBeLessThan(15 * 1.15 ** next.run.buildings.prospector)
  })
})
