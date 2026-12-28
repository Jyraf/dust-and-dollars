import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isSilent, LEGEND, LEGENDS, LINE } from '../content/line'
import { isBuilt, withStation } from '../core/engine/line'
import { STATIONS, STATIONS_BY_ID } from '../content/line'
import { useDuel } from './duelStore'
import { useGame } from './gameStore'

/** Duel contre Le Sourd (GDD §9.11), minuteries simulées. */
const duel = () => useDuel.getState().duel
const { startLegend, draw } = useDuel.getState()
/** Lance le duel et passe l'entrée en scène. */
const fight = (id = 'canyon') => {
  startLegend(id)
  useDuel.getState().skipIntro()
}
/** Chantier de cette gare payé, celles d'avant ouvertes. */
const pay = (id: string) => useGame.setState((s) => {
  let { game } = s
  for (const { id: other, cost } of STATIONS) {
    game = withStation(game, other, { ...cost, builtAt: other === id ? 0 : 1, defeats: 0 })
    if (other === id) break
  }
  return { game }
})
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

it('la Fratrie : trois tireurs à la suite, chacun son temps, et le farceur crie pour rien', () => {
  pay('plains')
  const waits: number[][] = [[], [], []]
  let feints = 0
  for (let n = 0; n < 12; n++) {
    fight('plains')
    for (let hit = 0; hit < 3; hit++) {
      const from = performance.now()
      while (duel()?.phase === 'waiting') {
        if (duel()?.feint !== undefined) { feints++; expect(hit).toBe(1) }
        vi.advanceTimersByTime(10)
      }
      waits[hit].push(performance.now() - from)
      // Trois tireurs : pas d'échauffement, chacun a sa propre vitesse
      expect(duel()?.opponentMs).toBeGreaterThanOrEqual(LEGENDS.plains.shooters[hit].reactionMs)
      if (n < 11 && hit === 2) break
      vi.advanceTimersByTime(300)
      draw()
      vi.advanceTimersByTime(1_150)
    }
    if (n < 11) reset()
  }
  expect(feints).toBeGreaterThan(0)
  expect(Math.max(...waits[2])).toBeLessThan(Math.min(...waits[0]))
  expect(duel()?.outcome?.type).toBe('win')
  expect(isBuilt(useGame.getState().game, 'plains')).toBe(true)
})

it('le Trappeur blanc ne dégaine qu’en réapparaissant, et montre parfois autre chose que son fusil', () => {
  pay('rockies')
  let hides = 0, shown = 0
  for (let n = 0; n < 20; n++) {
    fight('rockies')
    let hidden = false
    while (duel()?.phase === 'waiting') {
      if (duel()?.hidden && !hidden) hides++
      hidden = !!duel()?.hidden
      if (duel()?.gesture) { shown++; expect(hidden).toBe(false) }
      vi.advanceTimersByTime(10)
    }
    expect(hidden).toBe(true)
    expect(duel()).toMatchObject({ phase: 'draw', hidden: false })
    reset()
  }
  expect(hides).toBeGreaterThan(20)
  expect(shown).toBeGreaterThan(0)
})

/** Attend le signal, puis tire `ms` après. */
const hitAfter = (ms: number) => {
  while (duel()?.phase === 'waiting') vi.advanceTimersByTime(10)
  vi.advanceTimersByTime(ms)
  draw()
}

it('le Mirage : une fausse image dégaine, la brume passe, et le vrai a changé de place ; il reste calme avant de tirer', () => {
  pay('saltLake')
  let decoys = 0, moves = 0
  const places = new Set<number>()
  for (let n = 0; n < 25; n++) {
    fight('saltLake')
    let last = duel()!.real!, calm = 0
    while (duel()?.phase === 'waiting') {
      const { real, decoy, hidden } = duel()!
      places.add(real!)
      if (decoy !== undefined) { decoys++; expect(decoy).not.toBe(real) }
      if (real !== last) { moves++; expect(hidden).toBe(false); last = real! }
      calm = decoy !== undefined || hidden ? 0 : calm + 10
      vi.advanceTimersByTime(10)
    }
    expect(calm).toBeGreaterThanOrEqual(LEGENDS.saltLake.images!.settleMs - 20)
    expect(duel()).toMatchObject({ phase: 'draw', hidden: false, real: last })
    expect(duel()?.decoy).toBeUndefined()
    reset()
  }
  expect(decoys).toBeGreaterThan(20)
  expect(moves).toBeGreaterThan(5)
  expect([...places].sort()).toEqual([0, 1, 2])
})

it('la Dynamiteuse : l’étincelle entre dans la zone rouge pile au signal, sans jamais reculer, et ne compte pas comme record', () => {
  pay('sierra')
  const record = useGame.getState().game.permanent.stats.bestReactionMs
  for (let n = 0; n < 20; n++) {
    fight('sierra')
    const { fuse, opponentMs } = duel()!
    for (let i = 1; i < fuse!.length; i++) for (const k of [0, 1]) expect(fuse![i][k]).toBeGreaterThan(fuse![i - 1][k])
    const from = performance.now()
    while (duel()?.phase === 'waiting') vi.advanceTimersByTime(1)
    const [ready, end] = fuse!.slice(-2)
    expect(ready[1]).toBe(LEGEND.fuse.zone)
    expect(Math.abs(performance.now() - from - ready[0])).toBeLessThan(3)
    expect(end).toEqual([ready[0] + opponentMs, 1])
    reset()
  }
  fight('sierra')
  vi.advanceTimersByTime(700)
  draw()
  expect(duel()?.outcome?.type).toBe('falseStart')
  reset()
  fight('sierra')
  for (let hit = 0; hit < 3; hit++) { hitAfter(150); if (hit < 2) vi.advanceTimersByTime(1_150) }
  expect(duel()?.outcome).toEqual({ type: 'win', reactionMs: 0 })
  expect(useGame.getState().game.permanent.stats.bestReactionMs).toBe(record)
})

it('ton double : faux signaux, puis silence et gestes, puis la vitesse de ton record', () => {
  pay('pacific')
  const seen = [new Set<string>(), new Set<string>(), new Set<string>()]
  for (let n = 0; n < 15; n++) {
    fight('pacific')
    for (let hit = 0; hit < 3; hit++) {
      while (duel()?.phase === 'waiting') {
        if (duel()?.feint !== undefined) seen[hit].add('cri')
        if (duel()?.gesture) seen[hit].add(duel()!.gesture!)
        vi.advanceTimersByTime(10)
      }
      if (hit === 2 && n < 14) break
      vi.advanceTimersByTime(200)
      draw()
      vi.advanceTimersByTime(1_150)
    }
    if (n < 14) reset()
  }
  expect(seen.map((s) => [...s].sort())).toEqual([['cri'], ['spin', 'tip'], []])
  expect([0, 1, 2].map((hits) => isSilent('pacific', hits))).toEqual([false, true, false])
  expect(isBuilt(useGame.getState().game, 'pacific')).toBe(true)
})

it('tirer dans la neige, quand on ne le voit plus, est une faute', () => {
  pay('rockies')
  fight('rockies')
  while (!duel()?.hidden) vi.advanceTimersByTime(10)
  draw()
  expect(duel()?.outcome?.type).toBe('falseStart')
  expect(duel()?.hidden).toBe(false)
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
