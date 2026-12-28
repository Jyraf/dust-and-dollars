import { describe, expect, it } from 'vitest'
import { createInitialState } from '../core/state/initialState'
import { createRng } from '../core/rng'
import type { GameState } from '../core/state/types'
import { changed } from './calm'

describe('affichage calme', () => {
  const game = createInitialState(0, createRng(1))
  const permanent = (patch: Partial<GameState['permanent']>): GameState => ({ ...game, permanent: { ...game.permanent, ...patch } })
  it('le temps qui passe n’est pas urgent', () => {
    expect(changed(game, { ...game, run: { ...game.run, dollars: game.run.dollars.add(1) } })).toBe(false)
  })
  it('ce que fait le joueur se voit tout de suite', () => {
    expect(changed(game, { ...game, run: { ...game.run, buildings: { ...game.run.buildings } } })).toBe(true)
    for (const key of ['settings', 'trinkets', 'line', 'allies'] as const) expect(changed(game, permanent({ [key]: { ...game.permanent[key] } })), key).toBe(true)
  })
})
