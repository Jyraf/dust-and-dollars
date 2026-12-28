import { expect, it } from 'vitest'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { cleanOutlawName, OUTLAW_NAME_MAX, wantedCard } from './wantedCard'

it('la carte WANTED résume la partie', () => {
  const state = createInitialState(0, createRng(1))
  expect(wantedCard(state)).toMatchObject({ name: '', townNumber: 1, bestReactionMs: 0, allies: { saved: 0 } })
  state.permanent.allies = { ...state.permanent.allies, papyPepite: { ...state.permanent.allies.papyPepite, level: 2 } }
  state.permanent.bosses = { cole: 3 }
  state.permanent.settings.outlawName = ' Kevin '
  // Un allié sauvé compte aussi pour l'affiche de son ravisseur.
  expect(wantedCard(state)).toMatchObject({ name: 'Kevin', allies: { saved: 1 }, posters: { found: 2 } })
})

it('le nom est nettoyé et limité', () => {
  expect(cleanOutlawName('  Le   Kid')).toBe('Le Kid')
  expect(cleanOutlawName('x'.repeat(50))).toHaveLength(OUTLAW_NAME_MAX)
})
