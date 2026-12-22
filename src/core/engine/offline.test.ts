import { describe, expect, it } from 'vitest'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { catchEvent } from './events'
import { applyOffline, catchUp, mergeReports } from './offline'

const HOUR = 3_600_000

/** 10 Ranchs : 10 $/s, soit 36 000 $/h. */
function game(horse = 0): GameState {
  const state = createInitialState(0, createRng(1))
  state.run.buildings.ranch = 10
  state.run.equipment.horse = horse
  return state
}

describe('gains hors-ligne', () => {
  it('à pied : 50 % de la production', () => {
    const { state, report } = applyOffline(game(), 2 * HOUR)
    expect(report!.gain.toNumber()).toBeCloseTo(36_000)
    expect(state.run.dollars.toNumber()).toBeCloseTo(36_000)
    expect(state.run.stats.earned.toNumber()).toBeCloseTo(36_000)
    expect(state.run.stats.earnedOffline.toNumber()).toBeCloseTo(36_000)
    expect(state.permanent.stats.totalEarned.toNumber()).toBeCloseTo(36_000)
    expect(state.permanent.stats.offlineMs).toBe(2 * HOUR)
    // Le temps hors-ligne n'est pas du temps de jeu.
    expect(state.permanent.stats.playTimeMs).toBe(0)
    expect(state.run.stats.msSinceLastClick).toBe(0)
  })

  it('plafonne à 8 h à pied, et à 24 h à 100 % avec le meilleur cheval', () => {
    const onFoot = applyOffline(game(), 100 * HOUR).report!
    expect(onFoot.creditedMs).toBe(8 * HOUR)
    expect(onFoot.absenceMs).toBe(100 * HOUR)
    expect(onFoot.gain.toNumber()).toBeCloseTo(8 * 18_000)
    expect(applyOffline(game(5), 100 * HOUR).report!.gain.toNumber()).toBeCloseTo(24 * 36_000)
  })

  it('rien pour une absence de 60 s ou moins, une horloge reculée ou une ville vide', () => {
    for (const ms of [0, 60_000, -5 * HOUR, Number.NaN]) {
      const state = game()
      expect(applyOffline(state, ms)).toEqual({ state, report: null })
    }
    expect(applyOffline(game(), 61_000).report).not.toBeNull()
    expect(applyOffline(createInitialState(0, createRng(1)), HOUR).report).toBeNull()
  })

  it('ignore les bonus temporaires, qui reprennent au retour', () => {
    const buffed = catchEvent(game(), 'giantNugget').state
    const { state, report } = applyOffline(buffed, 2 * HOUR)
    expect(report!.gain.toNumber()).toBeCloseTo(36_000)
    expect(state.run.buffs.goldRush).toBe(77_000)
  })
})

describe('trou pendant que le jeu est ouvert', () => {
  it('à 100 % jusqu’à 1 h, sans fenêtre de retour', () => {
    const { state, report } = catchUp(game(), HOUR)
    expect(report).toBeNull()
    expect(state.run.dollars.toNumber()).toBeCloseTo(36_000)
    expect(state.permanent.stats.playTimeMs).toBe(HOUR)
  })

  it('veille de 5 h : 1 h à 100 %, puis 4 h hors-ligne', () => {
    const { state, report } = catchUp(game(), 5 * HOUR)
    expect(report!.absenceMs).toBe(4 * HOUR)
    expect(state.run.dollars.toNumber()).toBeCloseTo(36_000 + 4 * 18_000)
  })

  it('additionne deux absences non lues', () => {
    const { report } = applyOffline(game(), 2 * HOUR)
    expect(mergeReports(null, report)).toBe(report)
    expect(mergeReports(report, null)).toBe(report)
    expect(mergeReports(report, report)!.gain.toNumber()).toBeCloseTo(72_000)
  })
})

it('une sauvegarde de l’étape 5 se charge avec des compteurs hors-ligne à zéro', () => {
  const old = JSON.parse(JSON.stringify(serializeState(game(), 1)))
  delete old.state.run.stats.earnedOffline
  delete old.state.permanent.stats.offlineMs
  const { state } = deserializeSave(old, 2, createRng(1))
  expect(applyOffline(state, 2 * HOUR).state.permanent.stats.offlineMs).toBe(2 * HOUR)
})
