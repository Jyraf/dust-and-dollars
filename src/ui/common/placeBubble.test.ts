import { describe, expect, it } from 'vitest'
import { MARGIN, placeBubble } from './placeBubble'

const bubble = { width: 256, height: 160 }
const phone = { width: 375, height: 812 }
const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height })

describe('Place des info-bulles', () => {
  it('à gauche de la carte sur ordinateur', () => {
    expect(placeBubble(box(900, 200, 300, 70), bubble, { width: 1280, height: 800 })).toEqual({ left: 900 - MARGIN - 256, top: 200 })
  })
  it('à droite quand la gauche manque de place', () => {
    expect(placeBubble(box(40, 200, 44, 60), bubble, { width: 1280, height: 800 }).left).toBe(84 + MARGIN)
  })
  it('au-dessus de la carte sur téléphone', () => {
    expect(placeBubble(box(10, 600, 355, 70), bubble, phone).top).toBe(600 - MARGIN - 160)
  })
  it('toujours entière à l’écran du téléphone', () => {
    for (let left = 0; left <= 330; left += 15) {
      for (let top = 0; top <= 760; top += 20) {
        const at = placeBubble(box(left, top, 44, 60), bubble, phone)
        expect(at.left).toBeGreaterThanOrEqual(MARGIN)
        expect(at.top).toBeGreaterThanOrEqual(MARGIN)
        expect(at.left + bubble.width).toBeLessThanOrEqual(phone.width - MARGIN)
        expect(at.top + bubble.height).toBeLessThanOrEqual(phone.height - MARGIN)
      }
    }
  })
})
