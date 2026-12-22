import { describe, expect, it } from 'vitest'
import { Decimal } from './decimal'
import { formatNumber } from './format'
import { parseNumber } from './parse'

describe('lecture des montants', () => {
  it('relit ce que le jeu affiche, en long et en court', () => {
    for (let exp = 0; exp <= 200; exp++) {
      for (const style of ['long', 'short'] as const) {
        const shown = formatNumber(new Decimal(`1.25e${exp}`), style)
        const read = parseNumber(shown)
        expect(read, shown).not.toBeNull()
        expect(formatNumber(read!, style)).toBe(shown)
      }
    }
    expect(parseNumber(formatNumber(new Decimal('4e2100')))!.exponent).toBe(2100)
  })

  it('accepte la virgule, le point et les espaces', () => {
    expect(parseNumber('33,5 milliards')!.toNumber()).toBeCloseTo(33.5e9)
    expect(parseNumber('1.5 Md')!.toNumber()).toBeCloseTo(1.5e9)
    expect(parseNumber(' 12 500 ')!.toNumber()).toBe(12_500)
  })

  it('refuse le reste, y compris la notation scientifique', () => {
    for (const text of ['', 'abc', '1e9', '-5', '3 patates', '1,2,3']) expect(parseNumber(text), text).toBeNull()
  })
})
