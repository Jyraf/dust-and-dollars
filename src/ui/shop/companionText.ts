import type { CompanionDef } from '../../content/companions'
import { formatDecimal } from '../../core/numbers/format'
import { t } from '../../i18n'

/** Ceux dont la phrase change une fois mythiques. */
const REWORDED = ['armadillo', 'raccoon', 'rattlesnake', 'turtle', 'hen']

/** Ce que fait son talent, avec les valeurs de son étape (0 ordinaire, 1 mythique, puis les étoiles). */
export function companionTalent({ id, talent }: CompanionDef, stage = 0): string {
  const values: Record<string, string | number> = { ...talent } as never
  if (talent.type === 'buffDurationMult' || talent.type === 'eventFreqMult' || talent.type === 'shotMult') values.percent = (talent.value - 1) * 100
  if (talent.type === 'buildingCost') values.percent = (1 - talent.value) * 100
  if (talent.type === 'critEvery') values.percent = 100 / talent.value
  if (talent.type === 'treasure' || talent.type === 'forge') values.minutes = talent.everyMs / 60_000
  for (const key of Object.keys(values)) if (typeof values[key] === 'number') values[key] = formatDecimal(values[key] as number, 1)
  const text = t(`companions.${id}.${stage > 0 && REWORDED.includes(id) ? 'mythic' : 'talent'}`, values)
  // Le corbeau ne dit pas combien il rapporte : autant le préciser.
  return stage > 0 && talent.type === 'treasure' ? `${text} ${t('companions.richer', { value: formatDecimal(talent.bounties / 60, 1) })}` : text
}
