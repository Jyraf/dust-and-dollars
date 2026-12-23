import { describe, expect, it } from 'vitest'
import { isMissing } from '../../assets/sprites'
import { ACHIEVEMENTS } from '../../content/achievements'
import { achievementLogo } from './logo'

describe('logos des succès', () => {
  it('chaque succès a un dessin qui existe', () => {
    for (const def of ACHIEVEMENTS) {
      const { sprite, building } = achievementLogo(def)
      expect(building || (sprite && !isMissing(sprite)), def.id).toBeTruthy()
    }
  })

  it('deux succès ne se ressemblent jamais : le dessin ou le palier change', () => {
    const looks = ACHIEVEMENTS.map((def) => { const { sprite, building, label } = achievementLogo(def); return `${sprite ?? building!.id}|${label}` })
    expect(looks.filter((look, i) => looks.indexOf(look) !== i)).toEqual([])
  })

  it('le palier reste court', () => {
    for (const def of ACHIEVEMENTS) expect(achievementLogo(def).label.length, def.id).toBeLessThanOrEqual(8)
  })
})
