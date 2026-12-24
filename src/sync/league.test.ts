import { expect, it } from 'vitest'
import { cleanScore } from '../../server/src/league'
import { Decimal } from '../core/numbers/decimal'
import { createRng } from '../core/rng'
import { createInitialState } from '../core/state/initialState'
import { lookOf, rank, toScore, type Rival } from './league'

const rival = (name: string, more: Partial<Rival> = {}): Rival => ({ name, town: 'T', earned: '0e0', towns: 0, reaction: 0, posters: 0, kills: 0, achievements: 0, debug: false, updatedAt: 0, me: false, ...more })

it('le serveur accepte ce que le jeu envoie, du premier dollar aux nombres géants', () => {
  const state = createInitialState(0, createRng(1))
  state.permanent.settings.outlawName = 'Kevin'
  for (const earned of ['0', '0.4', '7', '15', '999999999.99', '9.99999999e33', '1.5e30', '3e4000']) {
    state.permanent.stats.totalEarned = new Decimal(earned)
    const score = toScore(state)
    expect(cleanScore({ ...score }), `${earned} -> ${score.earned}`).not.toBeNull()
    if (new Decimal(earned).gte(1)) expect(new Decimal(score.earned).div(earned).toNumber()).toBeCloseTo(1, 5)
  }
})

it('classe, partage les égalités et donne les titres', () => {
  const list = [rival('A', { earned: '2e10', kills: 5 }), rival('B', { earned: '9e9', reaction: 180, kills: 5 }), rival('C', { earned: '1e30', reaction: 250 })]
  expect(rank(list, 'fortune').map((p) => p.rival.name)).toEqual(['C', 'A', 'B'])
  expect(rank(list, 'duel').map((p) => p.rival.name)).toEqual(['B', 'C', 'A'])
  expect(rank(list, 'kills').map((p) => p.rank)).toEqual([1, 1, 3])
  const titles = Object.fromEntries(rank(list, 'fortune').map((p) => [p.rival.name, p.titles]))
  expect(titles).toEqual({ A: ['kills'], B: ['duel', 'kills'], C: ['fortune'] })
  expect(rank([list[0]], 'fortune')[0].titles).toEqual([])
})

it('envoie la tenue portée, et sait la redessiner', () => {
  const state = createInitialState(0, createRng(1))
  state.permanent.settings.outlawName = 'Anne'
  state.run.equipment.hat = 3
  state.run.equipment.revolver = 5
  state.permanent.settings.skin = 'ronin'
  // Pas encore débloqué : tenue normale
  expect(toScore(state).skin).toBe('')
  state.permanent.stats.bestReactionMs = 250
  const score = toScore(state)
  expect(score.skin).toBe('ronin')
  expect(JSON.parse(cleanScore({ ...score })!)).toMatchObject({ skin: 'ronin', gear: score.gear })
  expect(lookOf(score)).toMatchObject({ skin: 'ronin', levels: { hat: 3, revolver: 5, vest: 0 } })
  // Joueur pas à jour, ou skin d'une version plus récente
  expect(lookOf({})).toMatchObject({ skin: '', levels: { hat: 0 } })
  expect(lookOf({ skin: 'toString', gear: '9' })).toMatchObject({ skin: '', levels: { pants: 5 } })
})
