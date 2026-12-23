import { useCallback, useRef, useState, type CSSProperties } from 'react'
import { Sprite } from '../../assets/sprites'
import { reducedMotion } from './motion'

/**
 * Couche d'effets purement visuels (billets qui tombent, nombres qui s'envolent).
 * Hors de l'état de jeu : rien ici n'est sauvegardé ni simulé.
 */
const MAX_PARTICLES = 60
/** Liseré sombre : les textes dorés restent lisibles sur le sable. */
const OUTLINE = '[text-shadow:2px_2px_0_#2a1614,-1px_-1px_0_#2a1614,1px_-1px_0_#2a1614,-1px_1px_0_#2a1614]'

interface FloatingText {
  id: number
  kind: 'text'
  x: number
  y: number
  text: string
  tone: 'money' | 'crit' | 'jackpot'
}

interface Bill {
  id: number
  kind: 'bill' | 'dust'
  x: number
  y: number
  dx: number
  dy: number
  rot: number
}

type Particle = FloatingText | Bill

export function useEffectsLayer() {
  const [particles, setParticles] = useState<Particle[]>([])
  const nextId = useRef(0)

  const add = useCallback((items: (Omit<FloatingText, 'id'> | Omit<Bill, 'id'>)[]) => {
    setParticles((current) => {
      const created = items.map((item) => ({ ...item, id: nextId.current++ }) as Particle)
      return [...current, ...created].slice(-MAX_PARTICLES)
    })
  }, [])

  const remove = useCallback((id: number) => setParticles((current) => current.filter((p) => p.id !== id)), [])

  const floatText = useCallback(
    (x: number, y: number, text: string, tone: FloatingText['tone']) => add([{ kind: 'text', x, y, text, tone }]),
    [add],
  )

  const dropBills = useCallback(
    (x: number, y: number, count: number) => {
      // Animations réduites : pas de billets (masqués, ils ne se retireraient jamais d'eux-mêmes).
      if (reducedMotion()) return
      const bills: Omit<Bill, 'id'>[] = Array.from({ length: count }, () => ({
        kind: 'bill',
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 20,
        dx: (Math.random() - 0.5) * 140,
        dy: 60 + Math.random() * 90,
        rot: (Math.random() - 0.5) * 540,
      }))
      add(bills)
    },
    [add],
  )

  /** Petit nuage de poussière (virevoltant attrapé, GDD §9.3). */
  const puff = useCallback(
    (x: number, y: number) => {
      if (reducedMotion()) return
      add(
        Array.from({ length: 8 }, (_, i) => ({
          kind: 'dust' as const,
          x: x - 6,
          y: y - 6,
          dx: Math.cos((i * Math.PI) / 4) * (24 + Math.random() * 16),
          dy: Math.sin((i * Math.PI) / 4) * 18 - 10,
          rot: 0,
        })),
      )
    },
    [add],
  )

  const layer = (
    <div className="pointer-events-none absolute inset-0 overflow-visible">
      {particles.map((p) =>
        p.kind === 'text' ? (
          <div
            key={p.id}
            className={`fx-float absolute z-10 whitespace-nowrap font-western font-bold ${
              p.tone === 'crit' ? `text-xl text-gold ${OUTLINE}` : p.tone === 'money' ? 'text-lg text-[#4f7a3a] drop-shadow-[1px_1px_0_rgba(59,36,22,0.6)]' : `text-2xl text-gold ${OUTLINE}`
            }`}
            style={{ left: p.x, top: p.y }}
            onAnimationEnd={() => remove(p.id)}
          >
            {p.text}
          </div>
        ) : (
          <div
            key={p.id}
            className={p.kind === 'dust' ? 'fx-dust absolute size-3 bg-[#d8b98a]' : 'fx-bill absolute w-6'}
            style={{ left: p.x, top: p.y, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg` } as CSSProperties}
            onAnimationEnd={() => remove(p.id)}
          >
            {p.kind === 'bill' && <Sprite id="fx.bill" className="w-full" />}
          </div>
        ),
      )}
    </div>
  )

  return { layer, floatText, dropBills, puff }
}
