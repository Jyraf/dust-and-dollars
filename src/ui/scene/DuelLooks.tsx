import type { CSSProperties } from 'react'
import { getGaze } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import type { SkinId } from '../../content/skins'
import { FoeSprite } from './FoeSprite'
import { useGame } from '../../store/gameStore'
import { useBillyLevels } from './useBillyLevels'

const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` })

/** Yeux de Billy, dans sa tenue du moment. */
export function BillyEyes({ squint = false }: { squint?: boolean }) {
  const levels = useBillyLevels()
  const skin = useGame((s) => s.game.permanent.settings.skin) as SkinId | ''
  return <PixelSprite canvas={getGaze(levels, skin, squint)} className="w-full" />
}

/** Face-à-face des regards : Billy en haut, l'adversaire en bas (`<foe>.eyes` et `<foe>.squint`). Temps en ms depuis le début. */
export function DuelLooks({ foe, from, second, squint, answer, until }: { foe: string; from: number; second: number; squint: number; answer: number; until: number }) {
  const strip = 'fx-legend-look relative w-full overflow-hidden border-y-4 border-black [aspect-ratio:96/24]'
  return (
    <div className="fx-legend-shot absolute inset-0 flex flex-col justify-center gap-[2%] bg-black/70" style={{ ...delay(from), animationDuration: `${until - from}ms` }}>
      <div className={`${strip} [--from:-100%]`} style={delay(from)}>
        <BillyEyes />
        <div className="fx-legend-squint absolute inset-0" style={delay(answer)}><BillyEyes squint /></div>
      </div>
      <div className={`${strip} [--from:100%]`} style={delay(second)}>
        <FoeSprite id={`${foe}.eyes`} className="w-full" />
        <div className="fx-legend-squint absolute inset-0" style={delay(squint)}><FoeSprite id={`${foe}.squint`} className="w-full" /></div>
      </div>
    </div>
  )
}
