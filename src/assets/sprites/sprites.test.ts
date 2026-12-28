import { describe, expect, it } from 'vitest'
import { ALLIES } from '../../content/allies'
import { BANDIT_TYPES } from '../../content/bandits'
import { BOSS_LOOKS, BOSSES, KIDNAPPER_LOOKS, kidnapperSprite } from '../../content/bosses'
import { COMPANIONS } from '../../content/companions'
import { TRINKETS } from '../../content/trinkets'
import { BUILDINGS } from '../../content/buildings'
import { EQUIPMENT } from '../../content/equipment'
import { EVENTS } from '../../content/events'
import { PRESTIGE_NODES } from '../../content/prestigeNodes'
import { banditFor } from './bandits'
import { INK } from './canvas'
import { billyCanvas, BILLY_HEIGHT, BILLY_LAYERS } from './billy'
import { COSTUMES, type CostumeId } from './costumes'
import { getBilly, getDouble } from './index'
import { SKINS } from '../../content/skins'
import { Sheet, tone } from './sheet'
import { getSprite, isMissing, SPRITE_IDS } from './index'

describe('registre des sprites', () => {
  it('chaque élément du jeu a son dessin', () => {
    const needed = [
      ...BUILDINGS.flatMap((b) => [1, 2, 3, 4, 5].map((tier) => `${b.sprite}.${tier}`)),
      ...BANDIT_TYPES.map((b) => b.sprite),
      ...EQUIPMENT.flatMap((e) => [0, 1, 2, 3, 4, 5].map((level) => `icon.${e.id}.${level}`)),
      ...ALLIES.flatMap((a) => [`ally.${a.id}`, `ally.${a.id}.tied`]),
      ...BOSS_LOOKS.map((look) => `boss.${look}`),
      ...EVENTS.map((e) => `event.${e.id}`),
      ...PRESTIGE_NODES.map((n) => n.sprite),
      ...TRINKETS.map((d) => `trinket.${d.id}`),
      ...COMPANIONS.flatMap((c) => [`companion.${c.id}`, `companion.${c.id}.attack`, `companion.${c.id}.mythic`, `companion.${c.id}.mythic.attack`]),
    ]
    expect(needed.filter(isMissing)).toEqual([])
  })

  it('couleurs valides, et aucun sprite vide ', () => {
    for (const id of SPRITE_IDS) {
      const colors = getSprite(id).cells.filter((c) => c !== undefined)
      expect(colors.length, id).toBeGreaterThan(8)
      for (const color of new Set(colors)) expect(color, id).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('les cinq types de bandits ont des silhouettes différentes', () => {
    const shapes = BANDIT_TYPES.map((b) => getSprite(b.sprite).cells.map((c) => (c ? '#' : '.')).join(''))
    expect(new Set(shapes).size).toBe(BANDIT_TYPES.length)
  })

  it('chaque nom de bandit a sa tête, toujours la même', () => {
    for (const { id } of BANDIT_TYPES) {
      const looks = new Set<string>()
      for (let first = 0; first < 20; first++) for (const nick of [first % 18, (first + 7) % 18]) looks.add(banditFor(id, first, nick).cells.join())
      expect(looks.size, id).toBeGreaterThan(36)
      expect(banditFor(id, 3, 4).cells).toEqual(banditFor(id, 3, 4).cells)
    }
  })

  it('les cinq chefs sont tous différents, et chaque allié a ses ravisseurs', () => {
    expect(new Set(BOSS_LOOKS.map((look) => getSprite(`boss.${look}`).cells.join())).size).toBe(5)
    expect(new Set(BOSSES.map((b) => getSprite(`boss.${b.id}`).cells.join())).size).toBe(BOSSES.length)
    for (const { id } of ALLIES) {
      expect(KIDNAPPER_LOOKS[id], id).toBeDefined()
      for (let level = 1; level <= 5; level++) expect(isMissing(kidnapperSprite(id, level)), id).toBe(false)
    }
  })

  it('chaque niveau d’équipement change Billy', () => {
    for (const layer of BILLY_LAYERS) {
      const looks = [0, 1, 2, 3, 4, 5].map((level) => billyCanvas({ [layer]: level }).cells.join())
      expect(new Set(looks).size, layer).toBe(6)
    }
  })

  it('une forme a un contour et trois teintes', () => {
    const colors = new Set(new Sheet(12, 12).spans([[2, 2, 9], [9, 2, 9]], 'red').cells)
    expect(colors).toEqual(new Set([undefined, INK, tone('red', 0), tone('red', 1), tone('red', 2)]))
  })
})

describe('skins', () => {
  const levels = Object.fromEntries(BILLY_LAYERS.map((l) => [l, 3])) as Record<(typeof BILLY_LAYERS)[number], number>

  it('chaque skin a son dessin, différent de la tenue normale', () => {
    const looks = ['' as const, ...SKINS.map((d) => d.id)].map((id) => getBilly(levels, id).cells.join())
    expect(new Set(looks).size).toBe(SKINS.length + 1)
  })

  it('un costume cache l’équipement mais montre chaque arme, au même endroit que Billy', () => {
    for (const id of Object.keys(COSTUMES) as CostumeId[]) {
      const rise = COSTUMES[id].rise
      expect(billyCanvas({ hat: 5, pants: 5, revolver: 1 }, id).cells).toEqual(billyCanvas({ revolver: 1 }, id).cells)
      expect(new Set([0, 1, 2, 3, 4, 5].map((revolver) => billyCanvas({ revolver }, id).cells.join())).size).toBe(6)
      for (const revolver of [0, 3, 4]) {
        const [plain, dressed] = [billyCanvas({ revolver }), billyCanvas({ revolver }, id)]
        expect([dressed.width, dressed.height]).toEqual([plain.width, BILLY_HEIGHT + rise])
        // Les pieds touchent le sol
        expect(dressed.cells.slice(-plain.width * 2).some(Boolean)).toBe(true)
        // Le bout du canon ne bouge pas : la flamme tombe au bon endroit
        const muzzle = (c: typeof plain, y0: number) => { for (let x = c.width - 1; x > 36; x--) for (let y = 0; y < 34; y++) if (c.get(x, y + y0)) return [x, y] }
        expect(muzzle(dressed, rise)).toEqual(muzzle(plain, 0))
      }
    }
  })
})

describe('ton double', () => {
  const levels = { pants: 2, boots: 2, vest: 2, belt: 1, scarf: 2, hat: 2, revolver: 1 }
  it('chaque tenue a ses quatre poses de face, toutes différentes', () => {
    for (const skin of ['', ...SKINS.map((d) => d.id)] as const) {
      const poses = ['', '.spin', '.tip', '.draw'].map((part) => getDouble(levels, skin, part))
      for (const canvas of poses) expect([canvas.width, canvas.height], skin).toEqual([72, 92])
      expect(new Set(poses.map((c) => c.cells.join())).size, skin).toBe(4)
    }
  })
})
