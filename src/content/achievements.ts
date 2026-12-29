import { hasDecree, territoriesLeft, townsEver } from '../core/formulas/territory'
import { Decimal } from '../core/numbers/decimal'
import type { GameState } from '../core/state/types'
import { BANDIT_TYPES } from './bandits'
import { BUILDINGS } from './buildings'
import { EQUIPMENT, EQUIPMENT_MAX_LEVEL } from './equipment'
import { MYTHICS } from './mythic'
import { ALLIES } from './allies'
import { DECREES, LAWS } from './laws'
import { MYTHIC_STAGE } from './mythicAllies'

/**
 * Succès (GDD §8). Chaque succès obtenu donne +1 % de production.
 * Les séries répétitives sont générées ; les textes sont dans i18n/fr.ts (`achievements.*`).
 * Les catégories duels, sauvetages, villes et événements lisent des compteurs alimentés aux étapes 5 à 7.
 */
export type AchievementCategory =
  | 'kills'
  | 'crits'
  | 'clicks'
  | 'owned'
  | 'town'
  | 'earned'
  | 'banditLevel'
  | 'duels'
  | 'rescues'
  | 'towns'
  | 'governor'
  | 'events'
  | 'equipment'
  | 'secret'

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = [
  'kills', 'crits', 'clicks', 'banditLevel', 'owned', 'town', 'earned', 'equipment',
  'events', 'duels', 'rescues', 'towns', 'governor', 'secret',
]

export interface AchievementText {
  key: string
  /** Paramètres bruts ; `amount` est formaté par l'interface (nombre de jeu). */
  params?: Record<string, string | number>
  amount?: number | Decimal
}

export interface AchievementDef {
  id: string
  category: AchievementCategory
  name: AchievementText
  description: AchievementText
  condition: (state: GameState) => boolean
  /** Affiché « ??? » tant qu'il n'est pas obtenu. */
  secret?: boolean
}

const series = (
  category: AchievementCategory,
  thresholds: readonly number[],
  value: (s: GameState) => number,
  descriptionKey = `achievements.desc.${category}`,
  ids: readonly number[] = thresholds,
): AchievementDef[] =>
  thresholds.map((n, i) => ({
    id: `${category}-${ids[i]}`,
    category,
    name: { key: `achievements.names.${category}.${i}` },
    description: { key: descriptionKey, amount: n },
    condition: (s) => value(s) >= n,
  }))

const totalBuildings = (s: GameState) => Object.values(s.run.buildings).reduce((a, b) => a + b, 0)

const isMythic = (s: GameState, id: string) => (s.permanent.allies[id]?.mythic ?? 0) >= MYTHIC_STAGE.free

/** Paliers de dollars gagnés dans une ville : 10^3, chaque nom d'échelle (10^6 → 10^60), puis aa, ba, ca. */
const EARNED_EXPONENTS = [3, ...Array.from({ length: 19 }, (_, i) => 6 + 3 * i), 63, 141, 219]

/** Niveaux de bandit visés : début des types 2 à 5, puis ★5, ★10, ★25. */
const lastType = BANDIT_TYPES[BANDIT_TYPES.length - 1].fromLevel
const BANDIT_LEVELS = [...BANDIT_TYPES.slice(1).map((t) => t.fromLevel), lastType + 5, lastType + 10, lastType + 25]

