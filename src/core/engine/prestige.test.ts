import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { DUEL } from '../../content/events'
import { PRESTIGE_NODES, PRESTIGE_NODES_BY_ID } from '../../content/prestigeNodes'
import { TOWN_PREFIXES, TOWN_SUFFIXES } from '../../content/towns'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { quotePurchase, totalProduction } from '../formulas/buildings'
import { bountyMultiplier, critChance } from '../formulas/combat'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { offlineSettings } from '../formulas/modifiers'
import { affordableNodes, dollarsForIngots, ingotGain, nodeCost, quoteNode, reachableNodes, totalIngots } from '../formulas/prestige'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState, createRunState } from '../state/initialState'
import type { GameState } from '../state/types'
import { bossReactionMs, rescueReactionMs } from './duels'
import { catchEvent, createEvents, spawnEvent } from './events'
import { buyNode, foundTown, generateTownName } from './prestige'

function game(totalEarned = 0, nodes: Record<string, number> = {}): GameState {
  const state = createInitialState(0, createRng(1))
  state.permanent.stats.totalEarned = new Decimal(totalEarned)
  state.layer1.earned = new Decimal(totalEarned)
  state.run.stats.earned = new Decimal(totalEarned)
  Object.assign(state.layer1.nodes, nodes)
  return state
}

describe('lingots', () => {
  it('suit le tableau du GDD', () => {
    const table: [number, number][] = [[0, 0], [7.8e10, 0], [8e10, 1], [2.5e12, 3], [2.5e13, 10], [2.5e14, 25], [2.5e15, 63], [2.5e16, 158], [2.5e17, 398], [2.5e23, 100_000]]
    for (const [dollars, ingots] of table) expect(totalIngots(new Decimal(dollars)).toNumber(), `${dollars}`).toBe(ingots)
  })

  it('le seuil affiché pour N lingots en donne bien N, et N − 1 juste avant', () => {
    for (const n of [1, 2, 10, 137, 5_000, 123_456]) {
      const dollars = dollarsForIngots(new Decimal(n))
      expect(totalIngots(dollars).toNumber()).toBe(n)
      expect(totalIngots(dollars.mul(1 - 1e-9)).toNumber()).toBe(n - 1)
    }
  })

  it('ne donne que la différence avec les lingots déjà gagnés', () => {
    const state = game(2.5e14)
    state.layer1.ingotsEarned = new Decimal(10)
    expect(ingotGain(state).toNumber()).toBe(15)
    state.layer1.ingotsEarned = new Decimal(30)
    expect(ingotGain(state).toNumber()).toBe(0)
  })
})

