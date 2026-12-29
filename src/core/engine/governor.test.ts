import { describe, expect, it } from 'vitest'
import { BUILDINGS, BUILDINGS_BY_ID } from '../../content/buildings'
import { MYTHIC_STAGE } from '../../content/mythicAllies'
import { GOVERNOR, LAW, type DecreeId, type LawId } from '../../content/laws'
import { STATIONS } from '../../content/line'
import { BALANCE } from '../../content/balance'
import { decide, goesBack, playerActions } from '../../sync/protocol'
import { buildingOutput, quotePurchase, totalProduction } from '../formulas/buildings'
import { bountyFor } from '../formulas/combat'
import { costModifier, goldenChanceMultiplier, isBuilt, isDark, keptProduction, offlineSettings } from '../formulas/modifiers'
import { ingotGain } from '../formulas/prestige'
import { ingotsEver, townsEver } from '../formulas/territory'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { buyBuilding, clickBandit } from './actions'
import { autoBuy } from './decrees'
import { resolveBossDuel } from './duels'
import { advanceEvents, clearEvent, createEvents } from './events'
import { ballotError, canLeave, ingotsForSignatures, leaveTerritory, signaturesFor, signDecree, type Ballot } from './governor'
import { unlockedSkins } from './skins'
import { tick } from './tick'

const rng = createRng(3)
/** Une partie arrivée au Pacifique, avec cinq signatures à prendre. */
function pacific(): GameState {
  const state = createInitialState(0, rng)
  for (const { id } of STATIONS) state.permanent.line[id].builtAt = 1
  state.layer1.townsFounded = 21
  state.layer1.ingotsEarned = new Decimal(8_100_000)
  state.layer1.ingots = new Decimal(5_000)
  state.layer1.nodes.R0 = 1
  state.layer1.history = [{ name: 'Dusty Gulch', number: 1, startedAt: 0, playTimeMs: 1, earned: new Decimal(1), ingots: new Decimal(1) }]
  state.permanent.mythics.hat = 2
  state.permanent.allies.papyPepite.level = 5
  state.permanent.stats.playTimeMs = 1_000
  state.run.dollars = new Decimal(1e30)
  state.run.buildings.saloon = 40
  return state
}
const vote = (...laws: LawId[]): Ballot => ({ laws, monopoly: laws.includes('monopoly') ? 'saloon' : '' })
/** Un territoire neuf sous ces lois, avec de quoi produire. */
function under(...laws: LawId[]): GameState {
  const state = createInitialState(0, rng)
  state.layer1.laws = laws
  state.layer1.monopoly = 'saloon'
  state.run.buildings.saloon = state.run.buildings.ranch = 5
  state.run.dollars = new Decimal(1e40)
  return state
}
const ratio = (value: (s: GameState) => Decimal, ...laws: LawId[]) => value(under(...laws)).div(value(under())).toNumber()

