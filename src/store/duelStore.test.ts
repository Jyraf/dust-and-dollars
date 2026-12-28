import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DUEL } from '../content/events'
import { kidnap } from '../core/engine/allies'
import { useDuel } from './duelStore'
import { useGame } from './gameStore'

/** Déroulement des duels en manches (GDD §9.5), minuteries simulées. */
const duel = () => useDuel.getState().duel
const toSignal = () => { while (duel()?.phase === 'waiting') vi.advanceTimersByTime(50) }
const shootIn = (ms: number) => {
  toSignal()
  vi.advanceTimersByTime(ms)
  useDuel.getState().draw()
}
const nextRound = () => vi.advanceTimersByTime(1_150)

function start(level: number, equipment: Record<string, number>) {
  const { game } = useGame.getState()
  const ready = structuredClone({ level, equipment })
  const state = {
    ...game,
    run: { ...game.run, rescued: {}, equipment: { ...game.run.equipment, ...ready.equipment } },
    permanent: { ...game.permanent, allies: { ...game.permanent.allies, mayor: { level: ready.level, notice: 0, defeats: 0, retryAt: 0, base: 0, mythic: 0, slips: 0, stars: 0 } } },
  }
  useGame.setState({ game: kidnap(state, 'mayor') })
  useDuel.getState().startRescue('mayor')
  useDuel.getState().skipIntro()
}
/** Quitte le duel sans le finir : le jeu ne le permet pas, les tests si. */
const abandon = () => {
  useDuel.setState({ duel: null })
  useGame.getState().setEventsPaused(false)
}
const mayor = () => useGame.getState().game.permanent.allies.mayor

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  vi.stubGlobal('window', globalThis)
  abandon()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('un duel ordinaire s’ouvre sur les regards, qu’un clic peut passer', () => {
  useDuel.getState().startBossDuel()
  expect(duel()).toMatchObject({ phase: 'intro', intro: 'looks' })
  vi.advanceTimersByTime(DUEL.intro.fullMs + 10)
  expect(duel()?.phase).toBe('waiting')
  abandon()
  useDuel.getState().startBossDuel()
  vi.advanceTimersByTime(600)
  useDuel.getState().draw()
  expect(duel()).toMatchObject({ phase: 'waiting', hits: 0 })
})

describe('duel de sauvetage en manches', () => {
  it('niveau 3 sans bonus : trois touches, de plus en plus vite', () => {
    start(2, { revolver: 3, vest: 0 })
    expect(duel()).toMatchObject({ rounds: 3, shields: 0, opponentMs: 400 })
    shootIn(300)
    expect(duel()).toMatchObject({ phase: 'round', round: 'hit', hits: 1 })
    useDuel.getState().draw()
    expect(duel()?.phase).toBe('round')
    nextRound()
    expect(duel()).toMatchObject({ phase: 'waiting', opponentMs: 390 })
    shootIn(250)
    nextRound()
    shootIn(320)
    expect(duel()).toMatchObject({ phase: 'over', hits: 3, outcome: { type: 'win' } })
    expect(duel()?.outcome).toMatchObject({ type: 'win' })
    expect(mayor().level).toBe(3)
  })

  it('sans Veste, une balle suffit pour perdre, même après une touche', () => {
    start(2, { revolver: 3, vest: 0 })
    shootIn(300)
    nextRound()
    toSignal()
    vi.advanceTimersByTime(460)
    expect(duel()).toMatchObject({ phase: 'over', outcome: { type: 'lose' } })
    expect(mayor()).toMatchObject({ level: 2, notice: 3, defeats: 1 })
  })

  it('les faux signaux n’arrivent qu’à partir du niveau 3, et tirer dessus est une faute', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.4)
    start(0, { revolver: 1, vest: 0 })
    while (duel()?.phase === 'waiting') {
      expect(duel()?.feint).toBeUndefined()
      vi.advanceTimersByTime(50)
    }
    abandon()
    start(2, { revolver: 3, vest: 0 })
    while (duel()?.feint === undefined) vi.advanceTimersByTime(50)
    expect(duel()?.phase).toBe('waiting')
    useDuel.getState().draw()
    expect(duel()).toMatchObject({ phase: 'over', outcome: { type: 'falseStart' } })
    vi.restoreAllMocks()
  })

  it('la Veste encaisse une seule erreur, départ anticipé compris', () => {
    start(1, { revolver: 2, vest: 4 })
    vi.advanceTimersByTime(600)
    useDuel.getState().draw()
    expect(duel()).toMatchObject({ phase: 'round', round: 'early', shields: 0, hits: 0 })
    nextRound()
    vi.advanceTimersByTime(600)
    useDuel.getState().draw()
    expect(duel()).toMatchObject({ phase: 'over', outcome: { type: 'falseStart' } })
  })
})

describe('geste transmis en retard (téléphone lent)', () => {
  it('compte l’instant où le doigt se pose, pas celui où le jeu l’apprend', () => {
    start(0, { revolver: 1, vest: 0 })
    while (duel()?.phase === 'waiting') vi.advanceTimersByTime(1)
    const { opponentMs } = duel()!, touchedAt = performance.now() + opponentMs - 20
    vi.advanceTimersByTime(opponentMs + 30)
    expect(duel()?.phase).toBe('draw')
    useDuel.getState().draw(touchedAt)
    expect(duel()).toMatchObject({ phase: 'over', outcome: { type: 'win' } })
  })

  it('un geste d’avant le signal reste un faux départ', () => {
    start(0, { revolver: 1, vest: 0 })
    vi.advanceTimersByTime(600)
    const early = performance.now()
    toSignal()
    useDuel.getState().draw(early)
    expect(duel()).toMatchObject({ phase: 'over', outcome: { type: 'falseStart' } })
  })
})