describe('fondation', () => {
  it('est impossible sans au moins 1 lingot', () => {
    const state = game(3.1e9)
    expect(foundTown(state, 5, createRng(2))).toBe(state)
  })

  it('les Routes offrent des lingots en plus, sans les retirer à la ville suivante', () => {
    const plain = game(2.5e17), paved = game(2.5e17)
    paved.run.buildings.roads = 100
    const [a, b] = [plain, paved].map((s) => foundTown(s, 5, createRng(2)))
    expect([a!, b!].map((s) => s.layer1.ingots.toNumber())).toEqual([398, 398 + Math.floor(398 * 0.1)])
    expect(b!.layer1.history.at(-1)!.ingots.toNumber()).toBe(437)
    const later = (s: GameState) => ingotGain({ ...s, layer1: { ...s.layer1, earned: new Decimal(2.5e18) } }).toNumber()
    expect(later(b!)).toBe(later(a!))
    expect(later(b!)).toBeGreaterThan(0)
  })

  it('remet la ville à zéro et garde tout le reste', () => {
    const state = game(2.5e13)
    state.run.dollars = new Decimal(500)
    state.run.buildings.ranch = 12
    state.run.equipment.hat = 5
    state.run.buffs.goldRush = 1000
    state.run.rescued.ranger = 1
    state.run.stats.playTimeMs = 6 * 3_600_000
    state.layer1.nodes.R0 = 1
    state.layer1.ingots = new Decimal(2)
    state.permanent.achievements['kills-1'] = 1
    state.permanent.allies[ALLIES[0].id] = { level: 2, notice: 3, defeats: 1, retryAt: 0, base: 0, mythic: 0, slips: 0, stars: 0 }

    const next = foundTown(state, 777, createRng(2))
    expect(next.run.dollars.toNumber()).toBe(0)
    expect(next.run.stats).toEqual(createRunState(777, createRng(1)).stats)
    expect(Object.values(next.run.buildings).every((n) => n === 0)).toBe(true)
    expect(Object.values(next.run.equipment).every((n) => n === 0)).toBe(true)
    expect(next.run.buffs.goldRush).toBe(0)
    expect(next.run.rescued).toEqual({})
    expect(next.run.startedAt).toBe(777)
    // Seul changement permanent : la malle de la nouvelle ville.
    expect(next.permanent).toEqual({ ...state.permanent, trinkets: { ...state.permanent.trinkets, chests: state.permanent.trinkets.chests + 1 } })
    expect(next.layer1.nodes.R0).toBe(1)
    expect(next.layer1.ingots.toNumber()).toBe(12)
    expect(next.layer1.ingotsEarned.toNumber()).toBe(10)
    expect(next.layer1.townsFounded).toBe(1)
    expect(next.layer1.townName).not.toBe('Dusty Gulch')
    expect(next.layer1.history).toHaveLength(1)
    expect(next.layer1.history[0]).toMatchObject({ name: 'Dusty Gulch', number: 1, startedAt: 0, playTimeMs: 6 * 3_600_000 })
    // Refonder aussitôt ne rapporte rien.
    expect(ingotGain(next).toNumber()).toBe(0)
  })

  it('le premier bandit tient compte des nœuds de renommée', () => {
    const plain = foundTown(game(2.5e13), 0, createRng(3)).run.bandit.level
    expect(foundTown(game(2.5e13, { G1: 20 }), 0, createRng(3)).run.bandit.level).toBeGreaterThan(plain)
  })

  it('l’historique survit à la sauvegarde, et une sauvegarde de l’étape 6 se charge', () => {
    const next = foundTown(game(2.5e13), 0, createRng(3))
    const loaded = deserializeSave(JSON.parse(JSON.stringify(serializeState(next, 1))), 2, createRng(1)).state
    expect(loaded.layer1).toEqual(next.layer1)

    const old = JSON.parse(JSON.stringify(serializeState(game(2.5e13), 1)))
    old.version = 6
    old.state.layer1 = { ingots: 'D:0', ingotsEarned: 'D:0', townsFounded: 0 }
    const migrated = deserializeSave(old, 2, createRng(1)).state
    expect(migrated.layer1.townName).toBe('Dusty Gulch')
    expect(ingotGain(migrated).toNumber()).toBe(10)
  })
})

describe('noms de villes', () => {
  it('sans doublon, même quand toutes les combinaisons sont prises', () => {
    const rng = createRng(9)
    const used: string[] = []
    for (let i = 0; i < TOWN_PREFIXES.length * TOWN_SUFFIXES.length + 100; i++) used.push(generateTownName(rng, used))
    expect(new Set(used).size).toBe(used.length)
    expect(used.some((name) => name.endsWith(' II'))).toBe(true)
  })
})

describe('arbre de prestige', () => {
  it('22 nœuds, 129 niveaux, des parents valides et des textes', () => {
    expect(PRESTIGE_NODES).toHaveLength(22)
    expect(PRESTIGE_NODES.reduce((sum, n) => sum + n.maxLevel, 0)).toBe(129)
    for (const def of PRESTIGE_NODES) {
      if (def.parent) expect(PRESTIGE_NODES_BY_ID[def.parent], def.id).toBeDefined()
      expect(lookupForTest(`nodes.${def.id}.name`), def.id).toBeTypeOf('string')
      expect(lookupForTest(`nodes.${def.id}.description`), def.id).toBeTypeOf('string')
      for (const effect of def.effects) expect(lookupForTest(`nodeEffects.${effect.type}`), effect.type).toBeTypeOf('string')
    }
  })

  it('coûts arrondis à l’entier', () => {
    const e1 = PRESTIGE_NODES_BY_ID.E1
    expect([1, 2, 3].map((n) => nodeCost(e1, n).toNumber())).toEqual([3, 7, 15])
  })

  it('l’aperçu avant fondation compte les ancêtres à acheter, du plus cher au moins cher', () => {
    const ids = (ingots: number) => reachableNodes(game(), new Decimal(ingots)).map((n) => n.id)
    expect(ids(0)).toEqual([])
    expect(ids(1)).toEqual(['R0'])
    expect(ids(10)).toEqual(['P1', 'E1', 'G1', 'R0'])
    expect(ids(11)[0]).toBe('Q1')
  })

  it('un achat demande le parent et assez de lingots', () => {
    let state = game()
    state.layer1.ingots = new Decimal(5)
    expect(buyNode(state, 'E1')).toBe(state)
    expect(affordableNodes(state).map((n) => n.id)).toEqual(['R0'])
    state = buyNode(state, 'R0')
    expect(state.layer1.ingots.toNumber()).toBe(4)
    expect(affordableNodes(state).map((n) => n.id)).toEqual(['E1', 'G1', 'P1'])
    state = buyNode(state, 'E1')
    expect(state.layer1.ingots.toNumber()).toBe(1)
    expect(state.layer1.ingotsSpent.toNumber()).toBe(4)
    expect(buyNode(state, 'E1')).toBe(state)
    expect(buyNode(state, 'R0')).toBe(state)
    expect(quoteNode(state, PRESTIGE_NODES_BY_ID.R0).cost).toBeNull()
  })
})

