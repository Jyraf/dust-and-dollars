import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { BUILDINGS } from '../../content/buildings'
import { building } from './buildings'
import { tiedFigure } from './figures'
import { mineCanvas } from './mountain'
import { road } from './road'
import { drawStreet, H, siteBox, W } from './scene'

const tiers = (tier: number) => Object.fromEntries(BUILDINGS.map((b) => [b.id, tier]))
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.every((v, i) => v === b[i])

describe('rue', () => {
  it('chaque bâtiment a un emplacement, et chaque allié son dessin d’otage', () => {
    for (const { id } of BUILDINGS) expect(siteBox(id).every(Number.isFinite), id).toBe(true)
    for (const { id } of ALLIES) expect(tiedFigure(id).cells.some(Boolean), id).toBe(true)
  })

  it('chaque bâtiment se voit dès le premier, sauf le train, dessiné à part', () => {
    const empty = drawStreet({ tiers: {}, mood: 0 })
    for (const { id } of BUILDINGS) {
      const one = drawStreet({ tiers: { [id]: 1 }, mood: 0 })
      expect(same(one.front, empty.front) && same(one.back, empty.back), id).toBe(false)
    }
  })

  it('la mine grandit avec son palier', () => {
    const looks = [1, 2, 3, 4, 5, 6, 7, 8].map((tier) => mineCanvas(tier, ['#d9824a', '#9c5236']).cells.join())
    expect(new Set(looks).size).toBe(8)
  })

  it('à 300, 400 et 500 exemplaires, chaque bâtiment change encore', () => {
    for (const { id } of BUILDINGS) {
      if (id === 'railroad' || id === 'goldMine' || id === 'roads') continue
      // On compare les volumes et leurs couleurs : redessiner la rue à chaque palier prendrait trop longtemps.
      const looks = [5, 6, 7, 8].map((tier) => JSON.stringify(building(id, tier)!.prims.map(({ lo, hi, c }) => [lo, hi, c])))
      expect(new Set(looks).size, id).toBe(4)
    }
  })

  it('la route change à chaque palier, et laisse le sol du pays sur les côtés', () => {
    const strip = (tier: number) => { const out: unknown[] = []; for (let z = 7; z < 24; z += 0.4) for (let x = -3.4; x < 3.4; x += 0.2) out.push(road([x, 0, z], 0.03, tier, false)); return JSON.stringify(out) }
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(strip)).size).toBe(8)
    for (let tier = 1; tier <= 8; tier++) expect([road([5, 0, 12], 0.03, tier, false), road([0, 0, 12], 0.03, tier, false) === null]).toEqual([null, false])
  })

  it('la rue est opaque partout, et identique d’un dessin à l’autre', () => {
    const { back, front } = drawStreet({ tiers: tiers(8), mood: 1 })
    for (let i = 3; i < W * H * 4; i += 4) if (!back[i] && !front[i]) throw new Error(`trou au pixel ${i >> 2}`)
    expect(same(drawStreet({ tiers: tiers(8), mood: 1 }).front, front)).toBe(true)
  })
})
