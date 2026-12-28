import { forwardRef, type PointerEventHandler } from 'react'
import { BOARD_H, BOARD_W, BOARD_ZOOM } from './paint'

interface BoardCanvasProps {
  width: number
  label: string
  /** Où on en est, sous la planche. */
  status: string
  className?: string
  onPointerDown?: PointerEventHandler<HTMLCanvasElement>
  onPointerMove?: PointerEventHandler<HTMLCanvasElement>
  onPointerUp?: PointerEventHandler<HTMLCanvasElement>
  onPointerCancel?: PointerEventHandler<HTMLCanvasElement>
}

/** La planche d'un mini-jeu : une petite toile de pixels, agrandie. */
export const BoardCanvas = forwardRef<HTMLCanvasElement, BoardCanvasProps>(function BoardCanvas({ width, label, status, className = '', ...events }, ref) {
  return (
    <>
      <canvas ref={ref} width={BOARD_W * BOARD_ZOOM} height={BOARD_H * BOARD_ZOOM} role="img" aria-label={label} style={{ width, height: (width * BOARD_H) / BOARD_W }} className={`block touch-none select-none border-4 border-[#2a1614] ${className}`} {...events} />
      <p className="mt-1 text-center font-western text-sm font-bold text-gold" aria-live="polite">{status}</p>
    </>
  )
})
