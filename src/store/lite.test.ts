import { expect, it } from 'vitest'
import { createFrameMeter } from './lite'

const run = (frameMs: (at: number) => number, forMs: number) => {
  const meter = createFrameMeter()
  for (let at = 1_000; at < forMs; at += frameMs(at)) if (meter(at)) return at
  return null
}

it('un appareil à 60 ou 30 images par seconde garde toutes les animations', () => {
  expect(run(() => 16.7, 60_000)).toBeNull()
  expect(run(() => 33.4, 60_000)).toBeNull()
})

it('un appareil trop lent passe en affichage allégé en moins de vingt secondes', () => {
  expect(run(() => 70, 60_000)).toBeLessThan(20_000)
  expect(run(() => 500, 60_000)).toBeLessThan(20_000)
})

it('ni un démarrage lourd, ni un à-coup, ni un onglet caché ne comptent', () => {
  expect(run((at) => (at < 6_000 ? 400 : 16.7), 60_000)).toBeNull()
  expect(run((at) => (at > 20_000 && at < 23_000 ? 300 : 16.7), 60_000)).toBeNull()
  expect(run((at) => (Math.floor(at / 10_000) !== Math.floor((at + 17) / 10_000) ? 5_000 : 16.7), 90_000)).toBeNull()
})
