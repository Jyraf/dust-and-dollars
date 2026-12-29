import { Sprite } from '../../assets/sprites'
import { EQUIPMENT, EQUIPMENT_MAX_LEVEL, type EquipmentSlotDef } from '../../content/equipment'
import { DUEL } from '../../content/events'
import { equipmentVisibility, quoteEquipment } from '../../core/formulas/equipment'
import { formatDecimal, formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { useGame } from '../../store/gameStore'
import { HelperChip } from '../panels/Decrees'
import { ForgeCard } from './ForgeCard'
import { mythicText } from './mythicText'
import { useTutorialTarget } from '../tutorial/Tutorial'
import { forgeLock, forgeOpen, forgeReady } from '../../core/formulas/mythic'
import { critMultiplier, mythicLevel } from '../../core/formulas/modifiers'
import { WithTooltip } from '../common/WithTooltip'

/** Onglet Équipement (GDD §5) : un emplacement par ligne, achat du niveau suivant. */
export function EquipmentTab() {
  return (
    <div className="flex-1 overflow-y-auto p-2">
      <ForgeCard />
      <HelperChip id="tailor" className="mb-2" />
      {EQUIPMENT.map((def) => (
        <EquipmentRow key={def.id} def={def} />
      ))}
    </div>
  )
}

/** Emplacements utiles en duel de sauvetage, et niveau où leur bonus commence. */
const DUEL_NOTES: Record<string, number> = { vest: DUEL.vestShieldLevel, revolver: DUEL.revolverHitLevel }

/** Texte de l'effet d'un emplacement à un niveau donné. */
function effectText(def: EquipmentSlotDef, level: number, crit: number): string {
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
    return t('equipment.effects.critAdd', { value: Math.round(value * 100), crit })
  }
  if (value === 1) return t('equipment.effects.none')
  return t(`equipment.effects.${effect.type}`, { value: value < 100 ? formatDecimal(value) : formatNumber(value) })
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
  const game = useCalmGame()
  const buyEquipment = useGame((s) => s.buyEquipment)
  const forge = useGame((s) => s.forgeMythic)
  const pointed = useTutorialTarget('equipment') && def.id === EQUIPMENT[0].id
  const visibility = equipmentVisibility(game, def)
  if (visibility === 'hidden') return null

  const quote = quoteEquipment(game, def)
  const piece = mythicLevel(game, def.id), mythic = piece > 0
  const icon = `icon.${def.id}.${mythic ? EQUIPMENT_MAX_LEVEL + 1 : quote.level}`
  const crit = Math.round(critMultiplier(game) * 10) / 10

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
  // La Forge est pleine : ce bouton choisit la pièce (ou son étoile)
  const forging = maxed && forgeReady(game) && !forgeLock(game, def.id)
  const active = forging || quote.affordable
  const title = mythic ? t(`forge.pieces.${def.id}`) : t(`${def.i18nKey}.levels.${quote.level}`)

  const tip = (
    <>
      <div className="font-western font-bold">
        {t(`${def.i18nKey}.name`)} · {t('equipment.level', { level: quote.level })}
      </div>
      <div className="mb-1 text-xs italic text-accent">{title}</div>
      <div>{effectText(def, quote.level, crit)}</div>
      {mythic && <div className="font-bold">{mythicText(def.id, piece)}</div>}
      {!maxed && (
        <div className="mt-1 border-t border-line/30 pt-1">
          <div className="font-bold">{t('equipment.next', { name: t(`${def.i18nKey}.levels.${quote.nextLevel}`) })}</div>
          <div>{effectText(def, quote.nextLevel!, crit)}</div>
        </div>
      )}
      {forgeOpen(game) && (
        <div className="mt-1 border-t border-line/30 pt-1">
          <div className="font-bold">{mythic ? t('forge.nextStar') : t('forge.mythic', { name: t(`forge.pieces.${def.id}`) })}</div>
          <div>{mythicText(def.id, piece + 1)}</div>
        </div>
      )}
      {DUEL_NOTES[def.id] !== undefined && <div className="mt-1 border-t border-line/30 pt-1 text-xs">{t(`equipment.duel.${def.id}`, { level: DUEL_NOTES[def.id] })}</div>}
    </>
  )

  return (
    <WithTooltip tip={tip} touch="button">
      <button
        type="button"
        onClick={() => (forging ? forge(def.id) : buyEquipment(def.id))}
        disabled={!active}
        className={`mb-2 flex w-full items-center gap-3 ui-card rounded border-2 p-2 text-left shadow-[2px_2px_0_rgba(59,36,22,0.4)] transition ${
          forging
            ? 'fx-forge-pick border-line bg-surface hover:-translate-y-px active:translate-y-px'
            : quote.affordable
            ? 'border-line bg-surface hover:-translate-y-px hover:bg-highlight/60 active:translate-y-px'
            : maxed
              ? mythic ? 'fx-mythic cursor-default' : 'cursor-default border-gold bg-highlight/30'
              : 'cursor-not-allowed border-line/40 bg-surface/60 text-ink/60'
        } ${pointed ? 'fx-target' : ''}`}
      >
        <div className={`flex size-12 shrink-0 items-center justify-center rounded bg-shade/40 p-1 ${quote.level === 0 && def.id !== 'revolver' ? 'opacity-40 grayscale' : ''}`}>
          <Sprite id={icon} className="max-h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-western text-lg font-bold">{t(`${def.i18nKey}.name`)}</span>
            {mythic ? <span className="shrink-0 text-sm font-bold text-mythic" aria-label={t('forge.stars', { count: piece - 1 })}>{piece > 1 ? `★ ${piece - 1}` : '✦'}</span> : <LevelPips level={quote.level} />}
          </div>
          <div className="truncate text-xs italic text-accent">{title}</div>
          <div className="text-sm font-bold touch:pr-9">
            {maxed ? (
              <span className={forging || mythic ? 'block leading-tight text-mythic' : 'text-coin'}>{forging ? t(mythic ? 'forge.addStar' : 'forge.make') : mythic ? mythicText(def.id, piece) : t('equipment.maxed')}</span>
            ) : (
              <span className={quote.affordable ? 'text-good' : 'text-alert'}>{formatNumber(quote.cost!)} $</span>
            )}
            <span className="hidden text-xs font-normal touch:block">{forging ? mythicText(def.id, piece + 1) : mythic ? null : effectText(def, quote.nextLevel ?? quote.level, crit)}</span>
          </div>
        </div>
      </button>
    </WithTooltip>
  )
}
