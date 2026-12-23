import type { Rarity, TrinketDef } from '../../content/trinkets'
import { trinketEffect } from '../../core/formulas/modifiers'
import { t } from '../../i18n'

/** Effet d'un accessoire à un niveau donné. Les heures et les secondes s'affichent telles quelles, le reste en %. L'unité reste collée au nombre. */
export function trinketText(def: TrinketDef, level: number): string {
  const raw = trinketEffect(def, level)
  const plain = def.effect === 'offlineCap' || def.effect === 'glory' || def.effect === 'dynamite'
  return t(`trinketEffects.${def.effect}`, { value: (plain ? raw : raw * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) }).replace(/ (%|h|s)(?= |$)/g, '\u00a0$1')
}

/** Couleurs de chaque rareté : cadre et étiquette. */
export const RARITY_LOOK: Record<Rarity, { frame: string; tag: string }> = {
  common: { frame: 'border-[#8a7258]', tag: 'bg-[#6b5842]' },
  rare: { frame: 'border-[#4f82b0]', tag: 'bg-[#34597e]' },
  epic: { frame: 'border-[#9a63b8]', tag: 'bg-[#6f3f8f]' },
  legendary: { frame: 'border-gold', tag: 'bg-[#a8641c]' },
}
