import { memo, useMemo, type CSSProperties } from 'react'
import { Sprite } from '../../assets/sprites'
import { Canvas, INK } from '../../assets/sprites/canvas'
import { PixelSprite } from '../../assets/sprites/PixelSprite'
import { siteBox } from '../../assets/street/scene'
import { t, tList } from '../../i18n'
import { at, u } from './stage'

/** Échafaudage : perches, planches, croisillons, et une bâche tendue en haut. */
function scaffold(w: number, h: number): Canvas {
  const s = new Canvas(w, h)
  const tarp = Math.round(h * 0.42)
  for (let y = 3; y < tarp; y++) {
    for (let x = 1; x < w - 1; x++) {
      const fold = (x + Math.round(Math.sin(y / 5) * 1.5)) % 9
      if (y < tarp - 2 || (x >> 1) % 3) s.px(x, y, y === tarp - 1 ? INK : fold === 0 ? '#b8a27a' : fold < 3 ? '#f4e6c4' : '#dcc99c')
    }
  }
  const step = Math.max(9, Math.round(w / Math.max(2, Math.round(w / 18))))
  for (let y = tarp + 1; y < h - 4; y += 15) {
    for (let x = 0; x + step < w; x += step) for (let i = 0; i < step; i++) s.px(x + i, y + Math.round((i / step) * 13), '#8a5634')
    s.rect(0, y - 1, w, 4, INK).rect(0, y, w, 1, '#e0b072').rect(0, y + 1, w, 1, '#b87a48')
  }
  for (let x = 0; x < w; x += step) s.rect(x, 0, 3, h, INK).rect(x, 1, 1, h - 1, '#d8a468').rect(x + 1, 1, 1, h - 1, '#9a6440')
  return s.rect(0, 2, w, 1, INK)
}

/** Bâtiment en travaux, le temps que la rue soit redessinée (GDD §14.4). */
export const WorkSite = memo(function WorkSite({ id }: { id: string }) {
  const [x, y, w, h] = siteBox(id)
  const canvas = useMemo(() => scaffold(w, h), [w, h])
  const lines = tList('town.hammer')
  const small = w < 40
  return (
    <div className="fx-pop-in pointer-events-none absolute" style={{ ...at(x, y, w), height: u(h) }} aria-hidden>
      <PixelSprite canvas={canvas} className="w-full" />
      {[0.2, 0.72].slice(0, small ? 1 : 2).map((k, i) => (
        <div key={k} className="fx-hammer absolute" style={{ ...at(w * k, h * (0.5 + i * 0.16), 13), animationDelay: `${i * -170}ms` }}>
          <Sprite id="fx.hammer" className="w-full" />
        </div>
      ))}
      {!small && (
        <>
          <span className="absolute left-1/2 -translate-x-1/2 border-2 border-wood bg-gold px-1.5 font-western text-xs font-bold text-wood" style={{ top: u(h * 0.16) }}>
            {t('town.works')}
          </span>
          {[0.25, 0.75].map((k, i) => (
            <span key={k} className="fx-float absolute font-western text-lg font-bold text-paper [text-shadow:2px_2px_0_#2a1614]" style={{ left: `${k * 100}%`, top: u(h * 0.45), animationIterationCount: 'infinite', animationDelay: `${i * 0.5}s` }}>
              {lines[(id.length + i) % lines.length]}
            </span>
          ))}
        </>
      )}
      <Dust w={w} h={h} />
    </div>
  )
})

/** Bouffée de poussière quand l'échafaudage tombe. */
export function Built({ id }: { id: string }) {
  const [x, y, w, h] = siteBox(id)
  return (
    <div className="pointer-events-none absolute" style={{ ...at(x, y, w), height: u(h) }} aria-hidden>
      <Dust w={w} h={h} once />
    </div>
  )
}

/** Poussière du chantier, au sol ; ou, une seule fois, sur toute la hauteur du bâtiment. */
function Dust({ w, h, once = false }: { w: number; h: number; once?: boolean }) {
  const size = once ? 20 : 9
  const count = Math.max(once ? 14 : 5, Math.round(w / (once ? 5 : 9)))
  return Array.from({ length: count }, (_, i) => {
    const top = once ? h * (0.15 + ((i * 37) % 80) / 100) - size / 2 : h - 7 - (i % 3) * 4
    return (
      <span
        key={i}
        className="fx-works-dust absolute rounded-full bg-[#ecd2a4]"
        style={{
          ...at((i / count) * w - (once ? size / 2 : 0), top, size),
          height: u(size - 1),
          '--dx': u(((i % 5) - 2) * 5),
          '--dy': u(-6 - (i % 4) * 5),
          animationDelay: once ? '0ms' : `${(i * 137) % 900}ms`,
          ...(once && { animationIterationCount: 1, animationFillMode: 'forwards' }),
        } as CSSProperties}
      />
    )
  })
}
