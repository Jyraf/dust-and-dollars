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
        <span key={i} className={`size-2 rounded-sm border border-wood/60 ${i < level ? 'bg-gold' : 'bg-paper'}`} />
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
      <div className="mb-2 flex items-center gap-3 rounded border-2 border-dashed border-wood/40 bg-wood/10 p-2 opacity-80">
        <div className="flex size-12 shrink-0 items-center justify-center brightness-0 opacity-40">
          <Sprite id={icon} className="max-h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-western font-bold text-wood/60">{t('shop.unknown')}</div>
          <div className="text-xs italic text-wood/60">{t('shop.unknownDescription')}</div>
        </div>
        <div className="text-sm font-bold text-wood/60">{formatNumber(def.costs[0])} $</div>
      </div>
    )
  }

  const maxed = quote.nextLevel === null

  const tip = (
    <>
      <div className="font-western font-bold">
        {t(`${def.i18nKey}.name`)} · {t('equipment.level', { level: quote.level })}
      </div>
      <div className="mb-1 text-xs italic text-burnt">{t(`${def.i18nKey}.levels.${quote.level}`)}</div>
      <div>{effectText(def, quote.level)}</div>
      {!maxed && (
        <div className="mt-1 border-t border-wood/30 pt-1">
          <div className="font-bold">{t('equipment.next', { name: t(`${def.i18nKey}.levels.${quote.nextLevel}`) })}</div>
          <div>{effectText(def, quote.nextLevel!)}</div>
        </div>
      )}
      {DUEL_NOTES[def.id] !== undefined && <div className="mt-1 border-t border-wood/30 pt-1 text-xs">{t(`equipment.duel.${def.id}`, { level: DUEL_NOTES[def.id] })}</div>}
    </>
  )

  return (
    <WithTooltip tip={tip}>
      <button
        type="button"
        onClick={() => buyEquipment(def.id)}
        disabled={!quote.affordable}
        className={`mb-2 flex w-full items-center gap-3 rounded border-2 p-2 text-left shadow-[2px_2px_0_rgba(59,36,22,0.4)] transition ${
          quote.affordable
            ? 'border-wood bg-paper hover:-translate-y-px hover:bg-sun/60 active:translate-y-px'
            : maxed
              ? 'cursor-default border-gold bg-sun/30'
              : 'cursor-not-allowed border-wood/40 bg-paper/60 text-wood/60'
        } ${pointed ? 'fx-target' : ''}`}
      >
        <div className={`flex size-12 shrink-0 items-center justify-center rounded bg-sepia/40 p-1 ${quote.level === 0 ? 'opacity-40 grayscale' : ''}`}>
          <Sprite id={icon} className="max-h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-western text-lg font-bold">{t(`${def.i18nKey}.name`)}</span>
            <LevelPips level={quote.level} />
          </div>
          <div className="truncate text-xs italic text-burnt">{t(`${def.i18nKey}.levels.${quote.level}`)}</div>
          <div className="text-sm font-bold">
            {maxed ? (
              <span className="text-[#8a6a10]">{t('equipment.maxed')}</span>
            ) : (
              <span className={quote.affordable ? 'text-[#4f7a3a]' : 'text-wanted'}>{formatNumber(quote.cost!)} $</span>
            )}
          </div>
        </div>
      </button>
    </WithTooltip>
  )
}