describe('départ du Gouverneur (GDD §10.7)', () => {
  it('compte une signature à 100 000 lingots, puis une à chaque triplement', () => {
    expect([0, 99_999, 100_000, 299_999, 300_000, 900_000, 8_100_000].map((n) => signaturesFor(new Decimal(n)))).toEqual([0, 0, 1, 1, 2, 3, 5])
    for (let n = 1; n < 30; n++) expect(signaturesFor(ingotsForSignatures(n))).toBe(n)
  })

  it('ne s’ouvre qu’avec la gare du Pacifique et une signature', () => {
    const state = pacific()
    expect(canLeave(state)).toBe(true)
    state.permanent.line[GOVERNOR.station].builtAt = 0
    expect(canLeave(state)).toBe(false)
    const poor = pacific()
    poor.layer1.ingotsEarned = new Decimal(99_999)
    expect(leaveTerritory(poor, vote('cleanHands', 'monopoly'), 5, rng)).toBe(poor)
  })

  it('refuse un vote incomplet, contradictoire ou trop cher', () => {
    const state = pacific()
    expect(ballotError(state, vote('monopoly'))).toBe('seats')
    expect(ballotError(state, vote('monopoly', 'monopoly'))).toBe('seats')
    expect(ballotError(state, vote('cleanHands', 'quickTrigger'))).toBe('clash')
    expect(ballotError(state, { laws: ['cleanHands', 'monopoly'], monopoly: '' })).toBe('building')
    state.layer1.ingotsEarned = new Decimal(300_000)
    expect(ballotError(state, vote('curfew', 'duelLaw'))).toBe('signatures')
    expect(ballotError(state, vote('curfew', 'cleanHands'))).toBeNull()
  })

  it('laisse la ville, les lingots et l’arbre ; garde tout le reste', () => {
    const before = pacific(), after = leaveTerritory(before, vote('curfew', 'monopoly'), 5, rng)
    expect(after.run.dollars.toNumber()).toBe(0)
    expect(after.run.buildings.saloon).toBe(0)
    expect(after.run.equipment).toMatchObject({ hat: 5, vest: 0 })
    expect(after.layer1).toMatchObject({ townsFounded: 0, history: [], laws: ['curfew', 'monopoly'], monopoly: 'saloon', startedPlayMs: 1_000 })
    expect([after.layer1.ingots, after.layer1.ingotsEarned, after.layer1.earned, ingotGain(after)].map((d) => d.toNumber())).toEqual([0, 0, 0, 0])
    expect(after.layer1.nodes.R0).toBe(0)
    expect(['Dusty Gulch', before.layer1.townName]).not.toContain(after.layer1.townName)
    expect(after.permanent.allies).toEqual(before.permanent.allies)
    expect(STATIONS.every((s) => isBuilt(after, s.id))).toBe(true)
    // Cinq gagnées, deux dépensées pour le Couvre-feu, qui reste débloqué.
    expect(after.permanent.governor).toMatchObject({ signatures: 3, unlocked: { curfew: 1 }, towns: 21 })
    expect(after.permanent.governor.archive).toMatchObject([{ number: 1, laws: [], towns: 22, signatures: 5, playTimeMs: 1_000, endedAt: 5 }])
  })

  it('ne referme rien de ce que les villes et les lingots avaient ouvert', () => {
    const before = pacific(), after = leaveTerritory(before, vote('cleanHands', 'monopoly'), 5, rng)
    expect(townsEver(after)).toBe(21)
    expect(ingotsEver(after).toNumber()).toBe(8_100_000)
    expect(unlockedSkins(after)).toEqual(unlockedSkins(before))
    // La synchro y voit bien une suite, pas un retour en arrière.
    expect(goesBack(after, before)).toBe(false)
    expect(goesBack(before, after)).toBe(false)
  })

  it('survit à la sauvegarde', () => {
    const after = leaveTerritory(pacific(), vote('duelLaw', 'monopoly'), 5, rng)
    const { state } = deserializeSave(JSON.parse(JSON.stringify(serializeState(after, 9))), 9, rng)
    expect(state.layer1).toEqual(after.layer1)
    expect(state.permanent.governor).toEqual(after.permanent.governor)
  })

  it('réduit les bonus gardés, jamais le gain de base', () => {
    const state = pacific()
    const harsh: GameState = { ...state, permanent: { ...state.permanent, governor: { ...state.permanent.governor, archive: [{} as never] } } }
    const kept = keptProduction(state)
    expect(kept).toBeGreaterThan(10)
    expect(totalProduction(harsh).div(totalProduction(state)).toNumber()).toBeCloseTo((1 + kept * GOVERNOR.income) / kept, 8)
  })

  it('laisse toujours acheter les premiers bâtiments, même sans aucun bonus', () => {
    for (const laws of [vote('cleanHands', 'smallTowns'), vote('quickTrigger', 'curfew'), vote('cleanHands', 'monopoly')]) {
      const before = pacific()
      before.permanent.allies.papyPepite.level = 0
      let state = leaveTerritory(before, laws, 5, rng)
      expect(state).not.toBe(before)
      for (let i = 0; i < 30; i++) state = clickBandit(state, rng).state
      state = buyBuilding(state, 'prospector', 1)
      expect(state.run.buildings.prospector).toBe(1)
      // Ensuite, la ville avance même sans un tir de plus.
      for (let i = 0; i < 1_800; i++) state = buyBuilding(tick(state, 1_000), 'prospector', 1)
      expect(state.run.buildings.prospector).toBeGreaterThan(15)
    }
  })
})

