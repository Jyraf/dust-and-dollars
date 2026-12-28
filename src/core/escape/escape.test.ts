import { describe, expect, it } from 'vitest'
import { createRng } from '../rng'
import { burnMs, chargeSwaps, FUSE, laneOf, liveFuse, tangle } from './fuse'
import { KNOT_BOARD, moveKnot, tangled, tieKnots } from './knots'
import { cutPin, LOCK_PINS, pinHeight, pinSet, pinSprung } from './lock'
import { onNotch, pickCombination, SAFE, tremble, turn } from './safe'

const seeds = Array.from({ length: 60 }, (_, i) => i + 1)

describe('nœuds', () => {
  it('toujours emmêlés au départ, plus simples après un abandon', () => {
    for (const seed of seeds) for (const slips of [0, 1, 5]) {
      const knots = tieKnots(createRng(seed), slips)
      expect(knots.points).toHaveLength([7, 6, 5][Math.min(2, slips)]!)
      expect(knots.ropes).toHaveLength([9, 7, 5][Math.min(2, slips)]!)
      expect(tangled(knots).size).toBeGreaterThan(1)
    }
  })
  it('une corde sur une autre, ou sur un nœud, reste emmêlée', () => {
    const square = [{ x: 20, y: 20 }, { x: 120, y: 100 }, { x: 120, y: 20 }, { x: 20, y: 100 }]
    expect([...tangled({ points: square, ropes: [[0, 1], [2, 3]] })]).toEqual([0, 1])
    expect(tangled({ points: square, ropes: [[0, 2], [1, 3]] }).size).toBe(0)
    expect(tangled({ points: [{ x: 20, y: 20 }, { x: 120, y: 20 }, { x: 70, y: 22 }, { x: 70, y: 90 }], ropes: [[0, 1], [2, 3]] }).has(0)).toBe(true)
  })
  it('un nœud reste sur la planche', () => {
    const { points } = moveKnot(tieKnots(createRng(1)), 0, { x: -500, y: 9_999 })
    expect(points[0]!.x).toBeGreaterThan(0)
    expect(points[0]!.y).toBeLessThan(KNOT_BOARD.h)
  })
})

describe('serrure', () => {
  it('chaque goupille a une zone atteignable, plus large après un raté', () => {
    for (const seed of seeds) for (let rank = 0; rank < LOCK_PINS; rank++) {
      const pin = cutPin(createRng(seed), rank), [low, high] = pin.zone
      expect(low).toBeGreaterThan(0.4)
      expect(high).toBeLessThanOrEqual(0.901)
      const times = Array.from({ length: 400 }, (_, i) => (i / 400) * pin.riseMs).filter((ms) => pinSet(pin, pinHeight(pin, ms)))
      // Le temps de lâcher, même au doigt
      expect((times.length / 400) * pin.riseMs).toBeGreaterThan(130)
      const easier = cutPin(createRng(seed), rank, 3)
      expect(easier.zone[1] - easier.zone[0]).toBeGreaterThan(high - low)
    }
  })
  it('part du bas et saute si on insiste', () => {
    const pin = cutPin(createRng(3), 3)
    expect(pinHeight(pin, 0)).toBe(0)
    expect(pinSprung(pin, pin.riseMs - 1)).toBe(false)
    expect(pinSprung(pin, pin.riseMs)).toBe(true)
  })
})

describe('coffre-fort', () => {
  it('trois numéros éloignés les uns des autres', () => {
    for (const seed of seeds) {
      const numbers = pickCombination(createRng(seed))
      expect(numbers).toHaveLength(SAFE.numbers)
      ;[0, ...numbers].slice(0, -1).forEach((from, i) => expect(Math.abs(turn(from, numbers[i]!))).toBeGreaterThan(90))
    }
  })
  it("l'aiguille tremble de plus en plus près du cran", () => {
    expect(tremble(0, 180)).toBe(0)
    expect(tremble(330, 0)).toBeLessThan(tremble(350, 0))
    expect(tremble(10, 10)).toBe(1)
    expect(onNotch(355, 0)).toBe(true)
    expect(onNotch(340, 0)).toBe(false)
    expect(onNotch(345, 0, 4)).toBe(true)
  })
})

describe('mèche', () => {
  it('une seule mèche mène à la dynamite', () => {
    for (const seed of seeds) {
      const t = tangle(createRng(seed), 8), ends = [0, 1, 2].map((i) => laneOf(t, i).at(-1)!)
      expect([...ends].sort()).toEqual([0, 1, 2])
      expect(ends[liveFuse(t)]).toBe(t.goal)
    }
  })
  it("n'est pas toujours la même, et devient plus simple après une explosion", () => {
    expect(new Set(seeds.map((s) => liveFuse(tangle(createRng(s), 5)))).size).toBe(FUSE.lanes)
    expect(chargeSwaps(1, 2)).toBeLessThan(chargeSwaps(1, 0))
    expect(chargeSwaps(0, 99)).toBe(3)
    expect(burnMs(1)).toBeGreaterThan(burnMs(0))
  })
})
