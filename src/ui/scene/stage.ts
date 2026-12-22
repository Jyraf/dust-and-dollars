import type { CSSProperties } from 'react'
import type { Canvas } from '../../assets/sprites/canvas'

/** La scène est mesurée en pixels dessinés ; `--px` est la taille d'un de ces pixels à l'écran. */
export const u = (n: number): string => `calc(${n} * var(--px))`

/** Place un élément par son bord gauche, son bord haut et sa largeur, en pixels de la scène. */
export const at = (left: number, top: number, width: number): CSSProperties => ({ left: u(left), top: u(top), width: u(width) })

/** Élément de la scène où roule la diligence dorée. */
export const COACH_LANE = 'coach-lane'

/** Pose un personnage debout, pieds en (x, y), haut de `h` pixels de la scène. */
export const standing = (x: number, y: number, h: number, canvas: Canvas): CSSProperties => {
  const w = (h * canvas.width) / canvas.height
  return at(x - w / 2, y - h, w)
}
