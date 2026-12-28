import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../../content/achievements'
import { productionMultiplier } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { buyBuilding, clickBandit, clickBilly, markDebugOpened } from './actions'
import { checkAchievements } from './achievements'
import { tick } from './tick'

const fresh = () => createInitialState(0, createRng(1))

describe('contenu des succès', () => {
  it('compte environ 123 succès (GDD §8.2), aux identifiants uniques', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(120)
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
  })

  it('a un nom et une description traduits pour chaque succès', () => {
    for (const a of ACHIEVEMENTS) {
      expect(lookupForTest(a.name.key), a.id).toBeDefined()
      expect(lookupForTest(a.description.key), a.id).toBeDefined()
    }
  })

  it('aucun succès n’est obtenu dans une partie neuve', () => {
    expect(checkAchievements(fresh(), 0).unlocked).toEqual([])
  })
})

describe('déblocage', () => {
  it('premier bandit abattu → « Premier sang »', () => {
    let state = fresh()
    const rng = createRng(2)
    while (state.permanent.stats.kills === 0) state = clickBandit(state, rng).state
    const { state: after, unlocked } = checkAchievements(state, 1234)
    expect(unlocked).toContain('kills-1')
    expect(after.permanent.achievements['kills-1']).toBe(1234)
    // Déjà obtenu : pas de second déblocage, même référence.
    const again = checkAchievements(after, 9999)
    expect(again.unlocked).toEqual([])
    expect(again.state).toBe(after)
  })

  it('premier Orpailleur → succès de possession', () => {
    let state = fresh()
    state.run.dollars = new Decimal(100)
    state = buyBuilding(state, 'prospector', 1)
    expect(checkAchievements(state, 0).unlocked).toEqual(['owned-prospector-1'])
  })

  it('les dollars gagnés suivent les puissances de 10', () => {
    const state = fresh()
    state.run.stats.earned = new Decimal('2e9')
    expect(checkAchievements(state, 0).unlocked).toEqual(['earned-3', 'earned-6', 'earned-9'])
  })

  it('succès secrets : chatouilles, debug, une heure sans tirer', () => {
    let state = fresh()
    for (let i = 0; i < 50; i++) state = clickBilly(state)
    state = markDebugOpened(state)
    state = tick(state, 3_600_000)
    const { unlocked } = checkAchievements(state, 0)
    expect(unlocked).toEqual(expect.arrayContaining(['secret-tickle', 'secret-debug', 'secret-idle']))
  })

  it('un tir remet à zéro le compteur « Le vrai idle »', () => {
    let state = tick(fresh(), 3_000_000)
    state = clickBandit(state, createRng(3)).state
    expect(state.run.stats.msSinceLastClick).toBe(0)
  })
})

describe('bonus de production', () => {
  it('+1 % par succès, additif', () => {
    const state = fresh()
    expect(productionMultiplier(state)).toBe(1)
    state.permanent.achievements = Object.fromEntries(ACHIEVEMENTS.slice(0, 100).map((a) => [a.id, 0]))
    expect(productionMultiplier({ ...state })).toBeCloseTo(2)
  })
})

describe('stats de dépense', () => {
  it('comptabilise les dollars dépensés et les bâtiments achetés', () => {
    let state = fresh()
    state.run.dollars = new Decimal(1000)
    state = buyBuilding(state, 'prospector', 10)
    expect(state.run.stats.buildingsBought).toBe(10)
    expect(state.permanent.stats.buildingsBought).toBe(10)
    expect(state.run.stats.spent.add(state.run.dollars).toNumber()).toBeCloseTo(1000)
  })
})
