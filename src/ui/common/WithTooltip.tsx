import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../../i18n'
import { placeBubble } from './placeBubble'

export interface TipAction {
  label: string
  disabled: boolean
  run: () => void
}

interface Props {
  tip: ReactNode
  children: ReactNode
  /**
   * Au doigt, il n'y a pas de survol. `button` : un bouton « i » s'ajoute sur la carte, qui garde son
   * action (acheter). `tap` : toucher l'élément ouvre l'info-bulle, et `action` y propose l'achat.
   */
  touch: 'button' | 'tap'
  action?: TipAction
}

/**
 * Affiche une info-bulle à côté de l'élément survolé, ou touché du doigt. Elle est rendue dans <body> :
 * à l'intérieur d'une liste défilante, elle serait coupée par le cadre de la liste.
 */
export function WithTooltip({ tip, children, touch, action }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const byFinger = useRef(false)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  /** Ouverte au doigt ou au bouton : elle reste jusqu'au prochain appui ailleurs. */
  const [pinned, setPinned] = useState(false)

  const close = useCallback(() => {
    setAnchor(null)
    setPinned(false)
  }, [])
  const toggle = () => {
    if (pinned) return close()
    setAnchor(ref.current!.getBoundingClientRect())
    setPinned(true)
  }

  // Écouteurs natifs : le onMouseEnter de React se perd quand l'élément survolé juste avant
  // vient d'être retiré (changement d'onglet). Le doigt est ignoré : il simule un survol en touchant.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const enter = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') setAnchor(el.getBoundingClientRect())
    }
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') close()
    }
    const down = (e: PointerEvent) => {
      byFinger.current = e.pointerType === 'touch'
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointerdown', down)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointerdown', down)
    }
  }, [close])

  useEffect(() => {
    if (!pinned) return
    const outside = (e: Event) => {
      const target = e.target as Node
      if (!ref.current?.contains(target) && !bubble.current?.contains(target)) close()
    }
    // La liste défile : la bulle ne serait plus en face de sa carte.
    const scrolled = (e: Event) => {
      if (!bubble.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('scroll', scrolled, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', scrolled, true)
      window.removeEventListener('resize', close)
    }
  }, [pinned, close])

  // Au doigt, le premier appui montre l'info au lieu d'acheter à l'aveugle.
  const onClickCapture = (e: MouseEvent) => {
    if (touch !== 'tap' || !byFinger.current) return
    byFinger.current = false
    // Les clics dans la bulle remontent jusqu'ici par React : ils ne sont pas pour nous.
    if (!ref.current?.contains(e.target as Node)) return
    e.stopPropagation()
    toggle()
  }

  return (
    <div ref={ref} className="relative" onClickCapture={onClickCapture}>
      {children}
      {touch === 'button' && (
        <button
          type="button"
          onClick={toggle}
          aria-label={t('common.info')}
          aria-expanded={pinned}
          className="absolute bottom-2 right-0 hidden size-11 items-end justify-end p-2 touch:flex"
        >
          <span aria-hidden className={`flex size-6 items-center justify-center rounded-full border-2 border-line font-western text-sm font-bold leading-none ${pinned ? 'bg-gold text-[#3b2416]' : 'bg-bar text-gold'}`}>
            i
          </span>
        </button>
      )}
      {anchor &&
        createPortal(
          <Bubble anchor={anchor} pinned={pinned} box={bubble}>
            {tip}
            {pinned && action && (
              <button
                type="button"
                disabled={action.disabled}
                onClick={action.run}
                className="mt-2 w-full rounded border-2 border-line bg-bar px-3 py-2 font-western font-bold text-gold disabled:opacity-50"
              >
                {action.label}
              </button>
            )}
          </Bubble>,
          document.body,
        )}
    </div>
  )
}

function Bubble({ anchor, pinned, box, children }: { anchor: DOMRect; pinned: boolean; box: React.RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const [at, setAt] = useState({ left: 0, top: 0 })
  // À chaque rendu : la bulle grandit quand un achat ajoute une ligne.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const next = placeBubble(anchor, { width: el.offsetWidth, height: el.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
    setAt((old) => (old.left === next.left && old.top === next.top ? old : next))
  })
  return (
    <div
      ref={box}
      role="tooltip"
      className={`${pinned ? 'max-h-[calc(100dvh-1rem)] overflow-y-auto' : 'pointer-events-none'} ui-tip fixed z-50 w-64 rounded border-2 border-line bg-surface p-2 text-sm text-ink shadow-[3px_3px_0_rgba(59,36,22,0.5)]`}
      style={at}
    >
      {children}
    </div>
  )
}
