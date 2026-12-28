import { Decimal, type DecimalSource } from './decimal'

/**
 * Affichage des nombres (GDD §13).
 * - Jamais de notation scientifique.
 * - < 1 million : entier groupé par espaces fines insécables ; une décimale sous 100 si nécessaire.
 * - ≥ 1 million : 3 chiffres significatifs + nom de l'échelle longue, puis lettres (aa, ab…) au-delà du décillion.
 */

/** Espace fine insécable (U+202F), séparateur de milliers français. */
export const THIN_SPACE = '\u202F'

/** Groupes de 3 zéros 2 à 20 (10^6 à 10^60), échelle longue. */
export const LONG_NAMES = [
  'million', 'milliard', 'billion', 'billiard', 'trillion', 'trilliard',
  'quadrillion', 'quadrilliard', 'quintillion', 'quintilliard', 'sextillion', 'sextilliard',
  'septillion', 'septilliard', 'octillion', 'octilliard', 'nonillion', 'nonilliard', 'décillion',
] as const

export const SHORT_NAMES = [
  'M', 'Md', 'Bn', 'Bd', 'Tn', 'Td', 'Qan', 'Qad', 'Qin', 'Qid',
  'Sxn', 'Sxd', 'Spn', 'Spd', 'On', 'Od', 'Nn', 'Nd', 'Dn',
] as const

export const FIRST_NAMED_GROUP = 2 // 10^6
export const FIRST_LETTER_GROUP = FIRST_NAMED_GROUP + LONG_NAMES.length // 21 → 10^63

export type NumberStyle = 'long' | 'short'

/** Style par défaut, réglé dans les Options (préférence d'affichage, sans effet sur le jeu). */
let defaultStyle: NumberStyle = 'long'
export function setDefaultNumberStyle(style: NumberStyle): void {
  defaultStyle = style
}

function groupDigits(intString: string): string {
  return intString.replace(/\B(?=(\d{3})+(?!\d))/g, THIN_SPACE)
}

/** Suffixe par lettres : index 0 → « aa », 25 → « az », 26 → « ba », 676 → « aaa »… */
export function letterSuffix(index: number): string {
  let length = 2
  let offset = index
  while (offset >= 26 ** length) {
    offset -= 26 ** length
    length++
  }
  let result = ''
  for (let i = 0; i < length; i++) {
    result = String.fromCharCode(97 + (offset % 26)) + result
    offset = Math.floor(offset / 26)
  }
  return result
}

function formatSmall(value: number): string {
  if (value < 100 && !Number.isInteger(value)) {
    const rounded = Math.floor(value * 10) / 10
    if (!Number.isInteger(rounded)) {
      const [i, d] = rounded.toFixed(1).split('.')
      return `${groupDigits(i)},${d}`
    }
    return groupDigits(String(rounded))
  }
  return groupDigits(String(Math.floor(value)))
}

/** Formate un mantisse 1 ≤ m < 1000 sur 3 chiffres significatifs, zéros finaux retirés. */
function formatMantissa(m: number): string {
  const decimals = m < 10 ? 2 : m < 100 ? 1 : 0
  let text = m.toFixed(decimals)
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '')
  return text.replace('.', ',')
}

export function formatNumber(source: DecimalSource, style: NumberStyle = defaultStyle): string {
  const value = new Decimal(source)
  if (value.lt(0)) return `-${formatNumber(value.neg(), style)}`
  if (value.lt(1e6)) return formatSmall(value.toNumber())

  const exponent = value.exponent // value = mantissa × 10^exponent, 1 ≤ mantissa < 10
  let group = Math.floor(exponent / 3)
  // Tronqué (et non arrondi) à 3 chiffres significatifs : on n'affiche jamais plus que ce que l'on possède.
  let m = value.mantissa * 10 ** (exponent - group * 3)
  const decimals = m < 10 ? 2 : m < 100 ? 1 : 0
  m = Math.floor(m * 10 ** decimals + 1e-6) / 10 ** decimals
  if (m >= 1000) {
    m /= 1000
    group++
  }

  const mantissa = formatMantissa(m)
  if (group < FIRST_LETTER_GROUP) {
    const idx = group - FIRST_NAMED_GROUP
    if (style === 'short') return `${mantissa}${THIN_SPACE}${SHORT_NAMES[idx]}`
    const name = LONG_NAMES[idx]
    return `${mantissa} ${m >= 2 ? `${name}s` : name}`
  }
  return `${mantissa}${THIN_SPACE}${letterSuffix(group - FIRST_LETTER_GROUP)}`
}

const french = new Map<number, Intl.NumberFormat>()
/** Petit nombre à virgule. Le formateur est gardé : `toLocaleString` en refait un à chaque appel, ce qui est très lent. */
export function formatDecimal(value: number, digits = 3): string {
  let format = french.get(digits)
  if (!format) french.set(digits, (format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits })))
  return format.format(value)
}

/** Durée lisible : « 1 j 4 h », « 12 min 5 s ». */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return hours > 0 ? `${days} j ${hours} h` : `${days} j`
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`
  if (minutes > 0) return `${minutes} min ${seconds} s`
  return `${seconds} s`
}
