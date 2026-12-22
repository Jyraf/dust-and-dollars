import { describe, expect, it } from 'vitest'
import { EQUIPMENT_BY_ID } from '../../content/equipment'
import { buyEquipment } from '../engine/actions'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { totalProduction } from './buildings'
import { banditLevelForDamage, clickDamage, critChance } from './combat'
import { equipmentVisibility, quoteEquipment } from './equipment'
import { offlineSettings } from './modifiers'

function withEquipment(levels: Record<string, number>): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.equipment = { ...state.run.equipment, ...levels }
  return state
}

describe('effets de l’équipement', () => {
  it('sans équipement : 1 dégât, 2 % de critique', () => {
    const state = withEquipment({})
    expect(clickDamage(state).toNumber()).toBe(1)
    expect(critChance(state)).toBeCloseTo(0.02)
  })

  it('Chapeau × Revolver multiplient les dégâts', () => {
    expect(clickDamage(withEquipment({ hat: 3, revolver: 2 })).toNumber()).toBe(5 * 15)
    expect(clickDamage(withEquipment({ hat: 5, revolver: 5 })).toNumber()).toBe(12_000)
  })

  it('plus de dégâts = bandits de plus haut niveau', () => {
    expect(banditLevelForDamage(clickDamage(withEquipment({ hat: 5, revolver: 5 })))).toBeGreaterThan(20)
  })

  it('Foulard + Santiags s’ajoutent à la critique, plafonnée à 75 %', () => {
    expect(critChance(withEquipment({ scarf: 2, boots: 3 }))).toBeCloseTo(0.02 + 0.02 + 0.1)
    expect(critChance(withEquipment({ scarf: 5, boots: 5 }))).toBeCloseTo(0.29)
  })

  it('Veste × Pantalon multiplient la production', () => {
    const state = withEquipment({ vest: 3, pants: 2 })
    state.run.buildings.ranch = 10
    expect(totalProduction(state).toNumber()).toBeCloseTo(10 * 1.5 * 4)
  })

  it('le Cheval règle le hors-ligne', () => {
    expect(offlineSettings(withEquipment({}))).toEqual({ capHours: 8, rate: 0.5 })
    expect(offlineSettings(withEquipment({ horse: 5 }))).toEqual({ capHours: 24, rate: 1 })
  })
})

describe('achat d’équipement', () => {
  it('achète les niveaux dans l’ordre et débite le coût', () => {
    let state = withEquipment({})
    state.run.dollars = new Decimal(1_600)
    state = buyEquipment(state, 'hat')
    expect(state.run.equipment.hat).toBe(1)
    expect(state.run.dollars.toNumber()).toBe(1_550)
    state = buyEquipment(state, 'hat')
    expect(state.run.equipment.hat).toBe(2)
    expect(state.run.dollars.toNumber()).toBe(50)
  })

  it('refuse si trop cher, ou au niveau maximum', () => {
    const poor = withEquipment({})
    poor.run.dollars = new Decimal(49)
    expect(buyEquipment(poor, 'hat')).toBe(poor)
    const maxed = withEquipment({ hat: 5 })
    maxed.run.dollars = new Decimal('1e30')
    expect(buyEquipment(maxed, 'hat')).toBe(maxed)
    expect(quoteEquipment(maxed, EQUIPMENT_BY_ID.hat).nextLevel).toBeNull()
  })

  it('apparaît en silhouette à 33 % du coût du niveau 1', () => {
    const state = withEquipment({})
    const pants = EQUIPMENT_BY_ID.pants
    expect(equipmentVisibility(state, pants)).toBe('hidden')
    state.run.stats.earned = new Decimal(400_000)
    expect(equipmentVisibility(state, pants)).toBe('silhouette')
    state.run.stats.earned = new Decimal(1e6)
    expect(equipmentVisibility(state, pants)).toBe('revealed')
  })
})

describe('sauvegarde', () => {
  it('conserve l’équipement', () => {
    const state = withEquipment({ hat: 4, horse: 2 })
    const loaded = deserializeSave(JSON.parse(JSON.stringify(serializeState(state, 1))), 2, createRng(1))
    expect(loaded.state.run.equipment.hat).toBe(4)
    expect(loaded.state.run.equipment.horse).toBe(2)
  })

  it('une sauvegarde de l’étape 2 (sans équipement) se charge au niveau 0', () => {
    const old = JSON.parse(JSON.stringify(serializeState(withEquipment({}), 1)))
    delete old.state.run.equipment
    const loaded = deserializeSave(old, 2, createRng(1))
    expect(loaded.state.run.equipment.revolver).toBe(0)
  })
})
