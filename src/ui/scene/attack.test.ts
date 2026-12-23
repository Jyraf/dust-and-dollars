import { describe, expect, it } from 'vitest'
import { ATTACK_MS, attackMs, IMPACT, shouldAttack } from './attack'

/** Joue `shots` tirs en avançant par pas de `stepMs` (temps réel) ; renvoie le nombre d'élans. */
function play(intervalMs: number, stepMs: number, shots: number): number {
  const total = attackMs(intervalMs)
  let [count, last, fired, target] = [0, -Infinity, 0, -1]
  for (let now = 0; fired < shots; now += stepMs) {
    const done = Math.floor(now / intervalMs)
    const near = intervalMs - (now % intervalMs) <= total * IMPACT
    if (shouldAttack({ near, fired: done > fired, announced: done === target, sinceLastMs: now - last, totalMs: total })) {
      count++
      last = now
      target = near ? done + 1 : done
    }
    fired = done
  }
  return count
}

describe('élans du compagnon', () => {
  it('un élan par tir à vitesse normale', () => {
    for (const interval of [2_000, 1_000, 700, 4_000]) expect(play(interval, 100, 10), String(interval)).toBe(10)
  })

  it('un élan par tir même si le jeu avance par grands pas', () => {
    for (const step of [300, 500, 900, 1_000, 1_900]) expect(play(2_000, step, 10), String(step)).toBe(10)
  })

  it('tir très rapide : il s’élance encore, mais jamais deux fois en même temps', () => {
    const count = play(20, 16, 200)
    expect(count).toBeGreaterThan(5)
    expect(count).toBeLessThanOrEqual(4_000 / attackMs(20) + 1)
    expect(attackMs(9_999)).toBe(ATTACK_MS)
  })
})
