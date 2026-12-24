import { Sprite } from '../../assets/sprites'
import { EQUIPMENT, EQUIPMENT_MAX_LEVEL, type EquipmentSlotDef } from '../../content/equipment'
import { DUEL } from '../../content/events'
import { equipmentVisibility, quoteEquipment } from '../../core/formulas/equipment'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { WithTooltip } from '../common/WithTooltip'

/** Onglet Équipement (GDD §5) : un emplacement par ligne, achat du niveau suivant. */
export function EquipmentTab() {
  return (
    <div className="flex-1 overflow-y-auto p-2">
      {EQUIPMENT.map((def) => (
        <EquipmentRow key={def.id} def={def} />
      ))}
    </div>
  )
}

/** Emplacements utiles en duel de sauvetage, et niveau où leur bonus commence. */
const DUEL_NOTES: Record<string, number> = { vest: DUEL.vestShieldLevel, revolver: DUEL.revolverHitLevel }

/** Texte de l'effet d'un emplacement à un niveau donné. */
function effectText(def: EquipmentSlotDef, level: number): string {
  const effect = def.effect
  if (effect.type === 'offline') {
    return t('equipment.effects.offline', {
      rate: Math.round(effect.rate[level] * 100),
      hours: effect.capHours[level],
    })
  }
  const value = effect.values[level]
  if (effect.type === 'critAdd') {
    if (value === 0) return t('equipment.effects.none')
    return t('equipment.effects.critAdd', { value: Math.round(value * 100) })
  }
  if (value === 1) return t('equipment.effects.none')
  return t(`equipment.effects.${effect.type}`, { value: value < 100 ? value.toLocaleString('fr-FR') : formatNumber(value) })
}

function LevelPips({ level }: { level: number }) {
  return (
    <span className="flex gap-0.5" aria-label={t('equipment.level', { level })}>
      {Array.from({ length: EQUIPMENT_MAX_LEVEL }, (_, i) => (
        <span key={i} className={`size-2 rounded-sm border border-line/60 ${i < level ? 'bg-gold' : 'bg-surface'}`} />
      ))}
    </span>
  )
}

function EquipmentRow({ def }: { def: EquipmentSlotDef }) {
  const game = useGame((s) => s.game)
  const buyEquipment = useGame((s) => s.buyEquipment)
  const pointed = useTutorialTarget('equipment') && def.id === EQUIPMENT[0].id
  const visibility = equipmentVisibility(game, def)
  if (visibility === 'hidden') return null

  const quote = quoteEquipment(game, def)
  const icon = `icon.${def.id}.${quote.level}`

  if (visibility === 'silhouette') {
    return (
      <div className="mb-2 flex items-center gap-3 ui-card rounded border-2 border-dashed border-line/40 bg-ink/10 p-2 opacity-80">
        <div className="flex size-12 shrink-0 items-center justify-center brightness-0 opacity-40">
          <Sprite id={icon} className="max-h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-western font-bold text-ink/60">{t('shop.unknown')}</div>
          <div className="text-xs italic text-ink/60">{t('shop.unknownDescription')}</div>
        </div>
        <div className="text-sm font-bold text-ink/60">{formatNumber(quote.cost ?? def.costs[0])} $</div>
      </div>
    )
  }

  const maxed = quote.nextLevel === null

  const tip = (
    <>
      <div className="font-western font-bold">
        {t(`${def.i18nKey}.name`)} · {t('equipment.level', { level: quote.level })}
      </div>
      <div className="mb-1 text-xs italic text-accent">{t(`${def.i18nKey}.levels.${quote.level}`)}</div>
      <div>{effectText(def, quote.level)}</div>
      {!maxed && (
        <div className="mt-1 border-t border-line/30 pt-1">
          <div className="font-bold">{t('equipment.next', { name: t(`${def.i18nKey}.levels.${quote.nextLevel}`) })}</div>
          <div>{effectText(def, quote.nextLevel!)}</div>
        </div>
      )}
      {DUEL_NOTES[def.id] !== undefined && <div className="mt-1 border-t border-line/30 pt-1 text-xs">{t(`equipment.duel.${def.id}`, { level: DUEL_NOTES[def.id] })}</div>}
    </>
  )

  return (
    <WithTooltip tip={tip} touch="button">
      <button
        type="button"
        onClick={() => buyEquipment(def.id)}
        disabled={!quote.affordable}
        className={`mb-2 flex w-full items-center gap-3 ui-card rounded border-2 p-2 text-left shadow-[2px_2px_0_rgba(59,36,22,0.4)] transition ${
          quote.affordable
            ? 'border-line bg-surface hover:-translate-y-px hover:bg-highlight/60 active:translate-y-px'
            : maxed
              ? 'cursor-default border-gold bg-highlight/30'
              : 'cursor-not-allowed border-line/40 bg-surface/60 text-ink/60'
        } ${pointed ? 'fx-target' : ''}`}
      >
        <div className={`flex size-12 shrink-0 items-center justify-center rounded bg-shade/40 p-1 ${quote.level === 0 && def.id !== 'revolver' ? 'opacity-40 grayscale' : ''}`}>
          <Sprite id={icon} className="max-h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-western text-lg font-bold">{t(`${def.i18nKey}.name`)}</span>
            <LevelPips level={quote.level} />
          </div>
          <div className="truncate text-xs italic text-accent">{t(`${def.i18nKey}.levels.${quote.level}`)}</div>
          <div className="text-sm font-bold touch:pr-9">
            {maxed ? (
              <span className="text-coin">{t('equipment.maxed')}</span>
            ) : (
              <span className={quote.affordable ? 'text-good' : 'text-alert'}>{formatNumber(quote.cost!)} $</span>
            )}
            <span className="hidden text-xs font-normal touch:block">{effectText(def, quote.nextLevel ?? quote.level)}</span>
          </div>
        </div>
      </button>
    </WithTooltip>
  )
}
