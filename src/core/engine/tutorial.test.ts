import { describe, expect, it } from 'vitest'
import { lookupForTest } from '../../i18n/lookup.testutil'
import { Decimal } from '../numbers/decimal'
import { createRng } from '../rng'
import { deserializeSave, serializeState } from '../save/serialize'
import { createInitialState } from '../state/initialState'
import type { GameState } from '../state/types'
import { hasNextButton, readTutorialStep, replayTutorial, skipTutorial, TUTORIAL, TUTORIAL_INTRO, tutorialStep } from './tutorial'

const fresh = (edit?: (s: GameState) => void) => {
  const state = createInitialState(0, createRng(1))
  edit?.(state)
  return state
}
const id = (state: GameState) => tutorialStep(state)?.id
const reload = (state: GameState) => deserializeSave(JSON.parse(JSON.stringify(serializeState(state, 1))), 2, createRng(1)).state

/** Joueur de deuxième ville, avant l'arrivée du tuto. */
const veteran = () =>
  fresh((s) => {
    s.permanent.stats.kills = 500
    s.permanent.stats.buildingsBought = 900
    s.permanent.stats.rescues = 3
    s.layer1.townsFounded = 1
  })

describe('mini-tuto', () => {
  it('a un titre et un texte pour chaque étape', () => {
    for (const step of TUTORIAL) for (const key of ['title', 'text']) expect(lookupForTest(`tutorial.steps.${step.id}.${key}`), step.id).toBeTypeOf('string')
  })

  it('avance quand le joueur agit, puis se tait', () => {
    let state = fresh()
    expect(id(state)).toBe('shoot')
    state.permanent.stats.kills = 1
    expect(id(state)).toBe('buy')
    state.permanent.stats.buildingsBought = 1
    expect(id(state)).toBe('equip')
    state.run.equipment.hat = 1
    expect(id(state)).toBe('goal')
    state = readTutorialStep(state, 'goal')
    expect(id(state)).toBeUndefined()
  })

  it('le premier enlèvement et la première ville rentable ont chacun leur conseil', () => {
    const state = [...TUTORIAL_INTRO].reduce((s, step) => readTutorialStep(s, step.id), fresh())
    state.permanent.allies.rosieLasso.notice = 1
    expect(id(state)).toBeUndefined()
    state.run.equipment.revolver = 1
    expect(id(state)).toBe('ally')
    const later = readTutorialStep(state, 'ally')
    later.permanent.stats.totalEarned = new Decimal(2.5e13)
    expect(id(later)).toBe('prestige')
    expect(id(readTutorialStep(later, 'prestige'))).toBeUndefined()
  })

  it('ne dérange pas une partie déjà avancée, même sans le champ dans la sauvegarde', () => {
    expect(id(veteran())).toBeUndefined()
    const raw = JSON.parse(JSON.stringify(serializeState(veteran(), 1)))
    delete raw.state.permanent.tutorial
    expect(id(deserializeSave(raw, 2, createRng(1)).state)).toBeUndefined()
  })

  it('se passe d’un clic, et le reste après rechargement', () => {
    expect(id(reload(skipTutorial(fresh())))).toBeUndefined()
  })

  it('se relit en entier depuis les Options, même en deuxième ville', () => {
    let state = replayTutorial(skipTutorial(veteran()))
    const shown: string[] = []
    for (let step = tutorialStep(state); step; step = tutorialStep(state)) {
      expect(hasNextButton(state, step)).toBe(true)
      shown.push(step.id)
      state = readTutorialStep(state, step.id)
    }
    expect(shown).toEqual(TUTORIAL_INTRO.map((step) => step.id))
    expect(state.permanent.tutorial.replay).toBe(0)
  })
})
