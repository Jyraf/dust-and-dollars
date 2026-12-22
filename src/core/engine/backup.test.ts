import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { newlyReady, readyAllies } from './allies'
import { BACKUP, backupDue, postponeBackup } from './backup'

const fresh = () => createInitialState(0, createRng(1))

describe('rappel de sauvegarde', () => {
  it('apparaît après une heure de jeu, puis attend après chaque réponse', () => {
    const state = fresh()
    expect(backupDue(state)).toBe(false)
    state.permanent.stats.playTimeMs = BACKUP.firstMs
    expect(backupDue(state)).toBe(true)
    const later = postponeBackup(state, BACKUP.laterMs)
    expect(backupDue(later)).toBe(false)
    later.permanent.stats.playTimeMs += BACKUP.laterMs
    expect(backupDue(later)).toBe(true)
  })
})

describe('allié de nouveau sauvable', () => {
  it('est signalé au rachat du Revolver, une seule fois, et pas en double avec un enlèvement', () => {
    const id = ALLIES[0].id
    const state = fresh()
    state.permanent.allies[id].notice = 1
    expect(readyAllies(state)).toEqual([])
    const armed = { ...state, run: { ...state.run, equipment: { ...state.run.equipment, revolver: 1 } } }
    expect(newlyReady(readyAllies(state), armed, [])).toEqual([id])
    expect(newlyReady(readyAllies(armed), armed, [])).toEqual([])
    expect(newlyReady(readyAllies(state), armed, [id])).toEqual([])
  })
})