describe('effets des nœuds', () => {
  const production = (nodes: Record<string, number>) => {
    const state = game(0, nodes)
    state.run.buildings.ranch = 10
    return totalProduction(state).toNumber()
  }

  it('économie', () => {
    expect(production({ R0: 1 }) / production({})).toBeCloseTo(1.5)
    expect(production({ E1: 4, E3: 2, E5: 1 }) / production({})).toBeCloseTo(1.25 ** 4 * 1.5 ** 2 * 2)
    const cost = (state: GameState) => quotePurchase(state, BUILDINGS_BY_ID.ranch, 1).cost.toNumber()
    expect(cost(game(0, { E2: 5 })) / cost(game())).toBeCloseTo(0.95 ** 5)
  })

  it('gâchette et primes', () => {
    expect(bountyMultiplier(game(0, { G1: 2, G3: 1, G6: 1 })).toNumber()).toBeCloseTo(1.4 ** 2 * 2.8 * 5)
    expect(critChance(game(0, { G2: 5 }))).toBeCloseTo(0.07)
    expect(critChance(game(0, { G2: 5, G5: 1 }))).toBeCloseTo(0.17)
    expect(bountyMultiplier(game(0, { R0: 1, P1: 1, P2: 1, P4: 1 })).toNumber()).toBeCloseTo(1.5 * 1.25 * 1.5 * 2)
  })

  it('G5 porte le plafond de critique à 85 %', () => {
    const capped = (nodes: Record<string, number>) => {
      const state = game(0, nodes)
      state.run.equipment.scarf = 5
      state.run.equipment.boots = 5
      for (const ally of ALLIES) state.permanent.allies[ally.id].level = 5
      return critChance(state)
    }
    expect(capped({ G2: 5 })).toBeLessThanOrEqual(0.75)
    expect(capped({ G2: 5, G5: 1 })).toBeLessThanOrEqual(0.85)
    expect(capped({ G2: 5, G5: 1 })).toBeGreaterThan(capped({ G2: 5 }))
  })

  it('duels', () => {
    expect(bossReactionMs(game(0, { P3: 4 }))).toBe(DUEL.bossReactionMs + 100)
    expect(rescueReactionMs(game(0, { Q3: 2 }), ALLIES[0].id)).toBe(DUEL.rescueReactionMs + 50)
  })

  it('hors-ligne : 48 h au maximum, taux limité à 100 %', () => {
    const state = game(0, { Q1: 6, Q4: 2, Q6: 1 })
    expect(offlineSettings(state)).toEqual({ capHours: 32, rate: 0.7 })
    state.run.equipment.horse = 5
    expect(offlineSettings(state)).toEqual({ capHours: 48, rate: 1 })
  })

  it('Bonne étoile : événements et bonus 1,5 fois plus longs', () => {
    expect(catchEvent(game(0, { Q5: 1 }), 'giantNugget').state.run.buffs.goldRush).toBe(115_500)
    expect(catchEvent(game(0, { Q5: 1 }), 'wantedPoster').state.run.buffs.wanted).toBe(75)
    const rng = createRng(1)
    expect(spawnEvent(createEvents(rng), 'elixir', rng, 1.5).active!.leftMs).toBe(18_000)
  })
})
