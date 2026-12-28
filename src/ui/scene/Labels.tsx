import { memo, useEffect, useRef } from 'react'
import { near, project, RAILS, W } from '../../assets/street/scene'
import { BUILDINGS, type BuildingDef } from '../../content/buildings'
import { buildingOutput } from '../../core/formulas/buildings'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useCalmGame } from '../../store/calm'
import { onBeat } from '../../store/beat'
import { isLite } from '../../store/lite'
import { bounce, reducedMotion } from '../effects/motion'
import { u } from './stage'

/** Toutes les 5 s, chaque bâtiment montre ce qu'il vient de rapporter ; ils passent chacun leur tour. */
const EARN_CYCLE_S = 5
const EARN_FRAMES: Keyframe[] = [{ transform: 'translateY(4px)', opacity: 0 }, { opacity: 1, offset: 0.17 }, { transform: 'translateY(-14px)', opacity: 0 }]

/** Où accrocher l'étiquette : au bord de l'auvent, du côté le plus visible depuis la rue. */
const ANCHORS: Record<string, readonly [number, number]> = {
  generalStore: near('generalStore', 0.6, -1.7, 2.35), bank: near('bank', 0.2, -1.5, 2.2), undertaker: near('undertaker', 0.6, -1.3, 2.6),
  sheriff: near('sheriff', -0.2, -1.7, 2.6), stagecoach: near('stagecoach', 0, -1.3, 2.7), ranch: near('ranch', 0, -0.4, 2.2),
  saloon: near('saloon', 0, -1.6, 2.75), prospector: near('prospector', 0.2, -0.3, 1.1), telegraph: near('telegraph', -0.2, -0.5, 1.2), dynamite: near('dynamite', 0, -0.4, 10.6), roads: project(0, 0, 29), goldMine: [W / 2 + 86, 82], railroad: [W / 2, RAILS.y + 6],
}

/** Quantité possédée et gains discrets de chaque bâtiment. `tiers` : la rue affichée. */
export const Labels = memo(function Labels({ tiers }: { tiers: Record<string, number> }) {
  return BUILDINGS.map((def, i) => (tiers[def.id] ? <Label key={def.id} def={def} index={i} /> : null))
})

function Label({ def, index }: { def: BuildingDef; index: number }) {
  const game = useCalmGame()
  const count = game.run.buildings[def.id] ?? 0
  // Ce que le bâtiment rapporte pendant un cycle de l'animation.
  const earned = game.permanent.settings.floatingProduction ? formatNumber(buildingOutput(game, def, count).mul(EARN_CYCLE_S), 'short') : null
  const body = useRef<HTMLSpanElement>(null)
  const gains = useRef<HTMLSpanElement>(null)
  const shows = earned !== null
  useEffect(() => {
    if (!shows) return
    let turn = Math.floor(performance.now() / 1_000 / EARN_CYCLE_S)
    return onBeat((now) => {
      const next = Math.floor((now / 1_000 - index * 0.45) / EARN_CYCLE_S)
      if (next <= turn) return
      turn = next
      if (!reducedMotion() && !isLite()) gains.current?.animate(EARN_FRAMES, { duration: 1_500, easing: 'ease-out' })
    })
  }, [shows, index])
  const previous = useRef(count)
  useEffect(() => {
    if (count > previous.current) bounce(body.current)
    previous.current = count
  }, [count])
  const [x, y] = ANCHORS[def.id]
  return (
    <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: u(x), top: u(y) }}>
      {earned && (
        <span aria-hidden ref={gains} className="fx-earn pointer-events-none absolute bottom-full whitespace-nowrap text-[11px] max-sm:text-[9px] font-bold text-paper [text-shadow:1px_1px_0_#2a1614,-1px_1px_0_#2a1614]">
          +{earned} $
        </span>
      )}
      <span ref={body} title={t(`${def.i18nKey}.name`)} className="pointer-events-auto rounded-sm border border-[#2a1614] bg-wood/90 px-1 text-[11px] max-sm:px-0.5 max-sm:text-[8px] font-bold leading-tight text-gold">
        {formatNumber(count)}
      </span>
    </div>
  )
}
