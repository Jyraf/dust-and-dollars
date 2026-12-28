import { type AllyDef } from '../../content/allies'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { MYTHIC_ALLIES, powersAt } from '../../content/mythicAllies'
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

/** Ce que fait son pouvoir de mythe, avec les valeurs de ses étoiles. */
export function allyPowerText(id: string, stars: number): string {
  const { power } = MYTHIC_ALLIES[id], all = powersAt(stars), n = (value: number) => formatDecimal(value, 1)
  const values: Record<string, string | number> = {
    ...Object.fromEntries(Object.entries(all[power]).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, n(v as number)])),
    ...(power === 'nugget' && { seconds: n(all.nugget.gain.productionSeconds) }),
    ...(power === 'tune' && { seconds: n(all.tune.forMs / 1000) }),
    ...(power === 'interest' && { percent: n(all.interest.share * 100), seconds: n(all.interest.maxSeconds) }),
    ...(power === 'informer' && { seconds: n(Math.round(all.informer.everyMs / 1000)) }),
    ...(power === 'lasso' && { percent: n(Math.round(all.lasso.chance * 100)) }),
    ...(power === 'bribe' && { percent: n(Math.round(100 / all.bribe.every)) }),
    ...(power === 'twice' && { percent: n(all.twice.chance * 100) }),
    ...(power === 'oldTowns' && { percent: n(all.oldTowns.perTown * 100) }),
    ...(power === 'toll' && { percent: n(all.toll.ingots * 100) }),
  }
  const reworded = stars > 0 && ['townChest', 'encore', 'forgiven'].includes(power)
  return t(`mythicAllies.${id}.${reworded ? 'starred' : 'power'}`, values)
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
