import { expect, it } from 'vitest'
import { SKINS } from '../../content/skins'
import { getGaze } from './index'

const LEVELS = { pants: 0, boots: 0, vest: 0, belt: 0, scarf: 0, hat: 0, revolver: 0 }

it('chaque skin a son propre regard, plein cadre, qui change quand les yeux se plissent', () => {
  const seen = new Set<string>()
  for (const id of ['', ...SKINS.map((s) => s.id)] as const) {
    for (const squint of [false, true]) {
      const canvas = getGaze(LEVELS, id, squint)
      expect([canvas.width, canvas.height]).toEqual([96, 24])
      expect(canvas.cells.every(Boolean), id).toBe(true)
      seen.add(canvas.cells.join())
    }
  }
  expect(seen.size).toBe((SKINS.length + 1) * 2)
})
