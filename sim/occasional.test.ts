/** Cible C16 (GDD §12.4) : un joueur occasionnel, deux sessions de 30 min par jour et le reste hors-ligne. */
import { expect, it } from 'vitest'
import { PROFILES, simulate } from './player'

const HOUR = 3_600_000

it('C16 : dix villes en 10 à 25 jours réels', () => {
  const { towns } = simulate({ ...PROFILES.type, durationMs: 60 * HOUR, towns: 10, session: { playMs: HOUR / 2, awayMs: 11.5 * HOUR } })
  expect(towns).toHaveLength(10)
  expect(towns[9].realEndMs / (24 * HOUR)).toBeGreaterThanOrEqual(10)
  expect(towns[9].realEndMs / (24 * HOUR)).toBeLessThanOrEqual(25)
}, 180_000)
