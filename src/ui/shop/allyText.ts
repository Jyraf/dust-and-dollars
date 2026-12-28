import { type AllyDef } from '../../content/allies'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { formatDecimal, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'

/** Textes dérivés des données d'un allié. */
export const allyName = (def: AllyDef) => t(`${def.i18nKey}.name`)

export function allyEffectText(def: AllyDef, level: number): string {
  if (level === 0) return t('allies.effects.none')
  const { effect } = def
  const value = effect.values[level]
  if (effect.type === 'critAdd') return t('allies.effects.critAdd', { value: Math.round(value * 100) })
  if (effect.type === 'buildingMult') {
    const building = t(`${BUILDINGS_BY_ID[effect.buildingId].i18nKey}.name`)
    return t('allies.effects.buildingMult', { building, value: formatNumber(value) })
  }
  return t(`allies.effects.${effect.type}`, { value: formatDecimal(value) })
}

export function allyConditionText(def: AllyDef): string {
  const { condition } = def
  if (condition.type !== 'owned') return t(`allies.conditions.${condition.type}`)
  return t('allies.conditions.owned', { building: t(`${BUILDINGS_BY_ID[condition.buildingId].i18nKey}.name`) })
}

/** Le 1ᵉʳ ravisseur est écrit à la main ; les suivants viennent de sa famille (GDD §6.2). */
export function kidnapperText(def: AllyDef, targetLevel: number): { name: string; story: string } {
  const kidnapper = t(`${def.i18nKey}.kidnapper`)
  if (targetLevel <= 1) return { name: kidnapper, story: t(`${def.i18nKey}.story`) }
  const key = `allies.relatives.${targetLevel - 2}`
  return { name: t(`${key}.name`, { kidnapper }), story: t(`${key}.story`, { kidnapper, ally: allyName(def) }) }
}
