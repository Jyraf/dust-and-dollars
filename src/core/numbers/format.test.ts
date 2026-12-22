import { describe, expect, it } from 'vitest'
import { Decimal } from './decimal'
import { formatDuration, formatNumber, letterSuffix, THIN_SPACE as S } from './format'

describe('formatNumber', () => {
  it('affiche les petits nombres en entiers groupés', () => {
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber(15)).toBe('15')
    expect(formatNumber(1234)).toBe(`1${S}234`)
    expect(formatNumber(999_999)).toBe(`999${S}999`)
    expect(formatNumber(123456.9)).toBe(`123${S}456`)
  })

  it('garde une décimale sous 100', () => {
    expect(formatNumber(0.1)).toBe('0,1')
    expect(formatNumber(12.56)).toBe('12,5')
    expect(formatNumber(99.99)).toBe('99,9')
  })

  it('utilise l’échelle longue française à partir du million', () => {
    expect(formatNumber(1e6)).toBe('1 million')
    expect(formatNumber(1.5e6)).toBe('1,5 million')
    expect(formatNumber(2e6)).toBe('2 millions')
    expect(formatNumber(12_345_678)).toBe('12,3 millions')
    expect(formatNumber(1e9)).toBe('1 milliard')
    expect(formatNumber(1.234e12)).toBe('1,23 billion')
    expect(formatNumber(5e15)).toBe('5 billiards')
    expect(formatNumber(1e18)).toBe('1 trillion')
    expect(formatNumber(new Decimal('3.21e60'))).toBe('3,21 décillions')
  })

  it('tronque au lieu d’arrondir (jamais plus que ce qu’on possède)', () => {
    expect(formatNumber(999_999_999)).toBe('999 millions')
    expect(formatNumber(1_999_999)).toBe('1,99 million')
  })

  it('passe aux lettres après le décillion, sans notation scientifique', () => {
    expect(formatNumber(new Decimal('1e63'))).toBe(`1${S}aa`)
    expect(formatNumber(new Decimal('4.56e67'))).toBe(`45,6${S}ab`)
    expect(formatNumber(new Decimal('1e138'))).toBe(`1${S}az`)
    expect(formatNumber(new Decimal('1e141'))).toBe(`1${S}ba`)
    const huge = formatNumber(new Decimal('1e5000'))
    expect(huge).not.toMatch(/\de[+-]?\d/)
    expect(huge).toMatch(/^[\d,]+\u202F[a-z]{2,}$/)
  })

  it('propose une forme courte', () => {
    expect(formatNumber(2.5e9, 'short')).toBe(`2,5${S}Md`)
    expect(formatNumber(1e12, 'short')).toBe(`1${S}Bn`)
    expect(formatNumber(new Decimal('1e60'), 'short')).toBe(`1${S}Dn`)
  })

  it('gère les négatifs', () => {
    expect(formatNumber(-1500)).toBe(`-1${S}500`)
  })
})

describe('letterSuffix', () => {
  it('énumère aa…zz puis aaa', () => {
    expect(letterSuffix(0)).toBe('aa')
    expect(letterSuffix(1)).toBe('ab')
    expect(letterSuffix(25)).toBe('az')
    expect(letterSuffix(26)).toBe('ba')
    expect(letterSuffix(675)).toBe('zz')
    expect(letterSuffix(676)).toBe('aaa')
  })
})

describe('formatDuration', () => {
  it('formate des durées lisibles', () => {
    expect(formatDuration(5_000)).toBe('5 s')
    expect(formatDuration(65_000)).toBe('1 min 5 s')
    expect(formatDuration(3_660_000)).toBe('1 h 1 min')
    expect(formatDuration(90_000_000)).toBe('1 j 1 h')
  })
})
