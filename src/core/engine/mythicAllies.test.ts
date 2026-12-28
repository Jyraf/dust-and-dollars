import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { BUILDINGS } from '../../content/buildings'
import { GRAND_DUEL, MYTHIC_ALLIES, POWER, powersAt } from '../../content/mythicAllies'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { buyBuilding, clickBandit } from './actions'
import { rescueReady, rescueRetryMs, withAlly } from './allies'
import { ingotGainBonus, powerOf, productionMultiplier, rescueReactionBonus } from '../formulas/modifiers'
import { applyOffline } from './offline'
import { advanceEvents, catchNugget, createEvents, encoreEvent, pickEvent } from './events'
import { advancePowers, canGrandDuel, canTrack, debugAllyStar, debugGrandDuel, debugMythicAllies, freeAlly, grandDuelMs, isMythicAlly, isTied, mythicAllies, mythicDoneHere, mythicProgress, resolveGrandDuel, slipEscape, trackAlly, trackedAlly } from './mythicAllies'

const fresh = (): GameState => createInitialState(0, createRng(1))
const WIN = { type: 'win', reactionMs: 200 } as const
const mythic = (id: string, state = fresh()) => withAlly(state, id, { level: 5, mythic: 2 })

describe('devenir mythique', () => {
  it('chaque allié a un pouvoir à lui, un mini-jeu et ses textes', () => {
    expect(Object.keys(MYTHIC_ALLIES).sort()).toEqual(ALLIES.map((a) => a.id).sort())
    expect(new Set(Object.values(MYTHIC_ALLIES).map((m) => m.power)).size).toBe(ALLIES.length)
    for (const { id } of ALLIES) for (const key of ['title', 'power', 'plea', 'comeback', 'free']) expect(lookupForTest(`mythicAllies.${id}.${key}`), `${id}.${key}`).toBeTypeOf('string')
  })

  it('on suit un allié au niveau 5, un seul à la fois', () => {
    const state = withAlly(withAlly(fresh(), 'rosieLasso', { level: 5 }), 'papyPepite', { level: 4 })
    expect(canTrack(state, 'papyPepite')).toBe(false)
    expect(trackedAlly(trackAlly(state, 'papyPepite'))).toBeNull()
    expect(trackedAlly(trackAlly(state, 'rosieLasso'))).toBe('rosieLasso')
  })

  it("le ravisseur attend l'objectif, puis on libère l'allié", () => {
    const tracked = trackAlly(withAlly(fresh(), 'rosieLasso', { level: 5 }), 'rosieLasso')
    expect(canGrandDuel(tracked)).toBe(false)
    const ready = { ...tracked, run: { ...tracked.run, buildings: { ...tracked.run.buildings, ranch: 150 } } }
    expect(canGrandDuel(ready)).toBe(true)
    const beaten = resolveGrandDuel(ready, WIN)
    expect(isTied(beaten, 'rosieLasso')).toBe(true)
    expect(isMythicAlly(beaten, 'rosieLasso')).toBe(false)
    // On ne change plus d'avis, et le duel ne se rejoue pas.
    expect(canGrandDuel(beaten)).toBe(false)
    expect(canTrack(withAlly(beaten, 'papyPepite', { level: 5 }), 'papyPepite')).toBe(false)
    const slipped = slipEscape(beaten, 'rosieLasso')
    expect(slipped.permanent.allies.rosieLasso!.slips).toBe(1)
    const free = freeAlly(slipped, 'rosieLasso')
    expect(mythicAllies(free)).toEqual(['rosieLasso'])
    expect(trackedAlly(free)).toBeNull()
  })

  it('un seul par ville', () => {
    const free = freeAlly(resolveGrandDuel(debugGrandDuel(fresh(), 'rosieLasso'), WIN), 'rosieLasso')
    expect(mythicDoneHere(free)).toBe(true)
    const next = debugGrandDuel(free, 'papyPepite')
    expect(canGrandDuel({ ...next, run: { ...next.run, mythicAlly: 'rosieLasso' } })).toBe(false)
  })

  it('perdu : une minute à attendre, et un ravisseur plus lent', () => {
    const ready = debugGrandDuel(fresh(), 'rosieLasso')
    expect(grandDuelMs(ready, 'rosieLasso')).toBe(GRAND_DUEL.reactionMs)
    const lost = resolveGrandDuel(ready, { type: 'lose' })
    expect(canGrandDuel(lost)).toBe(false)
    expect(grandDuelMs(lost, 'rosieLasso')).toBeGreaterThan(GRAND_DUEL.reactionMs)
    const later = { ...lost, permanent: { ...lost.permanent, stats: { ...lost.permanent.stats, playTimeMs: lost.permanent.stats.playTimeMs + 61_000 } } }
    expect(canGrandDuel(later)).toBe(true)
  })
})

