import { describe, expect, it } from 'vitest'
import { Decimal } from '../numbers/decimal'
import { createRng, type Rng } from '../rng'
import { createInitialState } from '../state/initialState'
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
  it('retire 1 PV par tir sans critique', () => {
    const state = createInitialState(0, createRng(1))
    const hp = state.run.bandit.hp.toNumber()
    const result = clickBandit(state, constRng(0.99))
    expect(result.crit).toBe(false)
    expect(result.state.run.bandit.hp.toNumber()).toBeCloseTo(hp - 1)
    expect(result.state.run.stats.clicks).toBe(1)
  })

  it('un critique tue instantanément et paie la prime', () => {
    const state = createInitialState(0, createRng(1))
    const level = state.run.bandit.level
    const result = clickBandit(state, constRng(0))
    expect(result.crit).toBe(true)
    expect(result.killed).toBe(true)
    expect(result.bounty.toNumber()).toBe(4 * 2 ** (level - 1))
    expect(result.state.run.dollars.toNumber()).toBe(result.bounty.toNumber())
    expect(result.state.run.stats.kills).toBe(1)
    expect(result.state.run.bandit.hp.eq(result.state.run.bandit.maxHp)).toBe(true)
  })

  it('tue le bandit niveau 3 (10,24 PV) en 11 tirs', () => {
    let state = createInitialState(0, createRng(1))
    let kills = 0
    for (let i = 0; i < 11; i++) {
      const r = clickBandit(state, constRng(0.99))
      state = r.state
      if (r.killed) kills++
    }
    expect(kills).toBe(1)
    expect(state.run.dollars.toNumber()).toBe(16)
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
