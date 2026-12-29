import { describe, expect, it } from 'vitest'
import { clickBandit } from '../core/engine/actions'
import { tick } from '../core/engine/tick'
import { createRng } from '../core/rng'
import { createInitialState } from '../core/state/initialState'
import { decide, newCode, playerActions, readCode, showCode, type SyncLink } from './protocol'

describe('synchro', () => {
  it('le code se recopie sans piège', () => {
    const code = newCode()
    expect(readCode(` ${showCode(code).toLowerCase()} `)).toBe(code)
    expect(newCode()).not.toBe(code)
    expect(readCode('ooooo-iiiii-lllll-00000')).toBe('00000111111111100000')
    expect(readCode('trop court')).toBeNull()
  })

  it('ne demande que si les deux appareils ont joué, ou si la partie en ligne recule', () => {
    const rng = createRng(1), start = createInitialState(0, rng)
    const one = clickBandit(start, rng).state, two = clickBandit(one, rng).state
    const link: SyncLink = { code: '', rev: 4, actions: playerActions(one) }
    expect(decide(link, one, two)).toBe('take')
    expect(decide(link, two, one)).toBe('send')
    expect(decide(link, two, clickBandit(two, rng).state)).toBe('ask')
    expect(decide(link, one, start)).toBe('ask')
    expect(decide(link, one, createInitialState(1, rng))).toBe('ask')
  })

  it('le temps qui passe n’est pas une action ; un tir, si', () => {
    const rng = createRng(1)
    const state = createInitialState(0, rng)
    expect(playerActions(tick(state, 60_000))).toBe(playerActions(state))
    expect(playerActions(clickBandit(state, rng).state)).not.toBe(playerActions(state))
  })
})
