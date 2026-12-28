import { describe, expect, it } from 'vitest'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { CONTRACT_FAMILIES, CONTRACTS_BY_ID } from '../../content/contracts'
import { LEGEND, LINE, ROUTE, STATIONS, STATIONS_BY_ID } from '../../content/line'
import { t } from '../../i18n'
import { totalProduction } from '../formulas/buildings'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { advanceContracts, contractProgress, contractsOf, dayNumber } from './contracts'
import { canFaceLegend, currentStation, deposit, depositAmount, isBuilt, legendReactionMs, missing, resolveLegend } from './line'
import { foundTown } from './prestige'
import { unlockedSkins } from './skins'
import { wearTrinket } from './trinkets'
import { buyBuilding } from './actions'
import { isForSale } from '../formulas/buildings'
import { workingCompanions } from '../formulas/modifiers'

const COST = STATIONS_BY_ID.canyon.cost
function game(patch: (s: GameState) => void = () => {}): GameState {
  const state = createInitialState(0, createRng(1))
  state.layer1.townsFounded = LINE.unlockTowns
  state.run.buildings.saloon = 10
  patch(state)
  return state
}
const rich = () => game((s) => { s.run.dollars = COST.dollars.mul(3); s.layer1.ingots = COST.ingots.mul(3) })
const paid = () => deposit(deposit(rich(), 'canyon', 'dollars', 1), 'canyon', 'ingots', 1)
const built = () => resolveLegend(paid(), 'canyon', { type: 'win', reactionMs: 400 }, 5)

