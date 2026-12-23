import { useEffect, useRef } from 'react'
import { BillySprite, getBilly, Sprite } from '../../assets/sprites'
import { BILLY_LAYERS, BILLY_WIDTH, type BillyLayer } from '../../assets/sprites/billy'
import { equipmentLevel } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { recoil } from '../effects/motion'

/** Place de la flamme, au bout du canon de chaque arme : pistolet rouillé, colts, canon scié, Winchester. */
const MUZZLES = ['left-[88%] top-[8%]', 'left-[90%] top-[4%]', 'left-[90%] top-[4%]', 'left-[111%] top-[22%]', 'left-[132%] top-[4%]', 'left-[132%] top-[4%]']

/** Dusty Billy de trois quarts dos, dessiné selon son équipement. */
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
        {/* Le canon des fusils dépasse à droite, sans décaler Billy. */}
        <div key={Object.values(levels).join('')} className="fx-pop-in" style={{ width: `${(100 * getBilly(levels).width) / BILLY_WIDTH}%` }}><BillySprite levels={levels} className="w-full" /></div>
        {shots > 0 && <div key={shots} className={`fx-muzzle absolute w-[30%] -rotate-45 ${MUZZLES[levels.revolver]}`} aria-hidden />}
      </div>
    </div>
  )
}

/** La monture de Billy, s'il en a une. */
export function Horse() {
  const level = useGame((s) => equipmentLevel(s.game, 'horse'))
  return level > 0 ? <Sprite key={level} id={`billy.horse.${level}`} className="fx-pop-in w-full" /> : null
}
