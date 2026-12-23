/**
 * Cibles de rythme vérifiées par simulation (GDD §12.3).
 * Chaque cible est active dès que le contenu dont elle dépend existe.
 */
import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '../src/content/buildings'
import { PROFILES, simulate, type SimResult } from './player'

const MIN = 60_000
const HOUR = 60 * MIN

/** Part moyenne du clic dans le revenu entre deux dates. */
function clickShare({ snapshots }: SimResult, fromMs: number, toMs: number): number {
  const shares = snapshots
    .filter((s) => s.atMs >= fromMs && s.atMs <= toMs)
    .map((s) => s.clickIncome.div(s.clickIncome.add(s.production)).toNumber())
  return shares.reduce((a, b) => a + b, 0) / shares.length
}

describe('C1 : premier Orpailleur en moins d’une minute', () => {
  for (const [name, profile] of Object.entries(PROFILES)) {
    it(`joueur ${name} (${profile.cps} clic/s)`, () => {
      const result = simulate({ ...profile, durationMs: 5 * MIN })
      expect(result.firstPurchaseMs.prospector).toBeLessThan(MIN)
    })
  }
})

describe('C2 : bâtiments 2 à 5, chacun au plus 12 min après le précédent (joueur type)', () => {
  it('avec l’équipement', () => {
    const first = simulate({ ...PROFILES.type, durationMs: HOUR }).firstPurchaseMs
    for (let i = 1; i <= 4; i++) {
      const previous = first[BUILDINGS[i - 1].id]
      const current = first[BUILDINGS[i].id]
      expect(current, BUILDINGS[i].id).toBeDefined()
      expect(current - previous, BUILDINGS[i].id).toBeLessThanOrEqual(12 * MIN)
    }
  })

})

describe('C3 : premier Chemin de fer entre 1 h 45 et 4 h (joueur type)', () => {
  it('avec l’équipement, les succès, les alliés et les événements', () => {
    const at = simulate({ ...PROFILES.type, durationMs: 6 * HOUR }).firstPurchaseMs.railroad
    expect(at).toBeGreaterThanOrEqual(1.75 * HOUR)
    expect(at).toBeLessThanOrEqual(4 * HOUR)
  })
})

describe('C10 et C11 : les alliés sont une récompense', () => {
  for (const [name, profile] of Object.entries(PROFILES)) {
    it(`C10 : aucun enlèvement avant 20 min (joueur ${name})`, () => {
      const first = Math.min(...Object.values(simulate({ ...profile, durationMs: 4 * HOUR }).rescuesMs))
      expect(first).toBeGreaterThanOrEqual(20 * MIN)
      expect(first).toBeLessThan(4 * HOUR)
    })
  }

  it('C11 : premier enlèvement entre 40 min et 3 h (joueur type)', () => {
    const first = Math.min(...Object.values(simulate({ ...PROFILES.type, durationMs: 4 * HOUR }).rescuesMs))
    expect(first).toBeGreaterThanOrEqual(40 * MIN)
    expect(first).toBeLessThanOrEqual(3 * HOUR)
  })
})

describe('C7 à C9 : clic et attente en première ville', () => {
  it('C7 : joueur actif, le clic pèse au moins 15 % entre 30 min et 3 h', () => {
    expect(clickShare(simulate({ ...PROFILES.actif, durationMs: 3 * HOUR }), HOUR / 2, 3 * HOUR)).toBeGreaterThanOrEqual(0.15)
  })

  it('C8 : joueur idle, le clic pèse au plus 10 % après 1 h', () => {
    expect(clickShare(simulate({ ...PROFILES.idle, durationMs: 4 * HOUR }), HOUR, 4 * HOUR)).toBeLessThanOrEqual(0.1)
  })

  it('C9 : jamais plus de 20 min sans achat pendant les 3 premières heures (joueur type)', () => {
    expect(simulate({ ...PROFILES.type, durationMs: 3 * HOUR }).longestWait.ms).toBeLessThanOrEqual(20 * MIN)
  })
})

describe('harnais de simulation', () => {
  it('est déterministe', () => {
    const a = simulate({ cps: 1.5, durationMs: 30 * MIN })
    const b = simulate({ cps: 1.5, durationMs: 30 * MIN })
    expect(a.purchases).toEqual(b.purchases)
  })

  it('achète les bâtiments dans l’ordre de déblocage, et de l’équipement', () => {
    const { firstPurchaseMs, purchases } = simulate({ cps: 1.5, durationMs: 2 * HOUR })
    expect(purchases.some((p) => p.kind === 'equipment')).toBe(true)
    const times = BUILDINGS.map((b) => firstPurchaseMs[b.id]).filter((t) => t !== undefined)
    expect(times.length).toBeGreaterThanOrEqual(5)
    expect([...times].sort((x, y) => x - y)).toEqual(times)
  })
})
