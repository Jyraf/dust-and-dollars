import { expect, it } from 'vitest'
import { HORIZON, W } from './scene'
import { SKYLINES } from './skyline'

it('aucun décor ne touche le haut du dessin : au-dessus, le ciel continue et la coupure se verrait', () => {
  for (const [land, skyline] of Object.entries(SKYLINES)) {
    const cut = Array.from({ length: W }, (_, x) => x).filter((x) => skyline(x, 0, W, HORIZON))
    expect(cut, land).toEqual([])
  }
})
