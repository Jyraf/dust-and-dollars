import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const MARGIN = 8

/**
 * Affiche une info-bulle à gauche de l'élément survolé. Elle est rendue dans <body> :
 * à l'intérieur d'une liste défilante, elle serait coupée par le cadre de la liste.
 */
export function WithTooltip({ tip, children }: { tip: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  // Écouteurs natifs : le onMouseEnter de React se perd quand l'élément survolé juste avant
  // vient d'être retiré (changement d'onglet).
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const enter = () => setAnchor(el.getBoundingClientRect())
    const leave = () => setAnchor(null)
    el.addEventListener('mouseenter', enter)
    el.addEventListener('mouseleave', leave)
    return () => {
      el.removeEventListener('mouseenter', enter)
      el.removeEventListener('mouseleave', leave)
    }
  }, [])
  return (
    <div ref={ref}>
      {children}
      {anchor && createPortal(<Bubble anchor={anchor}>{tip}</Bubble>, document.body)}
    </div>
  )
}

function Bubble({ anchor, children }: { anchor: DOMRect; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(anchor.top)
  // Ne pas dépasser en bas de la fenêtre.
  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0
    setTop(Math.max(MARGIN, Math.min(anchor.top, window.innerHeight - height - MARGIN)))
  }, [anchor])
  return (
    <div
      ref={ref}
      role="tooltip"
      className="pointer-events-none ui-tip fixed z-50 w-64 rounded border-2 border-line bg-surface p-2 text-sm text-ink shadow-[3px_3px_0_rgba(59,36,22,0.5)]"
      style={{ top, right: window.innerWidth - anchor.left + MARGIN }}
    >
      {children}
    </div>
  )
}
