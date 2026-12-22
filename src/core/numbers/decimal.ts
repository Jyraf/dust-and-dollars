import Decimal from 'break_infinity.js'

export { Decimal }
export type DecimalSource = Decimal | number | string

export const D = (value: DecimalSource): Decimal => new Decimal(value)

export const ZERO = (): Decimal => new Decimal(0)
