import { getSprite, Sprite } from '../../assets/sprites'
import { BuildingModel } from '../shop/BuildingModel'
import type { AchievementLogo } from './logo'

/** Dessin d'un logo, tenu dans une case de 44 × 36 quelle que soit sa forme. */
export function LogoArt({ logo }: { logo: AchievementLogo }) {
  if (logo.building) return <BuildingModel {...logo.building} className="w-11" />
  if (!logo.sprite) return null
  const { width, height } = getSprite(logo.sprite)
  return <span className="block" style={{ width: Math.min(44, (36 * width) / height) }}><Sprite id={logo.sprite} className="w-full" /></span>
}
