/** Cibles C4 à C6, C12 à C15 (GDD §12.3) : rythme des villes successives, événements compris. Un fichier par simulation longue : Vitest les lance en parallèle. */
import { beforeAll, describe, expect, it } from 'vitest'
import { PROFILES, simulate, type SimResult } from './player'

const HOUR = 3_600_000

describe('dix villes, joueur type (1,5 clic/s)', () => {
  let result: SimResult
  beforeAll(() => {
    result = simulate({ ...PROFILES.type, durationMs: 80 * HOUR, towns: 10 })
  }, 180_000)

  it('C4 : première ville rentable (10 lingots) entre 3 h 30 et 6 h', () => {
    expect(result.towns[0].ingots).toBeGreaterThanOrEqual(10)
    expect(result.towns[0].durationMs).toBeGreaterThanOrEqual(3.5 * HOUR)
    expect(result.towns[0].durationMs).toBeLessThanOrEqual(6 * HOUR)
  })

  it('C14 : le Chasseur de primes est vraiment enlevé (niveau 3 au moins)', () => {
    expect(result.state.permanent.allies.bountyHunter.level).toBeGreaterThanOrEqual(3)
  })

  it('C15 : jamais plus de 1 h 30 à économiser pour un seul achat', () => {
    expect(result.longestWait.ms).toBeLessThanOrEqual(1.5 * HOUR)
  })

  it('C5 : villes 2 à 8 entre 45 min et 5 h chacune', () => {
    result.towns.slice(1, 8).forEach((town, i) => {
      expect(town.durationMs, `ville ${i + 2}`).toBeGreaterThanOrEqual(0.75 * HOUR)
      expect(town.durationMs, `ville ${i + 2}`).toBeLessThanOrEqual(5 * HOUR)
    })
  })

  it('C6 : 10ᵉ ville entre 19 h et 50 h', () => {
    expect(result.towns).toHaveLength(10)
    expect(result.towns[9].endedAtMs).toBeGreaterThanOrEqual(19 * HOUR)
    expect(result.towns[9].endedAtMs).toBeLessThanOrEqual(50 * HOUR)
  })

  it('C12 : un sauvetage toutes les 17 à 60 min en moyenne', () => {
    const interval = result.towns[9].endedAtMs / result.rescueCount
    expect(interval).toBeGreaterThanOrEqual((17 / 60) * HOUR)
    expect(interval).toBeLessThanOrEqual(HOUR)
  })

  it('C13 : pas de vague d’enlèvements à l’arrivée dans une ville', () => {
    // Au plus 1 sauvetage sur 10 pendant les 10 premiers % des villes 2 à 10.
    const starts = result.towns.map((t) => t.endedAtMs - t.durationMs)
    const later = result.rescues.filter((r) => r.atMs > result.towns[0].endedAtMs)
    const early = later.filter((r) => result.towns.some((t, i) => r.atMs >= starts[i] && r.atMs < starts[i] + t.durationMs * 0.1))
    expect(early.length).toBeLessThanOrEqual(later.length / 10)
  })
})