describe('lois', () => {
  it('Mains propres : production ×4, tirs gratuits dès le premier bâtiment', () => {
    expect(ratio(totalProduction, 'cleanHands')).toBeCloseTo(4)
    const state = under('cleanHands')
    expect(clickBandit(state, rng).bounty.toNumber()).toBe(0)
    state.run.buildings = {}
    expect(clickBandit(state, rng).bounty.toNumber()).toBeGreaterThan(0)
  })

  it('Gâchette facile : tirs ×10, production ÷2, et la série tient', () => {
    expect(ratio(bountyFor, 'quickTrigger')).toBeCloseTo(10)
    expect(ratio(totalProduction, 'quickTrigger')).toBeCloseTo(0.5)
    const state = under('quickTrigger')
    state.run.streak = BALANCE.streakShots
    expect(tick(state, 3_600_000).run.streak).toBe(BALANCE.streakShots)
  })

  it('Monopole : le bâtiment choisi ×20, les autres ÷2', () => {
    const output = (id: string) => (s: GameState) => buildingOutput(s, BUILDINGS_BY_ID[id], 5)
    expect(ratio(output('saloon'), 'monopoly')).toBeCloseTo(20)
    expect(ratio(output('ranch'), 'monopoly')).toBeCloseTo(0.5)
  })

  it('Couvre-feu : toujours nuit, bandits en or ×3, absences ÷2', () => {
    const state = under('curfew')
    expect(isDark(state)).toBe(true)
    expect(isDark(under())).toBe(false)
    expect(goldenChanceMultiplier(state) / goldenChanceMultiplier(under())).toBeCloseTo(3)
    expect(offlineSettings(state).rate / offlineSettings(under()).rate).toBeCloseTo(0.5)
  })

  it('Loi du duel : un chef toutes les cinq minutes et rien d’autre, payé ×3', () => {
    const clock = { gameMs: 1_000, realMs: 1_000, frequency: 50, visible: true, onlyBosses: true }
    let events = createEvents(rng)
    const seen: { id: string; at: number }[] = []
    for (let s = 1; s <= 1_800; s++) {
      events = advanceEvents(events, clock, rng)
      if (events.active) { seen.push({ id: events.active.id, at: s }); events = clearEvent(events, rng) }
    }
    expect(seen).toEqual([300, 600, 900, 1_200, 1_500, 1_800].map((at) => ({ id: 'gangBoss', at })))
    const win = (s: GameState) => resolveBossDuel(s, { type: 'win', reactionMs: 300 })
    expect(ratio((s) => win(s).gain, 'duelLaw')).toBeCloseTo(LAW.duelLaw.gain)
    let state = under('duelLaw')
    for (let i = 0; i < 5; i++) state = win(state).state
    expect(state.permanent.trinkets.chests).toBe(5 + LAW.duelLaw.chests)
  })

  it('Petites villes : moitié prix, 200 exemplaires au plus', () => {
    expect(costModifier(under('smallTowns')) / costModifier(under())).toBeCloseTo(0.5)
    const state = under('smallTowns'), def = BUILDINGS[0]
    state.run.buildings[def.id] = 195
    expect(quotePurchase(state, def, 10).amount).toBe(5)
    const full = buyBuilding(state, def.id, 'max')
    expect(full.run.buildings[def.id]).toBe(200)
    expect(quotePurchase(full, def, 1)).toMatchObject({ amount: 0, affordable: false })
    expect(buyBuilding(full, def.id, 1)).toBe(full)
  })
})

