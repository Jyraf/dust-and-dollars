import { MYTHIC, MYTHICS_BY_ID, type MythicEffect } from '../../content/mythic'
import { mythicEffect } from '../../core/formulas/modifiers'
import { formatDecimal } from '../../core/numbers/format'
import { t } from '../../i18n'

const PLAIN: readonly MythicEffect[] = ['volley', 'duelSlow', 'offlineCap']

/** Ce que fait une pièce mythique à ce niveau (1 = sans étoile). */
export function mythicText(id: string, level: number): string {
  const def = MYTHICS_BY_ID[id]!
  const line = (type: MythicEffect) => {
    const value = mythicEffect(def, level, type)
    return value > 0 ? t(`forge.effects.${type}`, { value: PLAIN.includes(type) ? value : formatDecimal(value * 100), every: MYTHIC.volleyEvery }) : ''
  }
  return [line(def.effect), def.starEffect ? line(def.starEffect) : ''].filter(Boolean).join(' · ')
}
