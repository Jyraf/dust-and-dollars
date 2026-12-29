import { townsEver } from '../../core/formulas/territory'
import { Sprite } from '../../assets/sprites'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { companionAt, COMPANION, COMPANION_MAX_LEVEL, COMPANIONS, type CompanionDef } from '../../content/companions'
import { canRide, companionBond, companionInterval, companionLevel, companionProgress, companionXp, hasCompanion } from '../../core/engine/companions'
import { companionSlots, companionSpeed, companionStage, isAway, workingCompanions } from '../../core/formulas/modifiers'
import { formatDecimal, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { useRodeo } from '../../store/rodeoStore'
import { companionTalent } from './companionText'

const seconds = (ms: number): string => formatDecimal(ms / 1000, 2)

/** Onglet Compagnons (GDD §6.7) : l'expérience, commune à tous, puis chaque animal. */
export function CompanionsTab() {
  const townsFounded = useGame((s) => townsEver(s.game))
  const two = useGame((s) => companionSlots(s.game) > 1)
  const active = useGame((s) => workingCompanions(s.game)[0])
  return (
    <div className="flex-1 overflow-y-auto p-2">
      {active && <Experience def={active} />}
      <p className="mb-2 text-xs italic text-ink/70">
        {t(townsFounded < COMPANION.fromTowns ? 'companions.intro' : two ? 'companions.hintTwo' : 'companions.hint')}
      </p>
      {active && <p className="mb-2 text-xs font-bold text-ink/80">{t('companions.bondHelp')}</p>}
      {COMPANIONS.map((def) => (
        <Row key={def.id} def={def} />
      ))}
    </div>
  )
}

function Experience({ def }: { def: CompanionDef }) {
  const game = useCalmGame()
  const level = companionLevel(game)
  const xp = companionXp(game)
  const pace = (at: number) => t('companions.pace', { seconds: seconds(companionInterval(def, at, false, companionSpeed(game))) })
  return (
    <section className="mb-3 ui-card rounded border-2 border-line bg-surface p-2 text-xs shadow-[2px_2px_0_rgba(59,36,22,0.4)]">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-western text-base font-bold">{t('companions.training')}</h3>
        <span className="shrink-0 font-bold text-ink/70">{t('companions.level', { level, max: COMPANION_MAX_LEVEL })}</span>
      </div>
      <p className="font-bold">{pace(level)}</p>
      {xp ? (
        <>
          <div className="mt-1 h-2.5 overflow-hidden rounded-sm border border-line bg-ink/20">
            <div className="h-full bg-gold transition-[width] duration-200" style={{ width: `${(xp.value / xp.goal) * 100}%` }} />
          </div>
          <p className="text-ink/70">{t('companions.xp', { value: formatNumber(xp.value), goal: formatNumber(xp.goal) })}</p>
          <p className="text-ink/70">{t('companions.next')} : {pace(level + 1)}</p>
          <p className="mt-1 italic text-ink/70">{t('companions.kept')}</p>
        </>
      ) : (
        <p className="text-ink/70">{t('companions.maxed')}</p>
      )}
    </section>
  )
}

function conditionText({ condition }: CompanionDef): string {
  if (condition.type === 'owned') return t('companions.conditions.owned', { count: condition.value, building: t(`${BUILDINGS_BY_ID[condition.buildingId].i18nKey}.name`) })
  // « Atteindre la 2e ville » : une ville fondée.
  if (condition.type === 'towns') return t('companions.conditions.towns', { n: condition.value + 1 })
  if (condition.type === 'station') return t('companions.conditions.station', { station: t(`line.stations.${condition.stationId}.name`) })
  return t(`companions.conditions.${condition.type}`, { value: formatNumber(condition.value) })
}

/** La complicité avec cet animal, puis le rodéo, puis ses étoiles (GDD §6.7). Rien tant qu'ils n'ont pas travaillé ensemble. */
function Bond({ id }: { id: string }) {
  const game = useCalmGame()
  const { value, goal } = companionBond(game, id)
  if (canRide(game, id)) return (
    <button type="button" onClick={() => useRodeo.getState().start(id)} className="ui-danger mt-1 w-full rounded bg-wanted py-1 font-western font-bold text-paper hover:brightness-110">{t('companions.ride')}</button>
  )
  if (value === 0) return null
  return (
    <div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-ink/20"><div className="h-full bg-wanted" style={{ width: `${(value / goal) * 100}%` }} /></div>
      <p className="text-ink/70">{t(companionStage(game, id) > 0 ? 'companions.nextStar' : 'companions.bond', { value: formatNumber(value), goal: formatNumber(goal) })}</p>
    </div>
  )
}

function Row({ def }: { def: CompanionDef }) {
  const game = useCalmGame()
  const select = useGame((s) => s.selectCompanion)
  const known = hasCompanion(game, def.id)
  const team = workingCompanions(game)
  const active = team.some((one) => one.id === def.id)
  // À deux, on peut en envoyer un se reposer ; le dernier au travail reste.
  const canRest = active && team.length > 1
  const { value, goal } = companionProgress(game, def), away = isAway(game, def.id)
  const stage = companionStage(game, def.id), worn = companionAt(def.id, stage)!
  return (
    <article className={`mb-2 flex gap-2 ui-card rounded border-2 p-2 ${active ? 'border-gold bg-surface shadow-[2px_2px_0_rgba(59,36,22,0.4)]' : known ? 'border-line bg-surface' : 'border-dashed border-line/40 bg-ink/10'}`}>
      {!known && def.secret ? (
        <div className="flex w-14 shrink-0 items-center justify-center font-western text-4xl text-ink/40">?</div>
      ) : (
      <div className={`flex w-14 shrink-0 justify-center self-center ${known ? '' : 'opacity-40 brightness-0'}`}>
        <Sprite id={`companion.${def.id}${stage > 0 ? '.mythic' : ''}`} className={def.id === 'giraffe' ? 'w-10' : 'w-full'} />
      </div>
      )}
      <div className="min-w-0 flex-1 text-xs">
        <h4 className="font-western text-base font-bold leading-tight">{t(known ? `companions.${def.id}.name` : 'companions.unknown')}</h4>
        {known ? (
          <>
            {stage > 0 && (
              <p className="my-0.5 flex flex-wrap items-center gap-x-2">
                <span className="rounded bg-bar px-1.5 font-western text-[11px] font-bold tracking-wide text-gold">{t('companions.mythicBadge')}{stage > 1 && ` ★${stage - 1}`}</span>
                <span className="font-western text-accent">{t(`companions.${def.id}.title`)}</span>
              </p>
            )}
            {stage === 0 && <p className="italic text-accent">{t(`companions.${def.id}.description`)}</p>}
            <p className="font-bold">{companionTalent(worn, stage)}</p>
            <Bond id={def.id} />
            <button
              type="button"
              disabled={away || (active && !canRest)}
              onClick={() => select(def.id)}
              className={`mt-1 w-full rounded py-0.5 font-western font-bold ${active ? 'bg-gold text-wood' : 'bg-bar text-gold hover:brightness-110 disabled:opacity-60'}`}
            >
              {t(away ? 'companions.away' : canRest ? 'companions.rest' : active ? 'companions.working' : 'companions.choose')}
            </button>
          </>
        ) : def.secret ? (
          <p className="italic text-ink/70">{t(`companions.${def.id}.hint`)}</p>
        ) : (
          <>
            <p className="text-ink/70">{conditionText(def)}</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-ink/20">
              <div className="h-full bg-sienna" style={{ width: `${(value / goal) * 100}%` }} />
            </div>
            <p className="text-ink/70">{formatNumber(value)} / {formatNumber(goal)}</p>
          </>
        )}
      </div>
    </article>
  )
}
