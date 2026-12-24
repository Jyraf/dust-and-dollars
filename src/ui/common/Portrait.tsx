import type { SkinId } from '../../content/skins'
import { getPortrait } from '../../assets/sprites'
import type { BillyLayer } from '../../assets/sprites/billy'
import { PixelSprite } from '../../assets/sprites/PixelSprite'

/** Photo de profil : Billy dans sa tenue du moment, sur un ciel du soir (GDD §9.8). */
export function Portrait({ levels, skin, className = '' }: { levels: Record<BillyLayer, number>; skin: SkinId | ''; className?: string }) {
  return (
    <span aria-hidden className={`block overflow-hidden rounded border-2 border-[#2a1614] bg-[linear-gradient(#5b8fb4,#f3c98a_70%,#d99a5a)] ${className}`}>
      <PixelSprite canvas={getPortrait(levels, skin)} className="block h-full w-full" />
    </span>
  )
}
