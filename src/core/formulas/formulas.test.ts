import { describe, expect, it } from 'vitest'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import {
  buildingCost,
  buildingProduction,
  buildingVisibility,
  maxAffordable,
  milestonesReached,
  nextMilestone,
  quotePurchase,
  totalProduction,
} from './buildings'
import { banditBaseBounty, banditHp, banditLevelForDamage } from './combat'

const prospector = BUILDINGS_BY_ID.prospector
const ranch = BUILDINGS_BY_ID.ranch

describe('bandits', () => {
  it('PV et primes suivent les formules du GDD', () => {
    expect(banditHp(1).toNumber()).toBe(4)
    expect(banditHp(2).toNumber()).toBeCloseTo(6.4)
    expect(banditBaseBounty(1).toNumber()).toBe(4)
    expect(banditBaseBounty(5).toNumber()).toBe(64)
  })

  it('choisit le plus haut niveau tel que PV ≤ 12 × dégâts', () => {
    // 1 dégât → limite 12 : PV(3) = 10,24 ≤ 12 < PV(4) = 16,38
    expect(banditLevelForDamage(new Decimal(1))).toBe(3)
    expect(banditLevelForDamage(new Decimal(0.1))).toBe(1)
    for (const dmg of [2, 7, 100, 1e6, 1e30]) {
      const level = banditLevelForDamage(new Decimal(dmg))
      expect(banditHp(level).lte(dmg * 12)).toBe(true)
      expect(banditHp(level + 1).gt(dmg * 12)).toBe(true)
    }
  })
})

describe('coûts des bâtiments', () => {
  it('coût unitaire = base × 1,15^n', () => {
    expect(buildingCost(prospector, 0, 1).toNumber()).toBeCloseTo(15)
    expect(buildingCost(prospector, 1, 1).toNumber()).toBeCloseTo(17.25)
    expect(buildingCost(prospector, 10, 1).toNumber()).toBeCloseTo(15 * 1.15 ** 10)
  })

  it('coût de k unités = somme géométrique', () => {
    const expected = Array.from({ length: 10 }, (_, i) => 110 * 1.15 ** (5 + i)).reduce((a, b) => a + b, 0)
    expect(buildingCost(ranch, 5, 10).toNumber()).toBeCloseTo(expected, 6)
  })

  it('Max achète le plus possible sans dépasser', () => {
    const money = new Decimal(1000)
    const n = maxAffordable(prospector, 0, money)
    expect(buildingCost(prospector, 0, n).lte(money)).toBe(true)
    expect(buildingCost(prospector, 0, n + 1).gt(money)).toBe(true)
  })

  it('le devis Max indique l’achat d’une unité inabordable quand on est à sec', () => {
    const state = createInitialState(0, createRng(1))
    const quote = quotePurchase(state, prospector, 'max')
    expect(quote).toMatchObject({ amount: 1, affordable: false })
  })
})

describe('paliers et production', () => {
  it('compte les paliers 25, 50, 100… puis tous les 100', () => {
    expect(milestonesReached(24)).toBe(0)
    expect(milestonesReached(25)).toBe(1)
    expect(milestonesReached(100)).toBe(3)
    expect(milestonesReached(500)).toBe(11)
    expect(milestonesReached(600)).toBe(12)
    expect(milestonesReached(799)).toBe(13)
    expect(nextMilestone(0)).toBe(25)
    expect(nextMilestone(500)).toBe(600)
  })

  it('double la production à chaque palier', () => {
    expect(buildingProduction(ranch, 24).toNumber()).toBe(24)
    expect(buildingProduction(ranch, 25).toNumber()).toBe(50)
    expect(buildingProduction(ranch, 50).toNumber()).toBe(200)
  })

  it('additionne la production de tous les bâtiments', () => {
    const state = createInitialState(0, createRng(1))
    state.run.buildings = { prospector: 10, ranch: 2, saloon: 1 }
    expect(totalProduction(state).toNumber()).toBeCloseTo(1 + 2 + 8)
  })
})

describe('déblocage progressif', () => {
  it('silhouette à 33 % du coût de base, révélé à 100 %', () => {
    const state = createInitialState(0, createRng(1))
    expect(buildingVisibility(state, prospector, 0)).toBe('revealed')
    expect(buildingVisibility(state, ranch, 1)).toBe('hidden')
    state.run.stats.earned = new Decimal(40)
    expect(buildingVisibility(state, ranch, 1)).toBe('silhouette')
    state.run.stats.earned = new Decimal(110)
    expect(buildingVisibility(state, ranch, 1)).toBe('revealed')
  })
})
