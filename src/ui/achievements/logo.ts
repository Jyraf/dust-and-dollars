import { ALLIES } from '../../content/allies'
import { ACHIEVEMENTS, type AchievementDef } from '../../content/achievements'
import { BANDIT_TYPES } from '../../content/bandits'
import { BUILDINGS } from '../../content/buildings'
import { EQUIPMENT } from '../../content/equipment'
import { LAWS } from '../../content/laws'
import { Decimal } from '../../core/numbers/decimal'
import { formatNumber, THIN_SPACE } from '../../core/numbers/format'
import { visualTier } from '../../core/formulas/buildings'
import { t } from '../../i18n'

/** Logo d'un succès : un dessin du registre ou la maquette d'un bâtiment, et le palier à atteindre en dessous. */
export interface AchievementLogo {
  sprite?: string
  building?: { id: string; tier: number }
  label: string
}

/** Palier abrégé : « 250 », « 5 k », « 2,5 M », « 1 Md ». */
function short(amount: number | Decimal): string {
  const n = new Decimal(amount)
  return n.gte(1000) && n.lt(1e6) ? `${formatNumber(n.div(1000))}${THIN_SPACE}k` : formatNumber(n, 'short')
}

const SPRITES: Partial<Record<AchievementDef['category'], string>> = {
  kills: 'badge.skull', crits: 'badge.target', clicks: 'icon.revolver.1', town: 'badge.houses',
  events: 'event.goldenCoach', duels: 'badge.duel', rescues: 'ally.luckyLou.tied', towns: 'badge.sign', governor: 'event.trainHeist',
}
/** Succès uniques : leur dessin, et un mot au lieu d'un nombre. */
const SINGLE: Record<string, () => AchievementLogo> = {
  'equipment-one': () => ({ sprite: 'icon.hat.5', label: `1${THIN_SPACE}max` }),
  'equipment-all': () => ({ sprite: 'icon.vest.5', label: `${EQUIPMENT.length}${THIN_SPACE}max` }),
  'mythic-one': () => ({ sprite: 'icon.hat.6', label: '1' }),
  'mythic-all': () => ({ sprite: 'icon.vest.6', label: `${EQUIPMENT.length}` }),
  'duels-falseStart': () => ({ sprite: 'badge.tooSoon', label: t('achievements.badge.tooSoon') }),
  'rescues-flawless': () => ({ sprite: 'ally.luckyLou', label: t('achievements.badge.flawless') }),
  'mythicAlly-one': () => ({ sprite: 'ally.papyPepite.mythic', label: '1' }),
  'mythicAlly-all': () => ({ sprite: 'ally.rosieLasso.mythic', label: String(ALLIES.length) }),
  'governor-laws': () => ({ sprite: 'ui.decree', label: `${LAWS.length}` }),
  'governor-decrees': () => ({ sprite: 'ui.decree', label: t('achievements.badge.signed') }),
  'secret-tickle': () => ({ sprite: 'badge.feather', label: '' }),
  'secret-debug': () => ({ sprite: 'badge.bug', label: '' }),
  'secret-idle': () => ({ sprite: 'badge.sleep', label: '' }),
}
const LEVELS = ACHIEVEMENTS.filter((a) => a.category === 'banditLevel')

export function achievementLogo(def: AchievementDef): AchievementLogo {
  const single = SINGLE[def.id]
  if (single) return single()
  const amount = def.description.amount ?? 0, label = short(amount)
  if (def.category === 'banditLevel') {
    const type = BANDIT_TYPES[Math.min(BANDIT_TYPES.length - 1, LEVELS.indexOf(def) + 1)]!, stars = def.description.params?.stars
    return { sprite: `badge.${type.id}`, label: stars ? `★${stars}` : '' }
  }
  if (def.category === 'owned') {
    const building = BUILDINGS.find((b) => def.id.startsWith(`owned-${b.id}-`))!
    return { building: { id: building.id, tier: Math.max(1, Math.min(5, visualTier(Number(amount)))) }, label }
  }
  if (def.category === 'earned') {
    const { exponent } = new Decimal(amount)
    return { sprite: exponent < 9 ? 'badge.coins' : exponent < 30 ? 'badge.bag' : 'badge.chest', label }
  }
  return { sprite: def.id.startsWith('tumbleweeds') ? 'fx.tumbleweed' : SPRITES[def.category], label }
}
