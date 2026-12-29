import { expect, it } from 'vitest'
import { RAID_REWARD } from '../../content/events'
import { cannons, crowdOf, RAID, RAID_STAGES, raidEnemy, runner, stageHp, STAGES, volleyAt, weakDamage, weakSpot } from '../../content/raid'
import { RAID_MUZZLES, RAID_SMOKE, RAID_SPOTS } from '../../assets/sprites/raid'
import { CARS, roofAt, TRAIN_HEIGHT, TRAIN_STOPS } from '../../assets/sprites/raidTrain'
import { BANDS, bandCanvas, PERIOD, saddleLeg } from '../../assets/street/chase'
import { getBilly, getSprite, isMissing } from '../../assets/sprites'
import { SKINS } from '../../content/skins'
import { createRng } from '../rng'
import { createInitialState } from '../state/initialState'
import { serializeState } from '../save/serialize'
import { buySkin, resolveRaid, type RaidStageDue } from './raids'
import { unlockedSkins } from './skins'

const game = () => createInitialState(0, createRng(1))
const due = (doneAt: number, stage = 0, damage = 3_000): RaidStageDue => ({ stage, damage, doneAt })
const CHIEF = STAGES - 1

it('paie chaque étape une seule fois, et rien à qui n’y a pas tiré', () => {
  const first = resolveRaid(game(), [due(10)], 5)!
  expect(first.reward).toMatchObject({ stages: 1, medals: 2, chest: false })
  expect(first.state.run.dollars.eq(first.reward.gain)).toBe(true)
  expect(resolveRaid(first.state, [due(10)], 5)).toBeNull()
  expect(resolveRaid(first.state, [due(11, 1, 0)], 5)).toBeNull()
  // Deux étapes d'un coup au retour, dont une déjà payée
  const back = resolveRaid(first.state, [due(10), due(20, 1), due(30, 2)], 5)!
  expect(back.reward).toMatchObject({ stages: 2, medals: 4 })
  expect(back.state.permanent.raids).toMatchObject({ last: 30, medals: 6, won: 0, damage: 9_000 })
})

it('le chef vaut six médailles, et une malle par jour', () => {
  const first = resolveRaid(game(), [due(10, CHIEF)], 5)!
  expect(first.reward).toMatchObject({ medals: 6, chest: true })
  expect(first.state.permanent.trinkets.chests).toBe(1)
  // Même jour, puis jour précédent : pas de deuxième malle
  const second = resolveRaid(first.state, [due(20, CHIEF)], 5)!
  expect(second.reward.chest).toBe(false)
  expect(second.state.permanent.raids.won).toBe(2)
  expect(resolveRaid(second.state, [due(30, CHIEF)], 4)!.reward.chest).toBe(false)
  expect(resolveRaid(second.state, [due(30, CHIEF)], 6)!.reward.chest).toBe(true)
})

it('l’argent suit les dégâts, quel que soit le découpage', () => {
  const gain = (dues: RaidStageDue[]) => resolveRaid(game(), dues, 1)!.reward.gain.toNumber()
  expect(gain([due(1, 0, 6_000)]) / gain([due(1, 0, 2_000)])).toBeCloseTo(3)
  expect(gain([due(1, 0, 2_000), due(2, 1, 4_000)])).toBeCloseTo(gain([due(1, 0, 6_000)]))
})

it('les médailles s’échangent contre un skin, qui reste acquis', () => {
  let state = game()
  for (let i = 1; i <= 5; i++) state = resolveRaid(state, [due(i, CHIEF)], i)!.state
  expect(unlockedSkins(state)).toEqual([])
  expect(buySkin(state, 'steam')).toBe(state)
  expect(buySkin(state, 'ghost')).toBe(state)
  const bought = buySkin(state, 'marshal')
  expect(bought.permanent.raids.medals).toBe(15)
  expect(unlockedSkins(bought)).toEqual(['marshal'])
  expect(buySkin(bought, 'marshal')).toBe(bought)
  expect(JSON.stringify(serializeState(bought, 0))).toContain('"marshal":1')
})

it('la vie suit le groupe et le numéro du siège, sans dépasser moitié plus', () => {
  expect(RAID.stageHp.reduce<number>((a, b) => a + b, 0)).toBe(2 * RAID_REWARD.perDamage)
  expect(stageHp(0, 1, 1)).toBe(9_000)
  expect(stageHp(0, 3, 2)).toBe(28_350)
  expect(stageHp(0, 1, 500)).toBe(13_500)
  // Un tir pour voir ne compte pas comme un combattant
  expect(crowdOf([9_000, 5_000, 1, 0])).toBe(2)
  expect(crowdOf([])).toBe(1)
  expect([0, 1, 3, 9].map(weakDamage)).toEqual([5, 6, 6, 6])
})

