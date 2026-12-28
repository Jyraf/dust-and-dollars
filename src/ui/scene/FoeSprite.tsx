import { getDouble, Sprite } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import type { SkinId } from '../../content/skins'
import { useGame } from '../../store/gameStore'
import { useBillyLevels } from './useBillyLevels'

const DOUBLE = 'legend.pacific'

/** Le dessin d'un adversaire. Ton double (GDD §9.11) porte ta tenue du moment. */
export function FoeSprite({ id, className }: { id: string; className?: string }) {
  return id.startsWith(DOUBLE) ? <Double part={id.slice(DOUBLE.length)} className={className} /> : <Sprite id={id} className={className} />
}

function Double({ part, className }: { part: string; className?: string }) {
  const levels = useBillyLevels()
  const skin = useGame((s) => s.game.permanent.settings.skin) as SkinId | ''
  return <PixelSprite canvas={getDouble(levels, skin, part)} className={className} />
}
