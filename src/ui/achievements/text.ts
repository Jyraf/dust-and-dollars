import type { AchievementDef, AchievementText } from '../../content/achievements'
import { Decimal } from '../../core/numbers/decimal'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'

/**
 * Résout un texte de succès : les paramètres en chaîne sont des clés i18n (nom de bâtiment, type de bandit),
 * `amount` devient `{n}` (formaté) et choisit le singulier ou le pluriel.
 */
export function achievementText(text: AchievementText): string {
  const params: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(text.params ?? {})) params[name] = typeof value === 'string' ? t(value) : value
  if (text.amount !== undefined) {
    const amount = new Decimal(text.amount)
    params.n = formatNumber(amount)
    params.count = amount.gte(2) ? 2 : amount.toNumber()
  }
  return t(text.key, params)
}

export const achievementName = (def: AchievementDef) => achievementText(def.name)
export const achievementDescription = (def: AchievementDef) => achievementText(def.description)
