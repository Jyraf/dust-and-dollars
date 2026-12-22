import { useEffect, useRef } from 'react'
import { BillySprite, Sprite } from '../../assets/sprites'
import { BILLY_LAYERS, type BillyLayer } from '../../assets/sprites/billy'
import { equipmentLevel } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { recoil } from '../effects/motion'

/** Dusty Billy vu de dos, dessiné selon son équipement. */
export function Billy({ shots = 0 }: { /** Compteur de tirs : chaque changement joue le recul. */ shots?: number }) {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (shots > 0) recoil(body.current)
  }, [shots])
  const game = useGame((s) => s.game)
  const clickBilly = useGame((s) => s.clickBilly)
  const levels = Object.fromEntries(BILLY_LAYERS.map((layer) => [layer, equipmentLevel(game, layer)])) as Record<BillyLayer, number>
  return (
    <div className="relative">
      {/* Cliquer sur Billy tire, comme partout, et le chatouille en plus (succès secret). */}
      <div ref={body} className="pointer-events-auto relative origin-bottom active:scale-y-95" role="img" aria-label={t('billy.name')} onMouseDown={clickBilly}>
        <BillySprite key={Object.values(levels).join('')} levels={levels} className="fx-pop-in w-full" />
        {shots > 0 && levels.revolver > 0 && <div key={shots} className="fx-muzzle absolute left-[90%] top-[10%] w-[30%] -rotate-45" aria-hidden />}
      </div>
    </div>
  )
}

/** La monture de Billy, s'il en a une. */
export function Horse() {
  const level = useGame((s) => equipmentLevel(s.game, 'horse'))
  return level > 0 ? <Sprite key={level} id={`billy.horse.${level}`} className="fx-pop-in w-full" /> : null
}
