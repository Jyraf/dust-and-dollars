import { Decimal } from './decimal'
import { LONG_NAMES, SHORT_NAMES, FIRST_LETTER_GROUP, FIRST_NAMED_GROUP } from './format'

/** Rang d'un suffixe par lettres (réciproque de letterSuffix) : « aa » → 0, « ba » → 26, « aaa » → 676. */
function letterIndex(letters: string): number {
  let offset = 0
  for (let length = 2; length < letters.length; length++) offset += 26 ** length
  let value = 0
  for (const c of letters) value = value * 26 + (c.charCodeAt(0) - 97)
  return offset + value
}

function groupOf(suffix: string): number | null {
  if (suffix === '') return 0
  const lower = suffix.toLowerCase()
  // Noms longs au singulier ou au pluriel, puis abréviations (« Md »), puis lettres (« aa »).
  const long = LONG_NAMES.findIndex((n) => lower === n || lower === `${n}s`)
  if (long >= 0) return FIRST_NAMED_GROUP + long
  // « Bd » (abréviation) et « bd » (lettres, 10^150) sont différents : la casse compte.
  const short = (SHORT_NAMES as readonly string[]).indexOf(suffix)
  if (short >= 0) return FIRST_NAMED_GROUP + short
  return /^[a-z]{2,4}$/.test(suffix) ? FIRST_LETTER_GROUP + letterIndex(suffix) : null
}

/** Lit un montant écrit comme dans le jeu : « 1 500 », « 33,2 billiards », « 1,5 Md », « 12 aa ». null si illisible. */
export function parseNumber(text: string): Decimal | null {
  const match = /^([\d\s]*\d)(?:[.,](\d+))?\s*([^\d\s.,]*)$/.exec(text.trim())
  if (!match) return null
  const group = groupOf(match[3])
  if (group === null) return null
  const mantissa = Number(`${match[1].replace(/\s/g, '')}.${match[2] ?? '0'}`)
  return new Decimal(mantissa).mul(Decimal.pow(10, group * 3))
}
