import { expect, it } from 'vitest'
import { SKINS } from '../../content/skins'
import { BOSSES, BOSS_LOOKS, KIDNAPPER_LOOKS } from '../../content/bosses'
import { LEGENDS, STATIONS } from '../../content/line'
import { getGaze, getSprite, isMissing } from './index'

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

it('chaque adversaire de duel a son regard, ouvert et plissé, et chaque légende ses plans de cinéma', () => {
  const foes = [...BOSS_LOOKS, ...BOSSES.map((b) => b.id), ...Object.keys(KIDNAPPER_LOOKS)].map((id) => `boss.${id}`)
  for (const foe of [...foes, ...STATIONS.map((s) => `legend.${s.id}`)]) {
    for (const part of ['eyes', 'squint']) expect(isMissing(`${foe}.${part}`), `${foe}.${part}`).toBe(false)
    expect(getSprite(`${foe}.eyes`).cells.join()).not.toBe(getSprite(`${foe}.squint`).cells.join())
  }
  // Toutes les poses qu'un tireur peut prendre dans la rue
  for (const { shooters, gestures } of Object.values(LEGENDS)) for (const { sprite } of shooters) for (const part of ['', '.draw', '.bare', '.hatOnly', ...gestures.map((g) => `.${g}`)]) {
    expect(isMissing(sprite + part), sprite + part).toBe(false)
  }
  for (const { id } of STATIONS) for (const part of ['boot', 'spur', 'hand', 'handTense']) expect(isMissing(`legend.${id}.${part}`), part).toBe(false)
})
