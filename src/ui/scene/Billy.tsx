import { memo, useEffect, useRef, type CSSProperties } from 'react'
import { BILLY_POSES, BILLY_SPINS, getBilly, getBillyPose, Sprite } from '../../assets/sprites'
import { BILLY_HEIGHT, BILLY_WIDTH, MYTHIC_LOOK } from '../../assets/sprites/billy'
import { wornSkin } from '../../core/engine/skins'
import { gearLook } from '../../core/formulas/modifiers'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { useUi } from '../../store/uiStore'
import { Aura } from './Aura'
import { Embers } from './Embers'
import { recoil } from '../effects/motion'
import { useBillyLevels } from './useBillyLevels'
import { Poses, useBeats, useReady, type Beat } from './Poses'

/** Place de la flamme, au bout du canon de chaque arme : pistolet rouillé, colts, canon scié, Winchester. */
const MUZZLES = ['left-[88%] top-[8%]', 'left-[90%] top-[4%]', 'left-[90%] top-[4%]', 'left-[111%] top-[22%]', 'left-[132%] top-[4%]', 'left-[132%] top-[4%]', 'left-[132%] top-[4%]']

/** Rang de chaque pose dans la pile : le repos, puis `BILLY_POSES`, puis les tours de revolver. */
const [REST, DIP, BLINK, LOOK, KICK, SETTLE, SPIN] = [0, 1, 2, 3, 4, 5, 6] as const
const BREATH: readonly Beat[] = [[REST, 820], [DIP, 780]]
const WINK: readonly Beat[] = [[REST, 420], [BLINK, 110], [REST, 260], [DIP, 780]]
const GLANCE: readonly Beat[] = [[LOOK, 900], [BLINK, 100], [LOOK, 500], [REST, 200], [DIP, 700]]
const TWIRL: readonly Beat[] = [...Array.from({ length: 9 }, (_, i): Beat => [i % 4 === 3 ? REST : SPIN + (i % 4), 62]), [KICK, 90], [SETTLE, 110], [REST, 500]]
const SHOT: readonly Beat[] = [[KICK, 65], [SETTLE, 75]]

/** Dusty Billy de trois quarts dos, dessiné selon son équipement ou son skin. */
export const Billy = memo(function Billy({ shots = 0, calm = false }: { /** Compteur de tirs : chaque changement joue le recul. */ shots?: number; /** Pas de fantaisies : en duel, il se concentre. */ calm?: boolean }) {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (shots > 0) recoil(body.current)
  }, [shots])
  const levels = useBillyLevels()
  const all = useUi((s) => s.allSkins)
  const skin = useGame((s) => wornSkin(s.game, all))
  const mythic = !skin && Object.values(levels).includes(MYTHIC_LOOK)
  const canvas = getBilly(levels, skin)
  const clickBilly = useGame((s) => s.clickBilly)
  const outfit = skin + Object.values(levels).join('')
  const poses = levels.revolver <= 2 ? [...BILLY_POSES, ...BILLY_SPINS] : BILLY_POSES
  const ready = useReady(poses.length, outfit)
  const lively = ready >= poses.length
  const quiet = useRef(0)
  useEffect(() => { quiet.current = 0 }, [shots])
  // Il respire, cligne des yeux, et s'ennuie un peu quand on ne tire plus
  const pose = useBeats(() => {
    const n = ++quiet.current
    if (!calm && n % 6 === 4) return levels.revolver <= 2 && n % 12 === 4 ? TWIRL : GLANCE
    return n % 3 === 2 ? WINK : BREATH
  }, `${outfit}${shots}${calm}`, lively, shots > 0 ? SHOT : [])
  return (
    <div className="relative">
      {/* Cliquer sur Billy tire, comme partout, et le chatouille en plus (succès secret). */}
      <div ref={body} className="pointer-events-auto relative flow-root origin-bottom active:scale-y-95" role="img" aria-label={t('billy.name')} onPointerDown={clickBilly}>
        {/* Le canon des fusils dépasse à droite, sans décaler Billy. */}
        {/* Un haut-de-forme dépasse au-dessus, sans décaler ni Billy ni la flamme du canon. */}
        <div key={outfit} className="fx-pop-in relative" style={{ width: `${(100 * canvas.width) / BILLY_WIDTH}%`, marginTop: `${(-100 * (canvas.height - BILLY_HEIGHT)) / BILLY_WIDTH}%` }}><Poses frames={[canvas, ...poses.slice(0, ready).map((p) => getBillyPose(levels, skin, p))]} shown={pose} />{skin === 'ember' && <Embers width={canvas.width} height={canvas.height} />}{mythic && <Aura art={canvas} />}</div>
        {shots > 0 && (
          <div key={shots} aria-hidden className={skin === 'ember' ? 'fx-ember-shot' : undefined}>
            <span className={`fx-muzzle absolute w-[30%] -rotate-45 ${MUZZLES[levels.revolver]}`} />
            {/* Fumée au bout du canon, douille éjectée derrière l'épaule */}
            {[0, 1, 2].map((i) => <span key={i} className={`fx-gunsmoke absolute ${MUZZLES[levels.revolver]}`} style={{ animationDelay: `${60 + i * 50}ms`, '--dx': i - 1 } as CSSProperties} />)}
            <span className="fx-casing absolute left-[72%] top-[26%]" style={{ '--dx': -9 - (shots % 4) * 3 } as CSSProperties} />
          </div>
        )}
      </div>
    </div>
  )
})

/** La monture de Billy, s'il en a une. */
export function Horse() {
  const level = useGame((s) => gearLook(s.game, 'horse'))
  return level > 0 ? <Sprite key={level} id={`billy.horse.${level}`} className="fx-pop-in w-full" /> : null
}