describe('Ligne du Pacifique (GDD §10.8)', () => {
  it('chaque gare du trajet a son nom, et chaque gare jouable tous ses textes', () => {
    for (const id of ROUTE) expect(t(`line.stations.${id}.name`)).not.toContain('line.')
    for (const { id } of STATIONS) for (const key of ['title', 'lore', 'legend', 'advice', 'instruction', 'falseStart', 'opened', 'novelty', 'farewell']) expect(t(`line.stations.${id}.${key}`), key).not.toContain('line.')
    expect(ROUTE.slice(0, STATIONS.length)).toEqual(STATIONS.map((s) => s.id))
  })

  it('le chantier reste fermé avant la 10ᵉ ville', () => {
    const early = { ...rich(), layer1: { ...rich().layer1, townsFounded: LINE.unlockTowns - 1 } }
    expect(deposit(early, 'canyon', 'dollars', 1)).toBe(early)
  })

  it('un versement ne prend jamais plus que ce qui manque, et les lingots restent entiers', () => {
    const state = paid()
    expect(state.run.dollars.div(COST.dollars).toNumber()).toBeCloseTo(2)
    expect(state.layer1.ingots.toNumber()).toBe(COST.ingots.mul(2).toNumber())
    expect(state.layer1.ingotsSpent.toNumber()).toBe(COST.ingots.toNumber())
    expect(deposit(state, 'canyon', 'dollars', 1)).toBe(state)
    expect(depositAmount(game((s) => { s.layer1.ingots = new Decimal(15) }), 'canyon', 'ingots', 0.1).toNumber()).toBe(1)
  })

  it('rien à verser : rien ne change', () => {
    const poor = game()
    expect(deposit(poor, 'canyon', 'dollars', 1)).toBe(poor)
    // Même très riche, les trois boutons restent trois choix
    for (const currency of ['dollars', 'ingots'] as const) expect([0.1, 0.5, 1].map((share) => depositAmount(rich(), 'canyon', currency, share).div(COST[currency]).toNumber())).toEqual([0.1, 0.5, 1])
  })

  it('les versements survivent à une nouvelle ville et à la sauvegarde', () => {
    const half = deposit(game((s) => { s.run.dollars = COST.dollars.div(2); s.permanent.stats.totalEarned = new Decimal(1e22) }), 'canyon', 'dollars', 1)
    const moved = foundTown(half, 9, createRng(3))
    expect(moved.layer1.townsFounded).toBe(LINE.unlockTowns + 1)
    const loaded = deserializeSave(JSON.parse(JSON.stringify(serializeState(moved, 1))), 2, createRng(1)).state
    expect(missing(loaded, 'canyon', 'dollars').div(COST.dollars).toNumber()).toBeCloseTo(0.5)
  })

  it('une ancienne sauvegarde sans Ligne ni contrats démarre au début du chantier', () => {
    const old = JSON.parse(JSON.stringify(serializeState(game(), 1)))
    delete old.state.permanent.line
    delete old.state.permanent.contracts
    const { state } = deserializeSave(old, 2, createRng(1))
    expect(currentStation(state)?.id).toBe('canyon')
    expect(state.permanent.contracts.total).toBe(0)
  })

  it('la légende attend que tout soit payé ; une défaite ne coûte rien et la ralentit', () => {
    expect(canFaceLegend(deposit(rich(), 'canyon', 'dollars', 1), 'canyon')).toBe(false)
    const state = paid()
    expect(canFaceLegend(state, 'canyon')).toBe(true)
    const lost = resolveLegend(state, 'canyon', { type: 'lose' }, 5)
    expect(isBuilt(lost, 'canyon')).toBe(false)
    expect(canFaceLegend(lost, 'canyon')).toBe(true)
    expect(legendReactionMs(lost, 'canyon') - legendReactionMs(state, 'canyon')).toBe(LEGEND.reactionPerDefeat)
  })

  it('la victoire ouvre la gare : production doublée, décor posé, malles', () => {
    const [before, after] = [paid(), built()]
    expect(totalProduction(after).div(totalProduction(before)).toNumber()).toBeCloseTo(2)
    expect(after.permanent.settings.scenery).toBe('canyon')
    expect(after.permanent.trinkets.chests - before.permanent.trinkets.chests).toBe(LINE.chests)
    expect(currentStation(after)?.id).toBe('plains')
    expect(resolveLegend(after, 'canyon', { type: 'win', reactionMs: 1 }, 6)).toBe(after)
  })

  const open = (state: GameState, id: string) => {
    const { cost } = STATIONS_BY_ID[id]
    return resolveLegend({ ...state, permanent: { ...state.permanent, line: { ...state.permanent.line, [id]: { ...state.permanent.line[id], ...cost } } } }, id, { type: 'win', reactionMs: 400 }, 5)
  }

  it('les Grandes Plaines envoient un deuxième compagnon au travail', () => {
    const state = built()
    state.permanent.companion = { ...state.permanent.companion, active: 'raccoon', unlocked: { armadillo: 1, raccoon: 1 } }
    expect(workingCompanions(state).map((c) => c.id)).toEqual(['raccoon'])
    expect(workingCompanions(open(state, 'plains')).map((c) => c.id)).toEqual(['raccoon', 'armadillo'])
  })

  it('le Télégraphe n’est en vente qu’une fois la gare des Rocheuses ouverte, et reste acquis en changeant de ville', () => {
    const before = open(built(), 'plains')
    before.run.dollars = new Decimal('1e30')
    expect(isForSale(before, BUILDINGS_BY_ID.telegraph)).toBe(false)
    expect(buyBuilding(before, 'telegraph', 1).run.buildings.telegraph ?? 0).toBe(0)
    const after = open(before, 'rockies')
    after.run.dollars = new Decimal('1e30')
    expect(currentStation(after)?.id).toBe('saltLake')
    expect(isForSale(after, BUILDINGS_BY_ID.telegraph)).toBe(true)
    expect(buyBuilding(after, 'telegraph', 1).run.buildings.telegraph).toBe(1)
    after.run.stats.earned = new Decimal('1e30')
    expect(isForSale(foundTown(after, 9, createRng(2)), BUILDINGS_BY_ID.telegraph)).toBe(true)
  })

  it('le Lac salé donne une 4ᵉ place d’accessoire, gardée par la sauvegarde ; sans lui, elle n’existe pas', () => {
    const before = open(open(built(), 'plains'), 'rockies'), levels = { canteen: 1, dice: 1, star: 1, ace: 1 }
    before.permanent.trinkets = { ...before.permanent.trinkets, levels: { ...before.permanent.trinkets.levels, ...levels }, slots: ['canteen', 'dice', 'star'] }
    expect(wearTrinket(before, 3, 'ace')).toBe(before)
    const after = open(before, 'saltLake')
    expect(after.permanent.trinkets.slots).toEqual(['canteen', 'dice', 'star', ''])
    const full = wearTrinket(after, 3, 'ace')
    const read = (s: GameState) => deserializeSave(JSON.parse(JSON.stringify(serializeState(s, 1))), 2, createRng(1)).state.permanent.trinkets.slots
    expect(read(full)).toEqual(['canteen', 'dice', 'star', 'ace'])
    expect(read(before)).toHaveLength(3)
    // Une sauvegarde d'avant, gare ouverte mais trois places : la quatrième apparaît
    expect(read({ ...full, permanent: { ...full.permanent, trinkets: { ...full.permanent.trinkets, slots: ['canteen', 'dice', 'star'] } } })).toEqual(['canteen', 'dice', 'star', ''])
  })

  it('la Sierra ouvre la Fabrique de dynamite, le Pacifique termine la ligne et donne son skin', () => {
    const lake = open(open(open(built(), 'plains'), 'rockies'), 'saltLake')
    expect(isForSale(lake, BUILDINGS_BY_ID.dynamite)).toBe(false)
    const sierra = open(lake, 'sierra')
    expect(isForSale(sierra, BUILDINGS_BY_ID.dynamite)).toBe(true)
    expect(unlockedSkins(sierra)).not.toContain('ember')
    const end = open(sierra, 'pacific')
    expect(currentStation(end)).toBeUndefined()
    expect(unlockedSkins(end)).toContain('ember')
    // Les Routes n'arrivent qu'au bout
    expect([isForSale(sierra, BUILDINGS_BY_ID.roads), isForSale(end, BUILDINGS_BY_ID.roads)]).toEqual([false, true])
  })

  it('ton double finit à la vitesse de ton record, sans devenir imbattable', () => {
    const last = (best: number) => legendReactionMs(game((s) => { s.permanent.stats.bestReactionMs = best }), 'pacific', 2)
    expect([last(0), last(100), last(300), last(900)]).toEqual([480, LEGEND.record.minMs, 430, LEGEND.record.maxMs])
  })

  it('chaque frère a son temps de réaction, et ne s’échauffe pas ; le Trappeur blanc, si', () => {
    const state = game()
    expect(new Set([0, 1, 2].map((hits) => legendReactionMs(state, 'plains', hits))).size).toBe(3)
    expect(legendReactionMs(state, 'rockies', 0) - legendReactionMs(state, 'rockies', 2)).toBe(LEGEND.reactionPerHit * 2)
  })
})

