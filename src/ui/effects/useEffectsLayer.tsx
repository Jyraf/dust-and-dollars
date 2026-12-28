import { useMemo, useRef } from 'react'
import { getSprite } from '../../assets/sprites'
import { imageUrl } from '../../assets/sprites/PixelSprite'
import { isLite } from '../../store/lite'
import { reducedMotion } from './motion'

/**
 * Couche d'effets purement visuels (billets qui tombent, nombres qui s'envolent).
 * Hors de l'état de jeu, et hors de React : il y en a des dizaines par seconde, et chacun faisait
 * redessiner toute la scène en arrivant puis en partant. Chaque élément s'enlève à la fin de son animation.
 */
const MAX_PARTICLES = 60
/** Liseré sombre : les textes dorés restent lisibles sur le sable. */
const OUTLINE = '[text-shadow:2px_2px_0_#2a1614,-1px_-1px_0_#2a1614,1px_-1px_0_#2a1614,-1px_1px_0_#2a1614]'

type Tone = 'money' | 'crit' | 'jackpot'
const TONES: Record<Tone, string> = {
  crit: `text-xl text-gold ${OUTLINE}`,
  money: 'text-lg text-[#4f7a3a] drop-shadow-[1px_1px_0_rgba(59,36,22,0.6)]',
  jackpot: `text-2xl text-gold ${OUTLINE}`,
}

export function useEffectsLayer() {
  const root = useRef<HTMLDivElement>(null)
  // Un seul élément, toujours le même : React n'y touche plus après l'avoir posé.
  return useMemo(() => {
    const add = (className: string, x: number, y: number, vars: Record<string, string> = {}): HTMLElement | null => {
      if (!root.current) return null
      const el = document.createElement('div')
      el.className = className
      el.style.left = `${x}px`
      el.style.top = `${y}px`
      for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value)
      el.addEventListener('animationend', () => el.remove(), { once: true })
      root.current.append(el)
      while (root.current.childElementCount > MAX_PARTICLES) root.current.firstElementChild!.remove()
      return el
    }

    const floatText = (x: number, y: number, text: string, tone: Tone) => {
      const el = add(`fx-float absolute z-10 whitespace-nowrap font-western font-bold ${TONES[tone]}`, x, y)
      if (el) el.textContent = text
    }

    const dropBills = (x: number, y: number, count: number) => {
      // Animations réduites : pas de billets (masqués, ils ne se retireraient jamais d'eux-mêmes).
      if (reducedMotion()) return
      for (let i = isLite() ? Math.min(2, count) : count; i > 0; i--) {
        const bill = add('fx-bill absolute w-6', x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 20, {
          '--dx': `${(Math.random() - 0.5) * 140}px`,
          '--dy': `${60 + Math.random() * 90}px`,
          '--rot': `${(Math.random() - 0.5) * 540}deg`,
        })
        const image = new Image()
        image.src = imageUrl(getSprite('fx.bill'))
        image.alt = ''
        image.className = 'block w-full'
        bill?.append(image)
      }
    }

    /** Petit nuage de poussière (virevoltant attrapé, GDD §9.3). */
    const puff = (x: number, y: number) => {
      if (reducedMotion()) return
      for (let i = 0; i < 8; i++) {
        add('fx-dust absolute size-3 bg-[#d8b98a]', x - 6, y - 6, {
          '--dx': `${Math.cos((i * Math.PI) / 4) * (24 + Math.random() * 16)}px`,
          '--dy': `${Math.sin((i * Math.PI) / 4) * 18 - 10}px`,
          '--rot': '0deg',
        })
      }
    }

    return { layer: <div ref={root} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" />, floatText, dropBills, puff }
  }, [])
}
