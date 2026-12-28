import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '../core/rng'
import { createInitialState } from '../core/state/initialState'
import { useDuel } from './duelStore'
import { useEscape } from './escapeStore'
import { useGame } from './gameStore'

/** Du grand duel à la libération (GDD §6.8), minuteries simulées. */
const duel = () => useDuel.getState().duel
const escape = () => useEscape.getState().escape
const ally = (id: string) => useGame.getState().game.permanent.allies[id]!
const toSignal = () => { while (duel()?.phase === 'waiting') vi.advanceTimersByTime(50) }

function fight(id: string) {
  useGame.getState().debugGrandDuel(id)
  useDuel.getState().startGrandDuel()
  useDuel.getState().skipIntro()
}
function win(id: string) {
  fight(id)
  for (let i = 0; i < 6 && duel()?.phase !== 'over'; i++) {
    toSignal()
    vi.advanceTimersByTime(100)
    useDuel.getState().draw()
    vi.advanceTimersByTime(1_150)
  }
  expect(duel()?.outcome?.type).toBe('win')
  useDuel.getState().close()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  vi.stubGlobal('window', globalThis)
  useDuel.setState({ duel: null })
  useEscape.setState({ escape: null })
  useGame.getState().setEventsPaused(false)
  useGame.setState({ game: createInitialState(0, createRng(1)) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('du grand duel à la libération', () => {
  it('duel gagné : le mini-jeu s’ouvre, puis l’allié est mythique', () => {
    win('rosieLasso')
    expect(escape()).toMatchObject({ allyId: 'rosieLasso', kind: 'knots', phase: 'play', rehearsal: false })
    useEscape.getState().free()
    expect(escape()?.phase).toBe('opening')
    vi.advanceTimersByTime(1_000)
    expect(escape()?.phase).toBe('free')
    expect(ally('rosieLasso').mythic).toBe(2)
    useEscape.getState().leave()
    expect(escape()).toBeNull()
    expect(useGame.getState().eventsPaused).toBe(false)
  })

  it('partir puis revenir : pas de second duel, et un essai plus facile', () => {
    win('rosieLasso')
    useEscape.getState().leave()
    expect(ally('rosieLasso')).toMatchObject({ mythic: 1, slips: 1 })
    useEscape.getState().start('rosieLasso')
    expect(escape()).toMatchObject({ phase: 'play', slips: 1 })
  })

  it('la mèche saute : allié décoiffé, puis on recommence', () => {
    win('dynamiteDan')
    useEscape.getState().boom()
    expect(escape()).toMatchObject({ kind: 'fuse', phase: 'boom', messy: true, slips: 1 })
    useEscape.getState().free()
    expect(ally('dynamiteDan').mythic).toBe(1)
    vi.advanceTimersByTime(1_800)
    expect(escape()?.phase).toBe('play')
  })

  it('duel perdu : pas de mini-jeu, un ravisseur plus lent après une minute', () => {
    fight('rosieLasso')
    for (let i = 0; i < 6 && duel()?.phase !== 'over'; i++) vi.advanceTimersByTime(10_000)
    expect(duel()?.outcome?.type).toBe('lose')
    useDuel.getState().close()
    expect(escape()).toBeNull()
    useDuel.getState().startGrandDuel()
    expect(duel()).toBeNull()
  })

  it('Gédéon mythique pardonne un faux départ, pas deux', () => {
    const { game } = useGame.getState()
    useGame.setState({ game: { ...game, permanent: { ...game.permanent, allies: { ...game.permanent.allies, gedeonBourde: { level: 5, notice: 0, defeats: 0, retryAt: 0, base: 0, mythic: 2, slips: 0, stars: 0 } } } } })
    fight('rosieLasso')
    useDuel.getState().draw()
    expect(duel()?.phase).not.toBe('over')
    vi.advanceTimersByTime(1_150)
    expect(duel()?.phase).toBe('waiting')
    useDuel.getState().draw()
    vi.advanceTimersByTime(1_150)
    expect(duel()?.outcome?.type).not.toBe('win')
  })

  it('essai du debug : rien n’est enregistré', () => {
    useEscape.getState().start('ebenezerGrosSous', true)
    useEscape.getState().free()
    expect(ally('ebenezerGrosSous')?.mythic ?? 0).toBe(0)
  })
})
