import { BUILDINGS_BY_ID } from '../../content/buildings'
import { LAW, type LawId } from '../../content/laws'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'

export const signatures = (count: number) => t('governor.signatures', { count, n: formatNumber(count) })

const PARAMS: Record<LawId, Record<string, string | number>> = {
  cleanHands: { mult: LAW.cleanHands.production },
  quickTrigger: { mult: LAW.quickTrigger.shots, less: 1 / LAW.quickTrigger.production },
  monopoly: { mult: LAW.monopoly.chosen, less: 1 / LAW.monopoly.others },
  curfew: { mult: LAW.curfew.golden, less: 1 / LAW.curfew.offline },
  duelLaw: { minutes: LAW.duelLaw.everyMs / 60_000, mult: LAW.duelLaw.gain, every: LAW.duelLaw.chestEvery, chests: LAW.duelLaw.chests },
  smallTowns: { less: 1 / LAW.smallTowns.cost, max: LAW.smallTowns.max },
}

/** Nom, avantage et défaut d'une loi, avec ses vraies valeurs. `title` précise le bâtiment de « Monopole ». */
export function lawText(id: LawId, monopoly = ''): { name: string; title: string; good: string; bad: string } {
  const name = t(`laws.${id}.name`), def = id === 'monopoly' ? BUILDINGS_BY_ID[monopoly] : undefined
  const building = def ? t(`${def.i18nKey}.name`) : t('laws.anyBuilding')
  return { name, title: def ? `${name} (${building})` : name, good: t(`laws.${id}.good`, { ...PARAMS[id], building }), bad: t(`laws.${id}.bad`, PARAMS[id]) }
}
