import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../content/balance'
import { BUILDINGS, BUILDINGS_BY_ID } from '../../content/buildings'
import { EQUIPMENT } from '../../content/equipment'
import { companionInterval } from '../engine/companions'
import { COMPANIONS_BY_ID } from '../../content/companions'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { quotePurchase } from './buildings'
import { goldenChance, shotShare } from './combat'
import { quoteEquipment } from './equipment'
import { buffDurationMultiplier, companionSpeed, duelGainMultiplier, eventFrequencyMultiplier, heistGainMultiplier, ingotGainBonus, offlineSettings, specialtyLevel, specialtyValue, streakMax } from './modifiers'

const base = createInitialState(0, createRng(1))
/** Ville où `id` a exactement `levels` niveaux de spécialité, moins `missing` exemplaires. */
const withLevels = (id: string, levels: number, missing = 0): GameState => ({
  ...base,
  run: { ...base.run, buildings: { ...base.run.buildings, [id]: levels * BUILDINGS_BY_ID[id].specialty.every - missing } },
})
const value = (id: string) => BUILDINGS_BY_ID[id].specialty.value

describe('spécialités des bâtiments', () => {
  it('chaque bâtiment a la sienne', () => {
    expect(new Set(BUILDINGS.map((b) => b.specialty.type)).size).toBe(BUILDINGS.length)
  })

  it('un niveau par tranche complète', () => {
    expect(specialtyLevel(BUILDINGS_BY_ID.saloon, 49)).toBe(0)
    expect(specialtyLevel(BUILDINGS_BY_ID.saloon, 50)).toBe(1)
    expect(specialtyLevel(BUILDINGS_BY_ID.bank, 59)).toBe(2)
    expect(buffDurationMultiplier(withLevels('saloon', 1, 1))).toBe(buffDurationMultiplier(base))
  })

  it('les bonus s’ajoutent niveau après niveau', () => {
    expect(goldenChance(withLevels('prospector', 3))).toBeCloseTo(BALANCE.goldenChance * (1 + 3 * value('prospector')))
    expect(companionSpeed(withLevels('ranch', 2))).toBeCloseTo(1 + 2 * value('ranch'))
    expect(buffDurationMultiplier(withLevels('saloon', 2))).toBeCloseTo(1 + 2 * value('saloon'))
    expect(shotShare(withLevels('undertaker', 2)) - shotShare(base)).toBeCloseTo(2 * value('undertaker'), 6)
    expect(streakMax(withLevels('goldMine', 2))).toBeCloseTo(BALANCE.streakBonus + 2 * value('goldMine'))
    expect(eventFrequencyMultiplier(withLevels('stagecoach', 2))).toBeCloseTo(eventFrequencyMultiplier(base) * (1 + 2 * value('stagecoach')))
    expect(offlineSettings(withLevels('bank', 3)).capHours).toBeCloseTo(offlineSettings(base).capHours + 3 * value('bank'))
    expect(ingotGainBonus(withLevels('roads', 3))).toBeCloseTo(3 * value('roads'))
    expect(heistGainMultiplier(withLevels('dynamite', 2))).toBeCloseTo(1 + 2 * value('dynamite'))
    expect(duelGainMultiplier(withLevels('sheriff', 2))).toBeCloseTo(1 + 2 * value('sheriff'))
  })

  it('le Ranch raccourcit l’attente du compagnon', () => {
    const def = Object.values(COMPANIONS_BY_ID)[0]
    expect(companionInterval(def, 1, false, 1.1)).toBeCloseTo(companionInterval(def, 1, false) / 1.1)
  })

  it('les remises se composent, sans jamais rendre gratuit', () => {
    const ranch = BUILDINGS_BY_ID.ranch
    const ratio = quotePurchase(withLevels('railroad', 4), ranch, 1).cost.div(quotePurchase(base, ranch, 1).cost).toNumber()
    expect(ratio).toBeCloseTo((1 - value('railroad')) ** 4)
    const hat = EQUIPMENT[0]
    expect(quoteEquipment(withLevels('generalStore', 2), hat).cost!.div(quoteEquipment(base, hat).cost!).toNumber()).toBeCloseTo((1 - value('generalStore')) ** 2)
    expect(specialtyValue(BUILDINGS_BY_ID.railroad, 500)).toBeLessThan(1)
  })
})