describe('étoiles', () => {
  const leave = (state: GameState): GameState => ({ ...state, run: { ...state.run, mythicAlly: '' } })
  const starred = (id: string, stars: number) => withAlly(fresh(), id, { level: 5, mythic: 2, stars })

  it('un mythique suivi retrouve son ravisseur : une étoile, sans mini-jeu, et il reste suivi', () => {
    const state = trackAlly(mythic('rosieLasso'), 'rosieLasso')
    expect(trackedAlly(state)).toBe('rosieLasso')
    expect(mythicProgress(state, 'rosieLasso').threshold).toBe(160)
    const won = resolveGrandDuel(debugAllyStar(state, 'rosieLasso'), WIN)
    expect(won.permanent.allies.rosieLasso).toMatchObject({ mythic: 2, stars: 1, defeats: 0 })
    expect(isTied(won, 'rosieLasso')).toBe(false)
    expect(trackedAlly(won)).toBe('rosieLasso')
    // Une par ville, et la suivante demande dix bâtiments de plus.
    expect(canGrandDuel(won)).toBe(false)
    expect(mythicProgress(won, 'rosieLasso').threshold).toBe(170)
    expect(canGrandDuel({ ...leave(won), run: { ...leave(won).run, buildings: { ...won.run.buildings, ranch: 170 } } })).toBe(true)
  })

  it('perdre ne retire rien', () => {
    const lost = resolveGrandDuel(debugAllyStar(starred('mayor', 3), 'mayor'), { type: 'lose' })
    expect(lost.permanent.allies.mayor).toMatchObject({ mythic: 2, stars: 3, defeats: 1 })
  })

  it('le délai après une défaite s’écoule aussi quand le jeu est fermé', () => {
    const lost = resolveGrandDuel(debugAllyStar(mythic('mayor'), 'mayor'), { type: 'lose' })
    expect(rescueRetryMs(lost, 'mayor')).toBe(60_000)
    expect(rescueRetryMs(applyOffline(lost, 5_000).state, 'mayor')).toBe(55_000)
    expect(canGrandDuel(applyOffline(lost, 3_600_000).state)).toBe(true)
    // Horloge reculée : rien ne bouge.
    expect(applyOffline(lost, -5_000).state).toBe(lost)
  })

  it('les compteurs cumulés repartent de zéro à chaque étoile', () => {
    const won = resolveGrandDuel(debugAllyStar(mythic('gunsmith'), 'gunsmith'), WIN)
    expect(mythicProgress(won, 'gunsmith')).toEqual({ value: 0, threshold: 44_000 })
  })

  it('le ravisseur accélère, jusqu’à un plancher', () => {
    expect(grandDuelMs(starred('mayor', 2), 'mayor')).toBe(GRAND_DUEL.reactionMs - 2 * GRAND_DUEL.reactionPerStar)
    expect(grandDuelMs(starred('mayor', 200), 'mayor')).toBe(GRAND_DUEL.reactionMin)
  })

  it('chacune donne 3 % de production totale, et 10 % de pouvoir', () => {
    const ratio = (a: GameState, b: GameState) => productionMultiplier(a) / productionMultiplier(b)
    expect(ratio(starred('rosieLasso', 5), mythic('rosieLasso'))).toBeCloseTo(1.15)
    expect(powerOf(starred('gunsmith', 2), 'bullet').mult).toBeCloseTo(18)
    expect(powerOf(fresh(), 'bullet')).toBe(POWER.bullet)
    expect(rescueReactionBonus(starred('gedeonBourde', 2)) - rescueReactionBonus(mythic('gedeonBourde'))).toBe(10)
    // Sans être mythique, les étoiles ne comptent pas.
    expect(ratio(withAlly(fresh(), 'mayor', { stars: 9 }), fresh())).toBe(1)
  })

  it('chaque pouvoir grandit, et reste raisonnable avec énormément d’étoiles', () => {
    for (const { power } of Object.values(MYTHIC_ALLIES)) expect(powersAt(3)[power], power).not.toEqual(POWER[power])
    const huge = powersAt(1_000)
    expect(huge.lasso.chance).toBe(1)
    expect(huge.twice.chance).toBe(1)
    expect(huge.bribe.every).toBe(2)
    expect(huge.informer.everyMs).toBe(30_000)
    expect(huge.forgiven.slowMs).toBe(60)
  })
})

