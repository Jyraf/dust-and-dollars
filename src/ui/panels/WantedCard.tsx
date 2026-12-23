import { useEffect, useMemo, useRef, useState } from 'react'
import { BILLY_LAYERS, type BillyLayer } from '../../assets/sprites/billy'
import { BUILDINGS } from '../../content/buildings'
import { cleanOutlawName, OUTLAW_NAME_MAX, wantedCard } from '../../core/engine/wantedCard'
import { wornSkin } from '../../core/engine/skins'
import { visualTier } from '../../core/formulas/buildings'
import { equipmentLevel } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { download, slug } from '../saveFile'
import { renderStreet } from '../scene/useStreet'
import { drawWanted, type WantedArt } from './wantedImage'

const BUTTON = 'ui-chip rounded border border-line bg-surface px-3 py-1 font-bold hover:bg-shade/50 disabled:cursor-not-allowed disabled:opacity-40'
/** Partager une image n'existe que sur certains appareils, surtout les téléphones. */
const canShare = () => typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })

/** Carte WANTED à envoyer aux amis (GDD §9.7). La partie est photographiée à l'ouverture. */
export function WantedCard({ onBack }: { onBack: () => void }) {
  const [game] = useState(() => useGame.getState().game)
  const name = useGame((s) => s.game.permanent.settings.outlawName)
  const update = useGame((s) => s.updateSettings)
  const holder = useRef<HTMLDivElement>(null)
  const [art, setArt] = useState<WantedArt | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    const tiers = Object.fromEntries(BUILDINGS.map((def) => [def.id, visualTier(game.run.buildings[def.id] ?? 0)]))
    const levels = Object.fromEntries(BILLY_LAYERS.map((l) => [l, equipmentLevel(game, l)])) as Record<BillyLayer, number>
    void renderStreet({ tiers, mood: game.layer1.townsFounded }).then((pixels) => {
      if (alive) setArt({ pixels, levels, skin: wornSkin(game, useUi.getState().allSkins), horse: equipmentLevel(game, 'horse'), railTier: tiers.railroad ?? 0 })
    })
    return () => {
      alive = false
    }
  }, [game])

  const image = useMemo(() => (art ? drawWanted({ ...wantedCard(game), name: name.trim() }, art) : null), [game, art, name])
  useEffect(() => {
    if (!image) return
    image.className = 'mx-auto block max-h-[58vh] max-w-full'
    image.setAttribute('role', 'img')
    image.setAttribute('aria-label', t('wanted.title'))
    holder.current?.replaceChildren(image)
  }, [image])

  const file = `wanted-${slug(name) || 'dusty-billy'}.png`
  const blob = () => new Promise<Blob>((resolve, reject) => image!.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/png'))
  const act = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action()
      setMessage(t(done))
    } catch (error) {
      // Fermer la fenêtre de partage n'est pas une erreur.
      setMessage(error instanceof DOMException && error.name === 'AbortError' ? '' : t('wanted.failed'))
    }
  }

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BUTTON} onClick={onBack}>← {t('wall.title')}</button>
        <label className="flex min-w-0 flex-1 items-center gap-2 max-sm:basis-full">
          <span className="shrink-0">{t('wanted.nameLabel')}</span>
          <input value={name} maxLength={OUTLAW_NAME_MAX} placeholder={t('billy.name')} onChange={(e) => update({ outlawName: cleanOutlawName(e.target.value) })} className="w-full min-w-24 max-w-64 select-text rounded border border-line bg-surface px-2 py-1" />
        </label>
      </div>
      <div ref={holder} className="min-h-40" />
      {!image && <p className="text-center italic">{t('wanted.drawing')}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {canShare() && (
          <button type="button" className={BUTTON} disabled={!image} onClick={() => void act(async () => navigator.share({ files: [new File([await blob()], file, { type: 'image/png' })] }), 'wanted.shared')}>
            {t('wanted.share')}
          </button>
        )}
        {/* L'image est passée sous forme de promesse : Safari l'exige pour accepter la copie. */}
        <button type="button" className={BUTTON} disabled={!image} onClick={() => void act(() => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]), 'wanted.copied')}>
          {t('wanted.copy')}
        </button>
        <button type="button" className={BUTTON} disabled={!image} onClick={() => void act(async () => download(await blob(), file), 'wanted.downloaded')}>
          {t('wanted.download')}
        </button>
      </div>
      <p className="min-h-5 text-center text-xs font-bold text-good" role="status">{message}</p>
    </div>
  )
}
