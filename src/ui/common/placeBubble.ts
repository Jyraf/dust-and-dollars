/** Espace entre la bulle, sa carte et les bords de l'écran. */
export const MARGIN = 8

interface Size {
  width: number
  height: number
}
type Anchor = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>

const clamp = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max))

/** Place une info-bulle : à gauche de sa carte, sinon à droite, sinon (téléphone) au-dessus ou en dessous. */
export function placeBubble(anchor: Anchor, bubble: Size, screen: Size): { left: number; top: number } {
  const maxLeft = screen.width - bubble.width - MARGIN
  const maxTop = screen.height - bubble.height - MARGIN
  const before = anchor.left - MARGIN - bubble.width
  if (before >= MARGIN) return { left: before, top: clamp(anchor.top, maxTop) }
  const after = anchor.right + MARGIN
  if (after <= maxLeft) return { left: after, top: clamp(anchor.top, maxTop) }
  const left = clamp((anchor.left + anchor.right - bubble.width) / 2, maxLeft)
  const above = anchor.top - MARGIN - bubble.height
  return { left, top: above >= MARGIN ? above : clamp(anchor.bottom + MARGIN, maxTop) }
}
