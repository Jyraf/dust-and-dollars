import { Sprite } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { figure } from '../../assets/street/figures'
import { near } from '../../assets/street/scene'
import { ALLIES } from '../../content/allies'
import { rescueReady } from '../../core/engine/allies'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { allyName } from '../shop/allyText'
import { at, standing } from './stage'

/** Palier visuel (25 exemplaires) à partir duquel un bâtiment attire un habitant. */
const FOLK_TIER = 2
/** Petits habitants, au pied des façades : bâtiment, pieds (x, y) et taille, en pixels de la scène. */
const FOLK = [
  { id: 'folkCowboy', building: 'saloon', x: 291, y: 189, h: 27 },
  { id: 'folkFarmer', building: 'ranch', x: 336, y: 196, h: 29 },
  { id: 'folkLady', building: 'bank', x: 158, y: 206, h: 33 },
  { id: 'folkTraveller', building: 'stagecoach', x: 384, y: 206, h: 33 },
  { id: 'folkShopper', building: 'generalStore', x: 64, y: 224, h: 39 },
] as const

/** Quelques petits habitants qui flânent, et l'avis d'enlèvement au bureau du shérif (GDD §14.3). `tiers` : la rue affichée. */
export function Townsfolk({ tiers }: { tiers: Record<string, number> }) {
  const taken = useGame((s) => ALLIES.find((ally) => rescueReady(s.game, ally.id)))
  const [x, y] = near('sheriff', -0.45, -1.7, 1.3)
  return (
    <>
      {FOLK.filter((f) => (tiers[f.building] ?? 0) >= FOLK_TIER).map((f, i) => (
        <div key={f.id} className="fx-stroll pointer-events-none absolute" style={{ ...standing(f.x, f.y, f.h, figure(f.id)), animationDelay: `${i * -2.3}s` }} aria-hidden>
          <span className="absolute bottom-[-2%] left-[18%] h-[7%] w-[64%] rounded-[50%] bg-[#3a1820]/45" />
          <PixelSprite canvas={figure(f.id)} className="relative w-full" />
        </div>
      ))}
      {taken && tiers.sheriff > 0 && (
        <button type="button" title={`${t('allies.kidnapped')} ${allyName(taken)}`} onClick={() => useUi.getState().setTab('allies')} className="pointer-events-auto absolute" style={at(x - 8, y - 23, 16)}>
          <Sprite id="deco.notice" className="fx-wiggle w-full" />
        </button>
      )}
    </>
  )
}
