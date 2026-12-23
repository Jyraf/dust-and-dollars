import { useEffect, useRef } from 'react'
import { BillySprite, getBilly, Sprite } from '../../assets/sprites'
import { BILLY_HEIGHT, BILLY_LAYERS, BILLY_WIDTH, type BillyLayer } from '../../assets/sprites/billy'
import { wornSkin } from '../../core/engine/skins'
import { equipmentLevel } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { recoil } from '../effects/motion'

/** Place de la flamme, au bout du canon de chaque arme : pistolet rouillé, colts, canon scié, Winchester. */
const MUZZLES = ['left-[88%] top-[8%]', 'left-[90%] top-[4%]', 'left-[90%] top-[4%]', 'left-[111%] top-[22%]', 'left-[132%] top-[4%]', 'left-[132%] top-[4%]']

/** Niveau de chaque pièce visible sur Billy. */
export function useBillyLevels(): Record<BillyLayer, number> {
  const game = useGame((s) => s.game)
  return Object.fromEntries(BILLY_LAYERS.map((layer) => [layer, equipmentLevel(game, layer)])) as Record<BillyLayer, number>
}

/** Dusty Billy de trois quarts dos, dessiné selon son équipement ou son skin. */
export function Billy({ shots = 0 }: { /** Compteur de tirs : chaque changement joue le recul. */ shots?: number }) {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (shots > 0) recoil(body.current)
  }, [shots])
  const levels = useBillyLevels()
  const all = useUi((s) => s.allSkins)
  const skin = useGame((s) => wornSkin(s.game, all))
  const canvas = getBilly(levels, skin)
  const clickBilly = useGame((s) => s.clickBilly)
  return (
    <div className="relative">
      {/* Cliquer sur Billy tire, comme partout, et le chatouille en plus (succès secret). */}
      <div ref={body} className="pointer-events-auto relative flow-root origin-bottom active:scale-y-95" role="img" aria-label={t('billy.name')} onMouseDown={clickBilly}>
        {/* Le canon des fusils dépasse à droite, sans décaler Billy. */}
        {/* Un haut-de-forme dépasse au-dessus, sans décaler ni Billy ni la flamme du canon. */}
        <div key={skin + Object.values(levels).join('')} className="fx-pop-in" style={{ width: `${(100 * canvas.width) / BILLY_WIDTH}%`, marginTop: `${(-100 * (canvas.height - BILLY_HEIGHT)) / BILLY_WIDTH}%` }}><BillySprite levels={levels} skin={skin} className="w-full" /></div>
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
