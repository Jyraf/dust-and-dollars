import { useEffect, type CSSProperties } from 'react'
import { getGaze, Sprite } from '../../assets/sprites'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { LEGEND } from '../../content/line'
import type { SkinId } from '../../content/skins'
import { t } from '../../i18n'
import { useDuel, type Duel } from '../../store/duelStore'
import { useGame } from '../../store/gameStore'
import { reducedMotion } from '../effects/motion'

/**
 * Entrée en scène d'une légende, façon western (GDD §9.11) : bandes noires, regards en gros plan, puis son nom.
 * Son arrivée au fond de la rue est jouée par `DuelCast`. Pour une revanche, il ne reste que le nom.
 */
export function LegendIntro({ duel, stationId }: { duel: Duel; stationId: string }) {
  const full = duel.intro === 'full'
  const levels = useGame((s) => s.game.run.equipment)
  const skin = useGame((s) => s.game.permanent.settings.skin) as SkinId | ''
  useEffect(() => {
    if (reducedMotion()) useDuel.getState().skipIntro()
  }, [])
  const at = (ms: number): CSSProperties => ({ animationDelay: `${full ? ms : 0}ms` })
  const { lookMs, squintMs, nameMs } = LEGEND.intro
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <div className="fx-legend-bar absolute inset-x-0 top-0 h-[13%] bg-black [--from:-100%]" />
      <div className="fx-legend-bar absolute inset-x-0 bottom-0 h-[13%] bg-black [--from:100%]" />
      {full && (
        <div className="fx-legend-looks absolute inset-0 flex flex-col justify-center gap-[2%] bg-black/70" style={{ ...at(lookMs), animationDuration: `${nameMs - lookMs}ms` }}>
          <div className="fx-legend-look relative w-full overflow-hidden border-y-4 border-black [aspect-ratio:96/24] [--from:-100%]" style={at(lookMs)}>
            <PixelSprite canvas={getGaze(levels, skin, false)} className="w-full" />
            {/* Billy répond, juste après lui. */}
            <div className="fx-legend-squint absolute inset-0" style={at(squintMs + 350)}><PixelSprite canvas={getGaze(levels, skin, true)} className="w-full" /></div>
          </div>
          <div className="fx-legend-look relative w-full overflow-hidden border-y-4 border-black [--from:100%]" style={at(lookMs + 350)}>
            <Sprite id={`legend.${stationId}.eyes`} className="w-full" />
            <div className="fx-legend-squint absolute inset-0" style={at(squintMs)}><Sprite id={`legend.${stationId}.squint`} className="w-full" /></div>
          </div>
        </div>
      )}
      <div className="fx-legend-name absolute inset-x-0 top-[17%] border-y-4 border-gold bg-black/85 py-3 text-center [text-shadow:4px_4px_0_#2a1614]" style={at(nameMs)}>
        <p className="font-western text-6xl font-bold uppercase text-gold max-sm:text-5xl">{t(`line.stations.${stationId}.legend`)}</p>
        <p className="mt-1 font-western text-xl italic text-paper max-sm:text-base">{t(`line.stations.${stationId}.nickname`)}</p>
      </div>
      <div className="fx-legend-flash absolute inset-0 bg-white" style={at(nameMs)} />
      <p className="absolute bottom-[4%] right-4 text-xs text-paper/70">{t('line.skip')}</p>
    </div>
  )
}