/** Une partie au Pacifique, avec ces décrets déjà signés. */
function withDecrees(...ids: DecreeId[]): GameState {
  const state = pacific()
  state.permanent.governor.unlocked = Object.fromEntries(ids.map((id) => [id, 1]))
  return state
}

describe('décrets', () => {
  it('se signent une fois, avec les signatures en poche', () => {
    const state = pacific()
    expect(signDecree(state, 'settlers')).toBe(state)
    state.permanent.governor.signatures = 3
    const one = signDecree(state, 'tailor')
    expect(one.permanent.governor).toMatchObject({ signatures: 1, unlocked: { tailor: 1 } })
    expect(signDecree(one, 'tailor')).toBe(one)
    expect(signDecree(one, 'thirdSeat')).toBe(one)
    // Ils suivent le Gouverneur, et le bureau l'appelle s'il a de quoi en signer un autre.
    const away = leaveTerritory(one, vote('cleanHands', 'monopoly'), 5, rng)
    expect(away.permanent.governor).toMatchObject({ signatures: 6, unlocked: { tailor: 1 }, seen: 0 })
  })

  it('Prospecteurs : dix de chacun des trois premiers, en plus de ceux de Dynamite Dan', () => {
    const after = leaveTerritory(withDecrees('settlers'), vote('cleanHands', 'monopoly'), 5, rng)
    expect(BUILDINGS.map((b) => after.run.buildings[b.id]).slice(0, 4)).toEqual([10, 10, 10, 0])
    const rich = withDecrees('settlers')
    rich.permanent.allies.dynamiteDan.mythic = MYTHIC_STAGE.free
    const both = leaveTerritory(rich, vote('cleanHands', 'monopoly'), 5, rng).run.buildings
    expect(both.prospector - both.undertaker).toBe(10)
    expect(both.undertaker).toBeGreaterThan(0)
  })

  it('Troisième siège : trois lois, ou toujours deux', () => {
    const three = vote('cleanHands', 'monopoly', 'curfew')
    expect(ballotError(pacific(), three)).toBe('seats')
    const state = withDecrees('thirdSeat')
    expect(ballotError(state, three)).toBeNull()
    expect(ballotError(state, vote('cleanHands', 'monopoly'))).toBeNull()
    expect(ballotError(state, vote('cleanHands', 'monopoly', 'quickTrigger'))).toBe('clash')
    expect(leaveTerritory(state, three, 5, rng).layer1.laws).toHaveLength(3)
  })

  it('Contremaître : achète seul, laisse la réserve, et s’arrête en pause', () => {
    const start = leaveTerritory(withDecrees('foreman'), vote('cleanHands', 'monopoly'), 5, rng)
    start.run.dollars = new Decimal(1_000)
    start.permanent.settings.reserve = 1
    const after = autoBuy(start)
    const built = after.permanent.governor.autoBuilt
    expect(built).toBeGreaterThan(0)
    expect(after.permanent.stats.buildingsBought - start.permanent.stats.buildingsBought).toBe(built)
    // Une réserve lui fait garder davantage.
    const spender = autoBuy({ ...start, permanent: { ...start.permanent, settings: { ...start.permanent.settings, reserve: 0 } } })
    expect(after.run.dollars.gt(spender.run.dollars)).toBe(true)
    expect(autoBuy({ ...start, permanent: { ...start.permanent, settings: { ...start.permanent.settings, foreman: false } } }).run.buildings).toEqual(start.run.buildings)
    // Sans décret, rien ne bouge.
    const state = pacific()
    expect(autoBuy(state)).toBe(state)
    // Il fait vivre une ville tout seul, sans rester bloqué.
    let town = start
    for (let i = 0; i < 7_200; i++) town = autoBuy(tick(town, 500))
    expect(Object.values(town.run.buildings).filter((n) => n > 0).length).toBeGreaterThan(4)
    expect(town.run.dollars.lt(town.run.stats.earned.div(2))).toBe(true)
  })

  it('Contremaître : n’achète que les bâtiments acceptés, et la consigne survit à la sauvegarde', () => {
    const start = leaveTerritory(withDecrees('foreman'), vote('cleanHands', 'monopoly'), 5, rng)
    start.permanent.settings.foremanSkips = BUILDINGS.map((b) => b.id).filter((id) => id !== 'ranch')
    start.run.dollars = start.run.stats.earned = new Decimal(1e12)
    const { state } = deserializeSave(JSON.parse(JSON.stringify(serializeState(start, 9))), 9, rng)
    const after = autoBuy(state)
    expect(after.run.buildings.ranch).toBe(10)
    expect(after.permanent.governor.autoBuilt).toBe(10)
    const none = { ...start, permanent: { ...start.permanent, settings: { ...start.permanent.settings, foremanSkips: BUILDINGS.map((b) => b.id) } } }
    expect(autoBuy(none).run.buildings).toEqual(start.run.buildings)
    // À la main, tout reste en vente.
    expect(buyBuilding(none, 'saloon', 1).run.buildings.saloon).toBe(start.run.buildings.saloon + 1)
  })

  it('Contremaître : respecte la limite de « Petites villes »', () => {
    const state = under('smallTowns')
    state.permanent.governor.unlocked.foreman = 1
    let town = state
    for (let i = 0; i < 400; i++) town = autoBuy(town)
    expect(Math.max(...Object.values(town.run.buildings))).toBe(200)
  })

  it('Tailleur : achète l’équipement ordinaire', () => {
    const start = leaveTerritory(withDecrees('tailor'), vote('cleanHands', 'monopoly'), 5, rng)
    start.run.dollars = start.run.stats.earned = new Decimal(1e9)
    let town = start
    for (let i = 0; i < 10; i++) town = autoBuy(town)
    expect(town.run.equipment.vest).toBeGreaterThan(0)
    expect(town.run.tailored).toBeGreaterThan(0)
    expect(town.run.buildings).toEqual(start.run.buildings)
  })

  it('Tailleur : en milieu de ville aussi, avec le Contremaître qui dépense à côté', () => {
    let town = leaveTerritory(withDecrees('tailor', 'foreman'), vote('cleanHands', 'monopoly'), 5, rng)
    for (const id of Object.keys(town.run.equipment)) town.run.equipment[id] = 4
    for (const { id } of BUILDINGS.slice(0, 6)) town.run.buildings[id] = 110
    town.run.dollars = town.run.stats.earned = new Decimal(2.4e14)
    town = autoBuy(town)
    expect(town.run.equipment).toMatchObject({ hat: 5, scarf: 5, vest: 5, revolver: 5 })
  })

  it('leurs achats ne passent pas pour des gestes du joueur : un PC resté allumé ne crée pas de conflit', () => {
    const base = leaveTerritory(withDecrees('foreman', 'tailor'), vote('cleanHands', 'monopoly'), 5, rng)
    const link = { code: 'X', rev: 1, actions: playerActions(base) }
    let idle = { ...base, run: { ...base.run, dollars: new Decimal(1e9), stats: { ...base.run.stats, earned: new Decimal(1e9) } } }
    for (let i = 0; i < 50; i++) idle = autoBuy(idle)
    expect(idle.permanent.governor.autoBuilt).toBeGreaterThan(100)
    expect(idle.run.tailored).toBeGreaterThan(0)
    expect(playerActions(idle)).toBe(link.actions)
    // Le téléphone a joué entre-temps : le PC prend la suite sans question.
    const phone = buyBuilding({ ...base, run: { ...base.run, dollars: new Decimal(1e6) } }, 'prospector', 10)
    expect(decide(link, idle, phone)).toBe('take')
    // Un achat à la main reste un geste.
    expect(playerActions(buyBuilding(idle, 'prospector', 1))).not.toBe(link.actions)
  })
})
