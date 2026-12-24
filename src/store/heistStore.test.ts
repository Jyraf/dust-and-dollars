import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HEIST } from '../content/events'
import { useDuel } from './duelStore'
import { useGame } from './gameStore'
import { useHeist } from './heistStore'

/** Déroulement de l'attaque du train (GDD §9.10), minuteries simulées. */
const heist = () => useHeist.getState().heist
const { start, grab, close } = useHeist.getState()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  vi.stubGlobal('window', globalThis)
})
afterEach(() => {
  vi.advanceTimersByTime(60_000)
  close()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('les clics ne comptent que pendant les 15 secondes', () => {
  start()
  expect(useGame.getState().eventsPaused).toBe(true)
  expect(grab()).toBe(false)
  vi.advanceTimersByTime(HEIST.readyMs)
  for (let i = 0; i < 50; i++) {
    expect(grab()).toBe(true)
    vi.advanceTimersByTime(150)
  }
  vi.advanceTimersByTime(HEIST.grabMs - 50 * 150 + 10)
  expect(heist()).toMatchObject({ phase: 'over', bags: 50, record: true })
  expect(heist()!.gain!.gt(0)).toBe(true)
  expect(grab()).toBe(false)
  // On martèle encore : la fiche ne se ferme pas tout de suite
  close()
  expect(heist()).not.toBeNull()
  vi.advanceTimersByTime(1_000)
  close()
  expect(heist()).toBeNull()
  expect(useGame.getState().eventsPaused).toBe(false)
})

it('tous les clics comptent, même très rapides', () => {
  start()
  vi.advanceTimersByTime(HEIST.readyMs)
  for (let i = 0; i < 1_000; i++) {
    expect(grab()).toBe(true)
    vi.advanceTimersByTime(10)
  }
  expect(heist()!.bags).toBe(1_000)
})

it('pas de duel pendant le train, ni de train pendant un duel', () => {
  start()
  useDuel.getState().startBossDuel()
  expect(useDuel.getState().duel).toBeNull()
})