const OWNED_THRESHOLDS = [1, 10, 40, 100, 200]

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // Un tir = un bandit : seuils relevés en v1.12, identifiants d'origine gardés pour ne pas perdre les succès obtenus.
  ...series('kills', [1, 250, 5_000, 15_000, 50_000, 250_000, 2.5e6], (s) => s.permanent.stats.kills, undefined, [1, 100, 1_000, 2_500, 10_000, 100_000, 1e6]),
  ...series('crits', [10, 100, 500, 10_000, 100_000], (s) => s.permanent.stats.crits),
  ...series('clicks', [100, 1_000, 10_000, 100_000, 1e6], (s) => s.permanent.stats.clicks),

  ...BANDIT_LEVELS.map((level, i): AchievementDef => ({
    id: `banditLevel-${level}`,
    category: 'banditLevel',
    name: { key: `achievements.names.banditLevel.${i}` },
    description:
      i < BANDIT_TYPES.length - 1
        ? { key: 'achievements.desc.banditType', params: { type: `bandits.${BANDIT_TYPES[i + 1].id}.name` } }
        : { key: 'achievements.desc.banditStars', params: { stars: level - lastType } },
    condition: (s) => s.permanent.stats.maxBanditLevel >= level,
  })),

  ...BUILDINGS.flatMap((def) =>
    OWNED_THRESHOLDS.map((n, i): AchievementDef => ({
      id: `owned-${def.id}-${n}`,
      category: 'owned',
      name: { key: `achievements.names.owned.${def.id}.${i}` },
      description: { key: 'achievements.desc.owned', amount: n, params: { building: `${def.i18nKey}.name` } },
      condition: (s) => (s.run.buildings[def.id] ?? 0) >= n,
    })),
  ),
  ...series('town', [50, 100, 250, 500, 1_000, 2_000], totalBuildings),

  ...EARNED_EXPONENTS.map((exp, i): AchievementDef => ({
    id: `earned-${exp}`,
    category: 'earned',
    name: { key: `achievements.names.earned.${i}` },
    description: { key: 'achievements.desc.earned', amount: new Decimal(`1e${exp}`) },
    condition: (s) => s.run.stats.earned.exponent >= exp,
  })),

  {
    id: 'equipment-one',
    category: 'equipment',
    name: { key: 'achievements.names.equipment.0' },
    description: { key: 'achievements.desc.equipmentOne' },
    condition: (s) => EQUIPMENT.some((e) => (s.run.equipment[e.id] ?? 0) >= EQUIPMENT_MAX_LEVEL),
  },
  {
    id: 'equipment-all',
    category: 'equipment',
    name: { key: 'achievements.names.equipment.1' },
    description: { key: 'achievements.desc.equipmentAll' },
    condition: (s) => EQUIPMENT.every((e) => (s.run.equipment[e.id] ?? 0) >= EQUIPMENT_MAX_LEVEL),
  },
  {
    id: 'mythic-one',
    category: 'equipment',
    name: { key: 'achievements.names.equipment.2' },
    description: { key: 'achievements.desc.mythicOne' },
    condition: (s) => MYTHICS.some((m) => (s.permanent.mythics[m.id] ?? 0) > 0),
  },
  {
    id: 'mythic-all',
    category: 'equipment',
    name: { key: 'achievements.names.equipment.3' },
    description: { key: 'achievements.desc.mythicAll' },
    condition: (s) => MYTHICS.every((m) => (s.permanent.mythics[m.id] ?? 0) > 0),
  },

  ...series('events', [1, 50, 500], (s) => s.permanent.stats.eventsCaught),
  ...[1, 100].map((n, i): AchievementDef => ({
    id: `tumbleweeds-${n}`,
    category: 'events',
    name: { key: `achievements.names.tumbleweeds.${i}` },
    description: { key: 'achievements.desc.tumbleweeds', amount: n },
    condition: (s) => s.permanent.stats.tumbleweedsCaught >= n,
  })),

  ...series('duels', [1, 3, 10, 50, 100], (s) => s.permanent.stats.duelsWon),
  {
    id: 'duels-falseStart',
    category: 'duels',
    name: { key: 'achievements.names.duelsFalseStart' },
    description: { key: 'achievements.desc.duelsFalseStart' },
    condition: (s) => s.permanent.stats.duelsFalseStarts >= 1,
  },

  ...series('rescues', [1, 10, 25, 50, 70], (s) => s.permanent.stats.rescues),
  {
    id: 'rescues-flawless',
    category: 'rescues',
    name: { key: 'achievements.names.rescuesFlawless' },
    description: { key: 'achievements.desc.rescuesFlawless' },
    condition: (s) => s.permanent.stats.flawlessRescues >= 1,
  },
  {
    id: 'mythicAlly-one',
    category: 'rescues',
    name: { key: 'achievements.names.mythicAlly.0' },
    description: { key: 'achievements.desc.mythicAllyOne' },
    condition: (s) => ALLIES.some((a) => isMythic(s, a.id)),
  },
  {
    id: 'mythicAlly-all',
    category: 'rescues',
    name: { key: 'achievements.names.mythicAlly.1' },
    description: { key: 'achievements.desc.mythicAllyAll' },
    condition: (s) => ALLIES.every((a) => isMythic(s, a.id)),
  },

  ...series('towns', [1, 5, 10, 25, 50, 100], townsEver),

  ...[1, 3, 10].map((n, i): AchievementDef => ({
    id: `territories-${n}`,
    category: 'governor',
    name: { key: `achievements.names.territories.${i}` },
    description: { key: 'achievements.desc.territories', amount: n },
    condition: (s) => territoriesLeft(s) >= n,
  })),
  {
    id: 'governor-laws',
    category: 'governor',
    name: { key: 'achievements.names.governor.0' },
    description: { key: 'achievements.desc.allLaws' },
    condition: (s) => LAWS.every(({ id }) => s.layer1.laws.includes(id) || s.permanent.governor.archive.some((r) => r.laws.includes(id))),
  },
  {
    id: 'governor-decrees',
    category: 'governor',
    name: { key: 'achievements.names.governor.1' },
    description: { key: 'achievements.desc.allDecrees' },
    condition: (s) => DECREES.every(({ id }) => hasDecree(s, id)),
  },

  {
    id: 'secret-tickle',
    category: 'secret',
    secret: true,
    name: { key: 'achievements.names.secret.0' },
    description: { key: 'achievements.desc.secretTickle' },
    condition: (s) => s.permanent.stats.billyClicks >= 50,
  },
  {
    id: 'secret-debug',
    category: 'secret',
    secret: true,
    name: { key: 'achievements.names.secret.1' },
    description: { key: 'achievements.desc.secretDebug' },
    condition: (s) => s.permanent.stats.debugOpened >= 1,
  },
  {
    id: 'secret-idle',
    category: 'secret',
    secret: true,
    name: { key: 'achievements.names.secret.2' },
    description: { key: 'achievements.desc.secretIdle' },
    condition: (s) => s.run.stats.msSinceLastClick >= 3_600_000,
  },
]

export const ACHIEVEMENTS_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]))
