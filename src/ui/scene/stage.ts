import type { CSSProperties } from 'react'
import { H, W } from '../../assets/street/scene'
import type { Canvas } from '../../assets/sprites/canvas'

/** La scène est mesurée en pixels dessinés ; `--px` est la taille d'un de ces pixels à l'écran, posée par `measureStage`. */
export const u = (n: number): string => `calc(${n} * var(--px))`

/** Place un élément par son bord gauche, son bord haut et sa largeur, en pixels de la scène. */
export const at = (left: number, top: number, width: number): CSSProperties => ({ left: u(left), top: u(top), width: u(width) })

/**
 * Où se trouve la scène à l'écran, mesuré quand sa taille change (voir `useStageBox`) : relire la page à chaque tir
 * forçait le navigateur à tout replacer.
 */
export const stageBox = { left: 0, top: 0, width: 0, height: 0, px: 1, pan: 0 }
/** Ce que la caméra montre : combien de colonnes de la scène au moins, et celle du milieu de l'écran. */
export interface View { visible: number; focus: number }
export function measureStage(el: HTMLElement, { visible, focus }: View): void {
  const { left, top, width, height } = el.getBoundingClientRect()
  // La scène remplit la largeur, et la hauteur tant que --visible colonnes restent à l'écran. Au-delà, le ciel se prolonge
  // vers le haut, sous le compteur. Calculé ici plutôt qu'en CSS : chaque mouvement obligeait à tout recalculer.
  Object.assign(stageBox, { left, top, width, height, px: Math.max(width / W, Math.min(height / H, width / visible)) })
  el.style.setProperty('--px', `${stageBox.px}px`)
  panStage(el, (W / 2 - focus) * stageBox.px)
}
/** Fait glisser la rue de côté, sans jamais montrer ce qu'il y a derrière. */
export function panStage(el: HTMLElement, pan: number): void {
  const room = Math.max(0, (W * stageBox.px - stageBox.width) / 2)
  stageBox.pan = Math.max(-room, Math.min(room, pan))
  el.style.setProperty('--pan', `${stageBox.pan}px`)
}
/** Un point de la scène (pixels dessinés), en pixels de l'écran depuis le coin de la scène. */
export const onScreen = (x: number, y: number) => ({ x: stageBox.width / 2 + stageBox.pan + (x - W / 2) * stageBox.px, y: stageBox.height - (H - y) * stageBox.px })

/** Élément de la scène où roule la diligence dorée. */
export const COACH_LANE = 'coach-lane'

/** Pose un personnage debout, pieds en (x, y), haut de `h` pixels de la scène. */
export const standing = (x: number, y: number, h: number, canvas: Canvas): CSSProperties => {
  const w = (h * canvas.width) / canvas.height
  return at(x - w / 2, y - h, w)
}
