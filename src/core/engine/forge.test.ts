import { describe, expect, it } from 'vitest'
import { MYTHIC, MYTHICS } from '../../content/mythic'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { totalProduction } from '../formulas/buildings'
import { bountyFor, expectedIncomePerClick } from '../formulas/combat'
import { critMultiplier, duelGainMultiplier, gearLook, mythicEffect, mythicValue, offlineSettings, rescueReactionBonus } from '../formulas/modifiers'
import { forgeCost, forgeLock, forgeReady, forgeStars } from '../formulas/mythic'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { clickBandit } from './actions'
import { clearEvent, createEvents } from './events'
import { debugForge, forgeMythic, payForge } from './forge'
import { foundTown } from './prestige'

function game(dollars: number | string = 0, towns: number = MYTHIC.towns): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.dollars = new Decimal(dollars)
  state.layer1.townsFounded = towns
  for (const { id } of MYTHICS) state.run.equipment[id] = 5
  return state
}
const wearing = (levels: Record<string, number>): GameState => { const state = game(); Object.assign(state.permanent.mythics, levels); return state }

describe('la Forge', () => {
  it('ouvre à la 7ᵉ ville, et prend une part de la bourse sans dépasser le prix', () => {
    const early = game(1e30, MYTHIC.towns - 1)
    expect(payForge(early, 1)).toBe(early)
    const some = payForge(game(1e17), 0.5)
    expect([some.run.dollars.toNumber(), some.permanent.forge.toNumber()]).toEqual([5e16, 5e16])
    // Même très riche, les trois boutons restent trois choix
    expect([0.1, 0.5, 1].map((share) => payForge(game(1e30), share).permanent.forge.div(MYTHIC.cost).toNumber())).toEqual([0.1, 0.5, 1])
    const full = payForge(game(MYTHIC.cost * 5), 1)
    expect(full.permanent.forge.eq(MYTHIC.cost)).toBe(true)
    expect(full.run.dollars.div(MYTHIC.cost * 4).toNumber()).toBeCloseTo(1)
    expect(payForge(full, 1)).toBe(full)
  })

  it('garde les versements d’une ville à l’autre, et dans la sauvegarde', () => {
    const paid = payForge({ ...game(1e17) }, 1)
    paid.permanent.stats.totalEarned = new Decimal(1e17)
    const next = foundTown(paid, 1, createRng(3))
    expect(next.layer1.townsFounded).toBe(MYTHIC.towns + 1)
    expect(next.permanent.forge.toNumber()).toBe(1e17)
    const loaded = deserializeSave(JSON.parse(JSON.stringify(serializeState(next, 1))), 1, createRng(1)).state
    expect(loaded.permanent.forge.toNumber()).toBe(1e17)
    const old = JSON.parse(JSON.stringify(serializeState(next, 1)))
    delete old.state.permanent.forge
    delete old.state.permanent.mythics
    expect(deserializeSave(old, 1, createRng(1)).state.permanent).toMatchObject({ mythics: { hat: 0 }, forge: new Decimal(0) })
  })

  it('donne la pièce choisie, si la pièce normale est au maximum', () => {
    const poor = game()
    expect(forgeMythic(poor, 'hat')).toBe(poor)
    const ready = payForge(game(1e20), 1)
    ready.run.equipment.vest = 4
    expect([forgeReady(ready), forgeLock(ready, 'vest'), forgeMythic(ready, 'vest') === ready, forgeMythic(ready, 'inconnu') === ready]).toEqual([true, 'level', true, true])
    const done = forgeMythic(ready, 'hat')
    expect([done.permanent.mythics.hat, done.permanent.forge.toNumber(), forgeReady(done), gearLook(done, 'hat'), gearLook(done, 'vest')]).toEqual([1, 0, false, 6, 4])
    expect(forgeCost(done).div(MYTHIC.cost).toNumber()).toBeCloseTo(MYTHIC.growth)
  })

  it('ouvre les étoiles une fois les huit pièces réunies, de plus en plus chères', () => {
    let state = payForge(game('1e60'), 1)
    let last = new Decimal(0)
    for (const { id } of MYTHICS) {
      expect(forgeLock(state, 'hat')).toBe(id === 'hat' ? null : 'set')
      expect(forgeCost(state).gt(last)).toBe(true)
      last = forgeCost(state)
      state = payForge(forgeMythic(state, id), 1)
    }
    expect([forgeStars(state), forgeReady(state)]).toEqual([true, true])
    expect(forgeCost(state).div(last).toNumber()).toBeCloseTo(MYTHIC.starGrowth)
    state = forgeMythic(state, 'pants')
    expect(state.permanent.mythics.pants).toBe(2)
    expect(forgeCost(state).div(last).toNumber()).toBeCloseTo(MYTHIC.starGrowth ** 2)
  })

  it('les pièces suivent Billy dans la ville suivante, les autres non', () => {
    const state = wearing({ hat: 1, horse: 3 })
    state.permanent.stats.totalEarned = new Decimal(1e17)
    const { equipment } = foundTown(state, 1, createRng(3)).run
    expect(equipment).toMatchObject({ hat: 5, horse: 5, vest: 0, revolver: 0 })
  })
})

