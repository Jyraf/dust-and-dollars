import { expect, it } from 'vitest'
import { cannons, RAID, volleys, weakSpot } from '../../content/raid'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { serializeState } from '../save/serialize'
import { buySkin, resolveRaid } from './raids'
import { unlockedSkins } from './skins'

const game = () => createInitialState(0, createRng(1))
const win = (hour: number, more = {}) => ({ startedAt: hour * RAID.everyMs, won: true, damage: 300, friends: 0, ...more })

it('paie une seule fois par combat, et rien à qui n’a pas tiré', () => {
  const first = resolveRaid(game(), win(1), 5)!
  expect(first.reward).toMatchObject({ medals: 3, chest: true, record: true })
  expect(first.state.permanent.trinkets.chests).toBe(1)
  expect(first.state.run.dollars.eq(first.reward.gain)).toBe(true)
  expect(resolveRaid(first.state, win(1), 5)).toBeNull()
  expect(resolveRaid(first.state, win(2, { damage: 0 }), 5)).toBeNull()
  expect(resolveRaid(first.state, win(1.9), 5)).toBeNull()
  // Même jour, puis jour précédent : pas de deuxième malle
  const second = resolveRaid(first.state, win(2, { damage: 200 }), 5)!
  expect(second.reward).toMatchObject({ chest: false, record: false })
  expect(resolveRaid(second.state, win(3), 4)!.reward.chest).toBe(false)
  expect(resolveRaid(second.state, win(3), 6)!.reward.chest).toBe(true)
})

it('les amis augmentent le butin, jusqu’à cinq ; une défaite paie un peu', () => {
  const gain = (more: object) => resolveRaid(game(), win(1, more), 1)!.reward.gain.toNumber()
  expect(gain({ friends: 2 }) / gain({})).toBeCloseTo(1.2)
  expect(gain({ friends: 30 }) / gain({})).toBeCloseTo(1.5)
  const lost = resolveRaid(game(), win(1, { won: false, friends: 4 }), 1)!
  expect(lost.reward).toMatchObject({ medals: 1, chest: false })
  expect(lost.reward.gain.toNumber()).toBeLessThan(gain({}) / 4)
})

it('les médailles s’échangent contre un skin, qui reste acquis', () => {
  let state = game()
  for (let i = 1; i <= 5; i++) state = resolveRaid(state, win(i), i)!.state
  expect(unlockedSkins(state)).toEqual([])
  expect(buySkin(state, 'steam')).toBe(state)
  expect(buySkin(state, 'ghost')).toBe(state)
  const bought = buySkin(state, 'marshal')
  expect(bought.permanent.raids.medals).toBe(0)
  expect(unlockedSkins(bought)).toEqual(['marshal'])
  expect(buySkin(bought, 'marshal')).toBe(bought)
  expect(JSON.stringify(serializeState(bought, 0))).toContain('"marshal":1')
})

it('salves et points faibles : les mêmes pour tous, espacés et esquivables', () => {
  for (const id of [1_798_000_000_000, 1_798_003_600_123, 1_798_777_000_001]) {
    const times = volleys(id)
    expect(times.length).toBeGreaterThanOrEqual(4)
    expect(times.length).toBeLessThanOrEqual(6)
    expect(cannons(id, times[0])).toBe('warning')
    expect(cannons(id, times[0] + RAID.warnMs)).toBe('firing')
    expect(cannons(id, times[0] + RAID.warnMs + RAID.volleyMs)).toBe('calm')
    expect(times.at(-1)! + RAID.warnMs + RAID.volleyMs).toBeLessThan(RAID.fightMs)
    const spots = Array.from({ length: 30 }, (_, i) => weakSpot(id, i * RAID.weakMs, 5))
    spots.slice(1).forEach((spot, i) => expect(spot).not.toBe(spots[i]))
    expect(new Set(spots).size).toBe(5)
  }
})
