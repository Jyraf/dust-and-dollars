import { BillySprite, Sprite } from '../../assets/sprites'
import { SKINS, type SkinDef } from '../../content/skins'
import { skinProgress, skinUnlocked, wornSkin } from '../../core/engine/skins'
import { formatNumber } from '../../core/numbers/format'
import { play } from '../../audio/sound'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { useBillyLevels } from '../scene/useBillyLevels'

/** Garde-robe (GDD §9.9) : les tenues de Billy, pour le style uniquement. */
export function WardrobePanel() {
  const all = useUi((s) => s.allSkins)
  const worn = useGame((s) => wornSkin(s.game, all))
  const count = useGame((s) => SKINS.filter((def) => skinUnlocked(s.game, def)).length)
  return (
    <div className="space-y-3 text-sm">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-bold text-accent">
        <span>{t('skins.intro')}</span>
        <span>{count} / {SKINS.length}</span>
      </p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-2">
        <Outfit worn={worn === ''} />
        {SKINS.map((def) => <Outfit key={def.id} def={def} worn={worn === def.id} />)}
      </ul>
    </div>
  )
}

function Outfit({ def, worn }: { def?: SkinDef; worn: boolean }) {
  const all = useUi((s) => s.allSkins)
  const open = useGame((s) => !def || all || skinUnlocked(s.game, def))
  // Un skin à médailles se montre avant l'achat : on sait pour quoi on se bat.
  const priced = !open && def?.condition === 'medals'
  const progress = useGame((s) => (def ? skinProgress(s.game, def) : 0))
  const update = useGame((s) => s.updateSettings)
  const levels = useBillyLevels()
  const id = def?.id ?? ''
  const key = def?.id ?? 'normal'
  return (
    <li>
      <button
        type="button"
        disabled={!open && !(priced && progress >= def.value)}
        aria-pressed={worn}
        onClick={() => {
          if (priced) useGame.getState().buySkin(id)
          update({ skin: id })
          play('equip')
        }}
        className={`ui-card relative flex h-full w-full flex-col items-center gap-1 rounded border-2 p-2 text-center ${worn ? 'border-gold' : 'border-line'} ${open ? 'bg-surface hover:brightness-105' : 'border-dashed bg-shade/30'}`}
      >
        <span className="flex h-40 items-end justify-center">
          {/* Même arme pour tous, pour que les silhouettes se comparent bien */}
          <BillySprite levels={{ ...levels, revolver: Math.min(2, levels.revolver) }} skin={id} className={`w-[4.6rem] ${open ? '' : priced ? 'opacity-80' : 'opacity-45 brightness-0'}`} />
        </span>
        <span className="font-western font-bold leading-tight">{open || priced ? t(`skins.${key}.name`) : '???'}</span>
        {open ? (
          <span className="text-[11px] italic leading-tight text-ink/70">« {t(`skins.${key}.description`)} »</span>
        ) : priced && progress >= def.value ? (
          <span className="ui-danger mt-auto flex items-center gap-1 rounded bg-wanted px-2 py-0.5 text-xs font-bold text-paper"><Sprite id="raid.medal" className="w-3.5" />{t('raid.exchange')} · {def.value}</span>
        ) : (
          <>
            <span className="text-xs leading-tight">{t(`skins.${key}.how`)}</span>
            <span className="mt-auto w-full pt-1">
              <span className="block h-1.5 overflow-hidden rounded-full border border-ink/50 bg-black/30"><span className="block h-full bg-gold" style={{ width: `${(100 * progress) / def!.value}%` }} /></span>
              <span className="text-[11px] font-bold">{formatNumber(progress)} / {formatNumber(def!.value)}</span>
            </span>
          </>
        )}
        {worn && <span className="absolute right-1 top-1 rounded bg-bar px-1 text-[10px] font-bold text-gold">{t('chests.wornTag')}</span>}
      </button>
    </li>
  )
}