it('salves et points faibles : les mêmes pour tous, sans fin, espacés et esquivables', () => {
  for (const id of [1_798_000_000_000, 1_798_003_600_123, 1_798_777_000_001]) {
    const first = Math.floor(id / RAID.volleyEveryMs)
    const times = Array.from({ length: 200 }, (_, i) => volleyAt(id, first + i))
    for (const [i, at] of times.entries()) {
      expect(cannons(id, at - 1)).toBe('calm')
      expect(cannons(id, at)).toBe('warning')
      expect(cannons(id, at + RAID.warnMs)).toBe('firing')
      expect(cannons(id, at + RAID.warnMs + RAID.volleyMs)).toBe('calm')
      if (i) expect(at - times[i - 1]).toBeGreaterThan(10_000)
    }
    for (const count of [4, 5]) {
      const spots = Array.from({ length: 60 }, (_, i) => weakSpot(id, 599_000_000 + i, count))
      spots.slice(1).forEach((spot, i) => expect(spot).not.toBe(spots[i]))
      expect([...new Set(spots)].sort()).toEqual([0, 1, 2, 3, 4].slice(0, count))
    }
  }
})

it('chaque étape a son dessin complet, et sa cible change toujours de place', () => {
  for (const enemy of ['fort', 'gang'] as const) {
    expect(RAID_STAGES[enemy]).toHaveLength(STAGES)
    for (const list of [RAID_SPOTS, RAID_MUZZLES, RAID_SMOKE]) expect(list[enemy]).toHaveLength(STAGES)
    for (const spots of RAID_SPOTS[enemy]) expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(spots.length)
  }
})

it('le fort, le gang et le train se relaient', () => {
  expect([1, 2, 3, 4, 5, 6].map(raidEnemy)).toEqual(['fort', 'gang', 'train', 'fort', 'gang', 'train'])
})

it('la cible du train court sans jamais sauter, à une vitesse qu’on peut suivre', () => {
  expect(TRAIN_STOPS).toHaveLength(STAGES)
  for (const stops of TRAIN_STOPS) for (const id of [1_798_000_000_000, 1_798_003_600_123]) {
    let before = runner(id, 1_798_100_000_000, stops), still = 0
    for (let i = 1; i <= 3_000; i++) {
      const now = runner(id, 1_798_100_000_000 + i * 100, stops)
      // Moins de 110 pixels de la scène par seconde
      expect(Math.abs(now.x - before.x)).toBeLessThan(11)
      if (now.way) expect((now.x - before.x) * now.way).toBeGreaterThanOrEqual(0)
      else still++
      before = now
    }
    // Elle s'arrête environ un tiers du temps
    expect(still / 3_000).toBeGreaterThan(0.3)
    expect(still / 3_000).toBeLessThan(0.42)
  }
})

it('le train est dessiné en entier, et la cible reste sur ses toits', () => {
  expect(RAID_STAGES.train).toHaveLength(STAGES)
  expect(CARS).toHaveLength(STAGES)
  for (const [stage, car] of CARS.entries()) {
    for (const id of [`raid.car.${car.id}`, `raid.car.${car.id}.hit`, `raid.train.${stage}`]) expect(isMissing(id)).toBe(false)
    expect(getSprite(`raid.car.${car.id}`)).toMatchObject({ width: car.width, height: TRAIN_HEIGHT })
    const last = CARS[STAGES - 1]!
    for (const x of TRAIN_STOPS[stage]!) {
      expect(car.x + x).toBeLessThan(last.x + last.width)
      expect(roofAt(car.x + x)).toBeGreaterThan(20)
    }
  }
})

it('le sol défile sans couture, et chaque tenue a sa jambe en selle', () => {
  for (const band of BANDS) {
    const canvas = bandCanvas(band)
    expect(canvas.width).toBe(PERIOD * 3)
    for (let y = 0; y < band.height; y += 7) expect(canvas.get(0, y)).toBe(canvas.get(PERIOD, y))
  }
  const levels = { pants: 2, boots: 2, vest: 2, belt: 1, scarf: 2, hat: 2, revolver: 1 }
  for (const skin of ['', ...SKINS.map((s) => s.id)] as const) expect(saddleLeg(getBilly(levels, skin)).cells.filter(Boolean).length).toBeGreaterThan(300)
})