describe('contrats du jour (GDD §10.9)', () => {
  const DAY = 20_000
  const count = (state: GameState, patch: Partial<GameState['permanent']['stats']>): GameState => ({ ...state, permanent: { ...state.permanent, stats: { ...state.permanent.stats, ...patch } } })

  it('un par famille, avec un texte, et tous sortent un jour ou l’autre', () => {
    const seen = new Set(Array.from({ length: 18 }, (_, i) => contractsOf(DAY + i)).flat())
    expect([...seen].sort()).toEqual(Object.keys(CONTRACTS_BY_ID).sort())
    expect(contractsOf(DAY)).toHaveLength(CONTRACT_FAMILIES.length)
    for (const id of seen) expect(t(`contracts.list.${id}`, { count: 1 })).not.toContain('contracts.')
  })

  it('le jour change à minuit, heure du joueur', () => {
    const midnight = Date.UTC(2026, 11, 24)
    expect(dayNumber(midnight, 0) - dayNumber(midnight - 1, 0)).toBe(1)
    expect(dayNumber(midnight - 3_600_000, -60)).toBe(dayNumber(midnight, 0))
  })

  it('fermés tant que la gare ne l’est pas', () => {
    expect(advanceContracts(paid(), DAY).state.permanent.contracts.day).toBe(0)
  })

  it('on part des compteurs du matin, chaque contrat paie une fois, les trois donnent une malle', () => {
    const day = Array.from({ length: 18 }, (_, i) => DAY + i).find((d) => contractsOf(d).join() === 'kills,buildings,events')!
    // Poche vide : sur 1e20 $, la paie d'un contrat se perdrait dans l'arrondi.
    const broke = { ...built(), run: { ...built().run, dollars: new Decimal(0) } }
    const start = advanceContracts(count(broke, { kills: 5_000, buildingsBought: 900, eventsCaught: 40 }), day).state
    expect(contractProgress(start, 'kills')).toBe(0)
    const one = advanceContracts(count(start, { kills: 6_600 }), day)
    expect(one).toMatchObject({ done: ['kills'], chest: false })
    expect(one.state.run.dollars.gt(start.run.dollars)).toBe(true)
    expect(advanceContracts(one.state, day).state).toBe(one.state)
    const all = advanceContracts(count(one.state, { buildingsBought: 1_100, eventsCaught: 46 }), day)
    expect(all.chest).toBe(true)
    expect(all.state.permanent.contracts.total).toBe(3)
    const tomorrow = advanceContracts(all.state, day + 1).state
    expect(tomorrow.permanent.contracts).toMatchObject({ done: {}, total: 3 })
    expect(contractsOf(day + 1).every((id) => contractProgress(tomorrow, id) === 0)).toBe(true)
  })
})
