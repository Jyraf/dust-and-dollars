import { describe, expect, it } from 'vitest'
import { BOND, companionAt, COMPANIONS } from '../../content/companions'
import { heldOn, RODEO, rideOn, saddleUp, thrown } from '../escape/rodeo'
import { bountyFor } from '../formulas/combat'
import { costModifier, workingCompanions } from '../formulas/modifiers'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { advanceCompanion, canRide, companionBond, debugBonds, fallOff, growBond, tameCompanion } from './companions'

const game = (active: string, edit?: (s: GameState) => void): GameState => {
  const state = createInitialState(0, createRng(1))
  state.layer1.townsFounded = 1
  state.permanent.companion = { ...state.permanent.companion, active, unlocked: Object.fromEntries(COMPANIONS.map((c) => [c.id, 1])) }
  edit?.(state)
  return state
}
const never = () => 0.999
const value = (id: string, stage: number) => (companionAt(id, stage)!.talent as { value: number }).value

describe('complicité', () => {
  it('monte avec l’animal au travail, bandit par bandit', () => {
    const { state } = advanceCompanion(game('raccoon'), 10_000, false, never)
    expect(state.permanent.companion.bonds).toEqual({ raccoon: 5 })
    expect(state.permanent.companion.xp).toBe(5)
  })

  it('le rodéo s’ouvre à 20 000, et reste au même prix pour les suivants', () => {
    const near = growBond(game('raccoon'), 'raccoon', BOND.goal - 1).state
    expect(canRide(near, 'raccoon')).toBe(false)
    expect(tameCompanion(near, 'raccoon')).toBe(near)
    const ready = growBond(near, 'raccoon', 501).state
    expect(canRide(ready, 'raccoon')).toBe(true)
    const tamed = tameCompanion(ready, 'raccoon')
    expect(tamed.permanent.companion.mythic).toEqual({ raccoon: 1 })
    // Le surplus compte pour la première étoile.
    expect(companionBond(tamed, 'raccoon')).toEqual({ value: 500, goal: BOND.star })
    expect(companionBond(tamed, 'hen').goal).toBe(BOND.goal)
  })

  it('les étoiles viennent toutes seules, de plus en plus lentement', () => {
    const first = growBond(tameCompanion(growBond(game('mule'), 'mule', BOND.goal).state, 'mule'), 'mule', BOND.star)
    expect(first.star).toBe(true)
    expect(first.state.permanent.companion.mythic.mule).toBe(2)
    expect(companionBond(first.state, 'mule')).toEqual({ value: 0, goal: BOND.star * 2 })
  })

  it('une chute est retenue, et tout survit à la sauvegarde', () => {
    const state = fallOff(tameCompanion(growBond(game('mule'), 'mule', BOND.goal + 7).state, 'mule'), 'hen')
    const read = deserializeSave(JSON.parse(JSON.stringify(serializeState(state, 0))), 0, createRng(1)).state.permanent.companion
    expect(read).toMatchObject({ bonds: { mule: 7 }, mythic: { mule: 1 }, falls: { hen: 1 } })
  })

  it('une partie d’avant démarre sans complicité', () => {
    const raw = JSON.parse(JSON.stringify(serializeState(game('mule'), 0)))
    for (const key of ['bonds', 'mythic', 'falls']) delete raw.state.permanent.companion[key]
    expect(deserializeSave(raw, 0, createRng(1)).state.permanent.companion).toMatchObject({ bonds: {}, mythic: {}, falls: {} })
  })
})

describe('talents mythiques', () => {
  it('doublent, puis grandissent à chaque étoile, sans dépasser leur plafond', () => {
    for (const { id, talent } of COMPANIONS) {
      expect(companionAt(id, 1)!.talent, id).not.toEqual(talent)
      expect(companionAt(id, 2)!.talent, id).not.toEqual(companionAt(id, 1)!.talent)
      expect(companionAt(id, 3)).toBe(companionAt(id, 3))
    }
    expect([value('grizzly', 1), value('buffalo', 1), value('skunk', 1), value('rattlesnake', 1)]).toEqual([60, 8, 200, 3])
    expect(value('beaver', 1)).toBeCloseTo(0.84)
    expect(value('vulture', 1)).toBeCloseTo(1.5)
    expect(value('beaver', 500)).toBeGreaterThanOrEqual(0.65)
    expect(value('skunk', 500)).toBeLessThanOrEqual(300)
    expect(value('coyote', 500)).toBeLessThanOrEqual(12)
    expect(value('armadillo', 500)).toBe(1)
  })

  it('le jeu utilise bien le talent de l’étape', () => {
    const tamed = (id: string) => debugBonds(game(id), 'all')
    expect(costModifier(tamed('beaver')) / costModifier(game('raccoon'))).toBeCloseTo(0.84)
    expect(bountyFor(tamed('vulture')).div(bountyFor(game('raccoon'))).toNumber()).toBeGreaterThan(1.49)
    expect(workingCompanions(debugBonds(tamed('beaver'), 'reset'))[0]).toBe(COMPANIONS.find((c) => c.id === 'beaver'))
    // Deux critiques tous les cinq tirs, au lieu d'un.
    const crits = (state: GameState) => Array.from({ length: 10 }).reduce<{ state: GameState; n: number }>((all) => { const step = advanceCompanion(all.state, 2_000, false, never); return { state: step.state, n: all.n + (step.report.shot!.crit ? 1 : 0) } }, { state, n: 0 }).n
    expect([crits(game('armadillo')), crits(tamed('armadillo'))]).toEqual([2, 4])
  })
})

describe('rodéo', () => {
  /** Un joueur qui voit la bête avec `delay` ms de retard. */
  const attempt = (seed: number, falls: number, delay: number) => {
    let ride = saddleUp(createRng(seed), falls), next = 0, pull: -1 | 0 | 1 = 0
    const seen = [ride]
    while (!thrown(ride) && !heldOn(ride)) {
      if (ride.ms >= next) {
        next = ride.ms + 90
        const old = seen[Math.max(0, seen.length - 1 - Math.round(delay / 16))]!, aim = old.lean + old.speed * 0.3
        pull = delay < 0 ? 0 : aim > 0.08 ? -1 : aim < -0.08 ? 1 : 0
      }
      ride = rideOn(ride, 16, pull)
      seen.push(ride)
    }
    return heldOn(ride)
  }
  const rate = (falls: number, delay: number) => Array.from({ length: 100 }, (_, i) => attempt(i * 7 + 1, falls, delay)).filter(Boolean).length

  it('se gagne en réagissant, pas en regardant', () => {
    expect(rate(0, -1)).toBeLessThan(10)
    expect(rate(0, 300)).toBeGreaterThan(50)
    expect(rate(3, 300)).toBeGreaterThan(85)
  })

  it('dure huit secondes, pareil à toutes les vitesses d’écran', () => {
    const roll = (step: number) => { let ride = saddleUp(createRng(5)); for (let ms = 0; ms < 480; ms += step) ride = rideOn(ride, step, 1); return ride.lean }
    expect(roll(16)).toBeCloseTo(roll(8), 5)
    expect(saddleUp(createRng(5)).bucks.every((b) => b.atMs < RODEO.ms)).toBe(true)
  })
})
