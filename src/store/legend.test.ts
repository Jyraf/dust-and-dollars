import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LEGEND, LINE } from '../content/line'
import { isBuilt, withStation } from '../core/engine/line'
import { STATIONS_BY_ID } from '../content/line'
import { useDuel } from './duelStore'
import { useGame } from './gameStore'

/** Duel contre Le Sourd (GDD §9.11), minuteries simulées. */
const duel = () => useDuel.getState().duel
const { startLegend, draw } = useDuel.getState()
/** Lance le duel et passe l'entrée en scène. */
const fight = () => {
  startLegend('canyon')
  useDuel.getState().skipIntro()
}
const reset = () => {
  useDuel.setState({ duel: null })
  useGame.getState().setEventsPaused(false)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  vi.stubGlobal('window', globalThis)
  reset()
  const { game } = useGame.getState()
  const open = { ...game, layer1: { ...game.layer1, townsFounded: LINE.unlockTowns } }
  useGame.setState({ game: withStation(open, 'canyon', { ...STATIONS_BY_ID.canyon.cost, builtAt: 0, defeats: 0 }) })
})
afterEach(() => {
  reset()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('entrée en scène complète la première fois, courte pour une revanche, puis le duel commence', () => {
  for (const [defeats, ms] of [[0, LEGEND.intro.fullMs], [2, LEGEND.intro.shortMs]] as const) {
    useGame.setState((s) => ({ game: withStation(s.game, 'canyon', { defeats }) }))
    startLegend('canyon')
    vi.advanceTimersByTime(ms - 10)
    expect(duel()?.phase).toBe('intro')
    vi.advanceTimersByTime(20)
    expect(duel()?.phase).toBe('waiting')
    reset()
  }
})

it('un clic passe l’entrée en scène sans compter comme un tir', () => {
  startLegend('canyon')
  draw()
  expect(duel()?.phase).toBe('intro')
  vi.advanceTimersByTime(600)
  draw()
  draw()
  expect(duel()?.phase).toBe('waiting')
})

it('trois touches ouvrent la gare', () => {
  fight()
  for (let hit = 1; hit <= LEGEND.rounds; hit++) {
    while (duel()?.phase === 'waiting') vi.advanceTimersByTime(10)
    expect(duel()?.gesture).toBeUndefined()
    vi.advanceTimersByTime(400)
    draw()
    expect(duel()?.hits).toBe(hit)
    vi.advanceTimersByTime(1_150)
  }
  expect(duel()?.outcome?.type).toBe('win')
  expect(isBuilt(useGame.getState().game, 'canyon')).toBe(true)
})

it('il fait de faux gestes, mais reste calme juste avant de dégainer', () => {
  let fakes = 0
  for (let n = 0; n < 30; n++) {
    fight()
    let quiet = 0
    while (duel()?.phase === 'waiting') {
      if (duel()?.gesture) { if (quiet > 0) fakes++; quiet = 0 } else quiet += 10
      vi.advanceTimersByTime(10)
    }
    expect(quiet).toBeGreaterThanOrEqual(LEGEND.settleMs - 20)
    reset()
  }
  expect(fakes).toBeGreaterThan(15)
})

it('tirer sur un faux geste est une faute, et le chantier reste payé', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  fight()
  while (!duel()?.gesture) vi.advanceTimersByTime(10)
  draw()
  expect(duel()?.outcome?.type).toBe('falseStart')
  expect(useGame.getState().game.permanent.line.canyon).toMatchObject({ defeats: 1, builtAt: 0 })
  vi.restoreAllMocks()
})
