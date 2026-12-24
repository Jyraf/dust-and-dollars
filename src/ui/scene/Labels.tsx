import { useEffect, useRef } from 'react'
import { near, RAILS, W } from '../../assets/street/scene'
import { BUILDINGS, type BuildingDef } from '../../content/buildings'
import { buildingOutput } from '../../core/formulas/buildings'
import { formatNumber } from '../../core/numbers/format'
import { t } from '../../i18n'
import { useGame } from '../../store/gameStore'
import { bounce } from '../effects/motion'
import { u } from './stage'

/** Durée du cycle de l'animation .fx-earn (s). */
const EARN_CYCLE_S = 5

/** Où accrocher l'étiquette : au bord de l'auvent, du côté le plus visible depuis la rue. */
const ANCHORS: Record<string, readonly [number, number]> = {
  generalStore: near('generalStore', 0.6, -1.7, 2.35), bank: near('bank', 0.2, -1.5, 2.2), undertaker: near('undertaker', 0.6, -1.3, 2.6),
  sheriff: near('sheriff', -0.2, -1.7, 2.6), stagecoach: near('stagecoach', 0, -1.3, 2.7), ranch: near('ranch', 0, -0.4, 2.2),
  saloon: near('saloon', 0, -1.6, 2.75), prospector: near('prospector', 0.2, -0.3, 1.1), telegraph: near('telegraph', -0.2, -0.5, 1.2), goldMine: [W / 2 + 86, 82], railroad: [W / 2, RAILS.y + 6],
}

/** Quantité possédée et gains discrets de chaque bâtiment. `tiers` : la rue affichée. */
export function Labels({ tiers }: { tiers: Record<string, number> }) {
  return BUILDINGS.map((def, i) => (tiers[def.id] ? <Label key={def.id} def={def} index={i} /> : null))
}

function Label({ def, index }: { def: BuildingDef; index: number }) {
  const count = useGame((s) => s.game.run.buildings[def.id] ?? 0)
  // Ce que le bâtiment rapporte pendant un cycle de l'animation.
  const earned = useGame((s) =>
    s.game.permanent.settings.floatingProduction ? formatNumber(buildingOutput(s.game, def, count).mul(EARN_CYCLE_S), 'short') : null,
  )
  const body = useRef<HTMLSpanElement>(null)
  const previous = useRef(count)
  useEffect(() => {
    if (count > previous.current) bounce(body.current)
    previous.current = count
  }, [count])
  const [x, y] = ANCHORS[def.id]
  return (
    <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: u(x), top: u(y) }}>
      {earned && (
        <span aria-hidden className="fx-earn pointer-events-none absolute bottom-full whitespace-nowrap text-[11px] max-sm:text-[9px] font-bold text-paper [text-shadow:1px_1px_0_#2a1614,-1px_1px_0_#2a1614]" style={{ animationDelay: `${index * 0.5}s` }}>
          +{earned} $
        </span>
      )}
      <span ref={body} title={t(`${def.i18nKey}.name`)} className="pointer-events-auto rounded-sm border border-[#2a1614] bg-wood/90 px-1 text-[11px] max-sm:px-0.5 max-sm:text-[8px] font-bold leading-tight text-gold">
        {formatNumber(count)}
      </span>
    </div>
  )
}
