import { BUILDINGS } from './buildings'

/**
 * Alliés otages (GDD §6) : jamais achetés, chaque niveau se gagne par un duel de sauvetage.
 * Les niveaux sont permanents. `values[n]` est l'effet total au niveau n (0 = pas encore sauvé).
 */
export const ALLY_MAX_LEVEL = 5

export type AllyEffect =
  | { type: 'buildingMult'; buildingId: string; values: readonly number[] }
  | { type: 'fameMult' | 'critAdd' | 'prodMult' | 'bountyMult'; values: readonly number[] }

/**
 * Compteur surveillé ; un enlèvement survient quand il atteint `thresholds[niveau actuel]`.
 * Bâtiments : ceux de la ville actuelle. Bandits, critiques, duels : comptés depuis le dernier sauvetage.
 */
export type AllyCondition = { type: 'owned'; buildingId: string } | { type: 'kills' | 'crits' | 'totalBuildings' | 'bossDuels' }

export interface AllyDef {
  id: string
  condition: AllyCondition
  thresholds: readonly number[]
  effect: AllyEffect
  /** Gare qui ouvre son bâtiment (GDD §6.4) : avant elle, personne ne sait qu'il existe, et il ne compte pas pour le mur complet. */
  station?: string
  /** Clés `${i18nKey}.name`, `.description`, `.kidnapper`, `.story`, `.thanks`. */
  i18nKey: string
}

const BUILDING_ALLY_IDS: Record<string, string> = {
  prospector: 'papyPepite',
  ranch: 'rosieLasso',
  saloon: 'luckyLou',
  undertaker: 'mortimerLapelle',
  goldMine: 'dynamiteDan',
  generalStore: 'mabelBricABrac',
  stagecoach: 'hankSansFrein',
  bank: 'ebenezerGrosSous',
  sheriff: 'gedeonBourde',
  railroad: 'baronVapeur',
  telegraph: 'dollyPointBarre',
  dynamite: 'eusebeBoum',
  roads: 'gretaGravier',
}

const globalAlly = (
  id: string,
  condition: AllyCondition,
  thresholds: readonly number[],
  type: 'fameMult' | 'critAdd' | 'prodMult' | 'bountyMult',
  values: readonly number[],
): AllyDef => ({ id, condition, thresholds, effect: { type, values }, i18nKey: `allies.${id}` })

export const ALLIES: readonly AllyDef[] = [
  ...BUILDINGS.filter((b) => BUILDING_ALLY_IDS[b.id]).map((b): AllyDef => {
    const id = BUILDING_ALLY_IDS[b.id]
    return {
      id,
      condition: { type: 'owned', buildingId: b.id },
      // Les bâtiments de la Ligne coûtent plus cher, et leur production tient déjà compte d'un allié : tout est plus doux.
      thresholds: b.station ? [20, 35, 50, 65, 80] : [40, 60, 80, 100, 125],
      effect: { type: 'buildingMult', buildingId: b.id, values: b.station ? [1, 1.3, 1.7, 2.2, 3, 4] : [1, 2, 4, 8, 16, 32] },
      station: b.station,
      i18nKey: `allies.${id}`,
    }
  }),
  globalAlly('gunsmith', { type: 'kills' }, [12_500, 15_000, 22_500, 35_000, 50_000], 'fameMult', [1, 1.8, 2.8, 5, 8, 14]),
  globalAlly('sharpshooter', { type: 'crits' }, [500, 1_500, 4_000, 8_000, 15_000], 'critAdd', [0, 0.02, 0.04, 0.06, 0.08, 0.1]),
  globalAlly('mayor', { type: 'totalBuildings' }, [250, 500, 800, 1_200, 2_000], 'prodMult', [1, 1.25, 1.5, 2, 3, 5]),
  globalAlly('bountyHunter', { type: 'bossDuels' }, [2, 3, 4, 5, 6], 'bountyMult', [1, 1.5, 2, 3, 5, 8]),
]

export const ALLIES_BY_ID: Record<string, AllyDef> = Object.fromEntries(ALLIES.map((a) => [a.id, a]))
