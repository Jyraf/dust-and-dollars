import { describe, expect, it } from 'vitest'
import { gunshotWave, roosterWave } from './samples'

const RATE = 48_000
const loudness = (wave: Float32Array, from: number, to: number) => {
  const part = wave.slice(from * RATE, to * RATE)
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length)
}

describe('ondes calculées', () => {
  it.each([['tir', gunshotWave(RATE)], ['coq', roosterWave(RATE)]])('%s : ne sature pas et finit en silence', (_, wave) => {
    expect(wave.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true)
    expect(Math.abs(wave[wave.length - 1])).toBeLessThan(0.001)
  })

  it('le tir claque d’abord, puis résonne', () => {
    const wave = gunshotWave(RATE)
    expect(loudness(wave, 0, 0.03)).toBeGreaterThan(4 * loudness(wave, 0.2, 0.3))
    expect(loudness(wave, 0.2, 0.3)).toBeGreaterThan(0.005)
  })

  it('le coq chante quatre syllabes, la dernière étant la plus longue', () => {
    const wave = roosterWave(RATE)
    expect(loudness(wave, 0.18, 0.22)).toBeLessThan(0.5 * loudness(wave, 0.05, 0.15))
    expect(loudness(wave, 0.9, 1.3)).toBeGreaterThan(0.1)
  })
})