describe('pouvoirs', () => {
  it('sans allié mythique, rien ne tourne', () => {
    const state = fresh()
    expect(advancePowers(state, 1e6).state).toBe(state)
  })

  it('Lucky Lou joue son air, le Muet dénonce un bandit, Ebenezer touche ses intérêts', () => {
    const tune = advancePowers(mythic('luckyLou'), POWER.tune.everyMs)
    expect(tune.report.tune).toBe(true)
    expect(tune.state.run.buffs.tune).toBeGreaterThanOrEqual(POWER.tune.forMs)
    expect(advancePowers(mythic('bountyHunter'), POWER.informer.everyMs).state.run.bandit.golden).toBe(true)
    const rich = mythic('ebenezerGrosSous')
    const paid = advancePowers({ ...rich, run: { ...rich.run, dollars: new Decimal(1e9), buildings: { ...rich.run.buildings, prospector: 100 } } }, POWER.interest.everyMs)
    expect(paid.report.interest!.gt(0)).toBe(true)
    expect(paid.report.interest!.lte(1e7)).toBe(true)
  })

  it("la balle de l'Armurier part une fois, puis se recharge", () => {
    const loaded = advancePowers(mythic('gunsmith'), POWER.bullet.everyMs).state
    const never = () => 0.999
    const first = clickBandit(loaded, never), second = clickBandit(first.state, never)
    expect(first.power).toBe('bullet')
    expect(second.power).toBeNull()
    expect(first.bounty.gt(second.bounty.mul(10))).toBe(true)
  })

  it('Mortimer fait payer un bandit deux fois', () => {
    let twice = 0
    const rng = createRng(4)
    let state = mythic('mortimerLapelle')
    for (let i = 0; i < 2_000; i++) {
      const shot = clickBandit(state, rng)
      state = shot.state
      if (shot.power === 'twice') twice++
    }
    expect(twice).toBeGreaterThan(50)
    expect(twice).toBeLessThan(160)
  })

  it('le Maire offre un bâtiment sur dix, sans le faire payer', () => {
    const rich = (state: GameState): GameState => ({ ...state, run: { ...state.run, dollars: new Decimal(1e30) } })
    const def = BUILDINGS[0]!.id, plain = buyBuilding(rich(fresh()), def, 100), bribed = buyBuilding(rich(mythic('mayor')), def, 100)
    expect(bribed.run.buildings[def]! - plain.run.buildings[def]!).toBe(10)
    expect(bribed.run.dollars.eq(plain.run.dollars)).toBe(true)
  })

  it('les pépites de Papy, les trains du Baron, la diligence de Hank', () => {
    const rng = createRng(2), clock = { gameMs: POWER.nugget.everyMs, realMs: 100, frequency: 1, duration: 1, visible: true }
    expect(advanceEvents(createEvents(rng), clock, rng).nugget).toBeNull()
    expect(advanceEvents(createEvents(rng), { ...clock, nuggets: true }, rng).nugget).not.toBeNull()
    expect(catchNugget(fresh()).gain.gt(0)).toBe(true)
    const trains = (weight: number) => { const r = createRng(9); return Array.from({ length: 5_000 }, () => pickEvent(r, undefined, weight)).filter((e) => e.id === 'trainHeist').length }
    expect(trains(3)).toBeGreaterThan(trains(1) * 2)
    expect(encoreEvent(createEvents(rng), rng).active).toMatchObject({ id: 'goldenCoach', encore: true })
  })

  it('Dolly : 1 % de production par ville fondée ; Greta : 10 % de lingots en plus', () => {
    const towns = (state: GameState): GameState => ({ ...state, layer1: { ...state.layer1, townsFounded: 12 } })
    const ratio = (id: string) => Number(productionMultiplier(towns(mythic(id)))) / Number(productionMultiplier(towns(withAlly(fresh(), id, { level: 5 }))))
    expect(ratio('dollyPointBarre')).toBeCloseTo(1 + 12 * POWER.oldTowns.perTown)
    expect(ingotGainBonus(mythic('gretaGravier')) - ingotGainBonus(fresh())).toBeCloseTo(POWER.toll.ingots)
  })

  it('Eusèbe : un bandit en or en emporte dix autres', () => {
    const golden = (state: GameState): GameState => ({ ...state, run: { ...state.run, bandit: { ...state.run.bandit, golden: true } } })
    const plain = clickBandit(golden(fresh()), createRng(4)), chained = clickBandit(golden(mythic('eusebeBoum')), createRng(4))
    expect([plain.power, chained.power]).toEqual([null, 'chain'])
    expect(chained.bounty.gt(plain.bounty)).toBe(true)
    expect(clickBandit(mythic('eusebeBoum'), createRng(4)).power).toBeNull()
  })

  it('les trois de la Ligne attendent leur gare', () => {
    for (const ally of ALLIES.filter((a) => a.station)) expect(rescueReady({ ...fresh(), run: { ...fresh().run, buildings: { ranch: 200 } } }, ally.id)).toBe(false)
    expect(ALLIES.filter((a) => a.station).map((a) => a.id)).toEqual(['dollyPointBarre', 'eusebeBoum', 'gretaGravier'])
  })

  it('debug : tous, puis aucun', () => {
    expect(mythicAllies(debugMythicAllies(fresh(), true))).toHaveLength(ALLIES.length)
    expect(mythicAllies(debugMythicAllies(debugMythicAllies(fresh(), true), false))).toHaveLength(0)
  })
})