describe('les pouvoirs', () => {
  const plain = game()
  plain.run.buildings.bank = 10
  const base = (levels: Record<string, number>) => { const s = wearing(levels); s.run.buildings.bank = 10; return s }

  it('Chapeau, Foulard, Veste et Pantalon', () => {
    expect(bountyFor(base({ hat: 1 })).div(bountyFor(plain)).toNumber()).toBeCloseTo(1.3)
    expect(critMultiplier(base({ scarf: 1 }))).toBeCloseTo(13)
    expect(expectedIncomePerClick(base({ scarf: 1 })).gt(expectedIncomePerClick(plain))).toBe(true)
    expect(totalProduction(base({ vest: 1, pants: 1 })).div(totalProduction(plain)).toNumber()).toBeCloseTo(1.25 * 1.5)
  })

  it('Santiags et Cheval : les étoiles des Santiags ne donnent jamais plus de temps', () => {
    expect(rescueReactionBonus(base({ boots: 9 })) - rescueReactionBonus(plain)).toBe(30)
    expect([1, 4].map((boots) => duelGainMultiplier(base({ boots })))).toEqual([1, 1.3])
    expect(offlineSettings(base({ horse: 3 })).capHours - offlineSettings(plain).capHours).toBe(14)
  })

  it('Ceinture : un autre événement tout de suite, jamais à coup sûr', () => {
    const events = createEvents(createRng(1))
    expect(clearEvent(events, () => 0.2, 0.25).nextEventMs).toBe(MYTHIC.againMs)
    expect(clearEvent(events, () => 0.3, 0.25).nextEventMs).toBeGreaterThan(10_000)
    expect(mythicValue(base({ belt: 1 }), 'eventAgain')).toBeCloseTo(0.25)
    expect(mythicValue(base({ belt: 100 }), 'eventAgain')).toBeLessThan(1)
  })

  it('Arme : un tir sur vingt abat cinq bandits', () => {
    let state = base({ revolver: 1 })
    const volleys: number[] = []
    for (let i = 1; i <= 40; i++) {
      const shot = clickBandit(state, () => 0.99)
      if (shot.volley > 1) volleys.push(i)
      state = shot.state
    }
    expect(volleys).toEqual([20, 40])
    expect(state.permanent.stats.kills).toBe(38 + 10)
    expect(clickBandit({ ...state, permanent: { ...state.permanent, stats: { ...state.permanent.stats, clicks: 19 } } }, () => 0.99, false).volley).toBe(1)
  })

  it('chaque étoile améliore sa pièce, et tout a un nom', () => {
    for (const def of MYTHICS) {
      const type = def.starEffect ?? def.effect
      for (const level of [1, 5, 40]) expect(mythicEffect(def, level + 1, type), def.id).toBeGreaterThan(mythicEffect(def, level, type))
      for (const key of [`forge.pieces.${def.id}`, `forge.effects.${def.effect}`, `forge.effects.${type}`]) expect(typeof lookupForTest(key), key).toBe('string')
    }
  })

  it('le debug donne tout, ajoute une étoile, puis efface', () => {
    const all = debugForge(debugForge(game(), 'all'), 'all')
    expect(Object.values(all.permanent.mythics)).toEqual(MYTHICS.map(() => 2))
    expect(Object.values(debugForge(all, 'reset').permanent.mythics)).toEqual(MYTHICS.map(() => 0))
  })
})
