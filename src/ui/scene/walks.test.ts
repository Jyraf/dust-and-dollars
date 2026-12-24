import { expect, it } from 'vitest'
import { BEASTS, beastStrip, EMOTE_IDS, emote, FLAG_FRAMES, flagStrip, WALK_FRAMES, WALKER, WALKERS, walkerPose, walkStrip, type BeastId, type WalkerId } from '../../assets/street/walkers'
import { H, W } from '../../assets/street/scene'
import { clear, doorsOf, nextDoor, OUTSIDE, walkFrames } from './walks'

const ALL = { generalStore: 1, bank: 1, undertaker: 1, sheriff: 1, stagecoach: 1, ranch: 1, saloon: 1, telegraph: 1, prospector: 1 }

it('les passants vont de porte en porte, sans traverser le chariot', () => {
  const doors = doorsOf(ALL)
  expect(doors).toHaveLength(9)
  for (const from of doors) for (let r = 0; r < 1; r += 0.05) {
    const to = nextDoor(from, doors, true, r)
    expect(to, 'personne ne reste coincé').not.toBeNull()
    expect(clear(from, to!)).toBe(true)
  }
})

it('sans bâtiment, personne ne passe', () => {
  expect(nextDoor(OUTSIDE, doorsOf({}), false, 0.5)).toBeNull()
})

it('un trajet reste dans la rue et grandit en approchant', () => {
  const doors = doorsOf(ALL)
  for (const a of doors) for (const b of doors) for (const frame of walkFrames(a, b, 2.3, WALKER.body, false, false)) {
    const [x, y, scale] = [...String(frame.transform).matchAll(/-?\d+(?:\.\d+)?/g)].map(Number) as [number, number, number]
    expect(x).toBeGreaterThan(-60)
    expect(x).toBeLessThan(W)
    expect(y).toBeLessThan(H)
    expect(scale).toBeGreaterThan(0)
  }
})

it('chaque marcheur et chaque bête a toutes ses images', () => {
  for (const id of Object.keys(WALKERS) as WalkerId[]) {
    const sheet = walkStrip(id)
    expect([sheet.width, sheet.height]).toEqual([WALKER.width * WALK_FRAMES, WALKER.height])
    const step = (i: number) => sheet.cells.filter((_, n) => Math.floor((n % sheet.width) / WALKER.width) === i).join()
    expect(new Set(Array.from({ length: WALK_FRAMES }, (_, i) => step(i))).size, id).toBeGreaterThan(4)
    // Rien ne touche le bord du haut : l'ombrelle a déjà été coupée une fois
    for (const canvas of [sheet, walkerPose(id, 'stand'), walkerPose(id, 'wave1')]) expect(canvas.cells.slice(0, canvas.width).some(Boolean), id).toBe(false)
  }
  for (const id of Object.keys(BEASTS) as BeastId[]) expect(beastStrip(id).width % BEASTS[id].frames, id).toBe(0)
  for (const id of EMOTE_IDS) expect(emote(id).cells.some(Boolean)).toBe(true)
  for (const [dx, dy] of [[14, -3], [-9, 2], [2, 6]] as const) expect(flagStrip(dx, dy, 7).width % FLAG_FRAMES).toBe(0)
})
