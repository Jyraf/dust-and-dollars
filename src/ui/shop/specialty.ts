import { formatDecimal } from '../../core/numbers/format'
import type { BuildingDef } from '../../content/buildings'
import { specialtyValue } from '../../core/formulas/modifiers'
import { t } from '../../i18n'

/** Effet de la spécialité d'un bâtiment à un niveau donné. */
export function specialtyText(def: BuildingDef, level: number): string {
  const { type } = def.specialty
  const value = specialtyValue(def, level) * (type === 'offlineCap' ? 1 : 100)
  return t(`specialties.${type}`, { value: formatDecimal(value, 1) })
}
