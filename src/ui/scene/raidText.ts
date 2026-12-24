import { BOSSES } from '../../content/bosses'
import { RAID_STAGES, raidChief, raidEnemy, STAGES } from '../../content/raid'
import { t } from '../../i18n'
import type { Raid } from '../../sync/raid'

/** Le chef qui commande l'ennemi de ce siège. */
export const chiefOf = (raid: Raid): string => BOSSES[raidChief(raid.id, BOSSES.length)].id
export const enemyName = (raid: Raid): string => t(`raid.${raidEnemy(raid.number)}.name`)
/** « Palissade », ou le nom du chef à la dernière étape. */
export function stageName(raid: Raid, stage = raid.stage): string {
  const last = Math.min(stage, STAGES - 1), enemy = raidEnemy(raid.number)
  return last === STAGES - 1 ? t(`bosses.${chiefOf(raid)}.name`) : t(`raid.stages.${enemy}.${RAID_STAGES[enemy][last]}`)
}
/** Jamais 0 % tant que l'étape tient. */
export const percentLeft = (raid: Raid): number => Math.ceil((100 * raid.left) / raid.hp)
