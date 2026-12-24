import { expect, it } from 'vitest'
import { SKINS } from '../../content/skins'
import { Canvas } from './canvas'
import { BANDIT_POSES, BILLY_POSES, BILLY_SPINS, getBandit, getBilly, getBillyPose } from './index'
import { blink, breathe, difference, strip } from './puppet'

const LEVELS = { pants: 0, boots: 0, vest: 0, belt: 0, scarf: 0, hat: 0, revolver: 0 }
const row = (c: Canvas, y: number) => c.cells.slice(y * c.width, (y + 1) * c.width).join()

it('respirer baisse le buste d’un pixel et laisse les bottes au sol', () => {
  const billy = getBilly(LEVELS), dip = breathe(billy, 40)
  expect(row(dip, 21)).toBe(row(billy, 20))
  for (let y = 41; y < billy.height; y++) expect(row(dip, y)).toBe(row(billy, y))
})

it('cligner ne touche que quelques pixels, et rien s’il n’y a pas d’œil', () => {
  const face = new Canvas(6, 4).stamp(0, 0, ['ssssss', 'swsswS', 'ssssss', 'ssssss'], { s: '#c08050', S: '#c08050', w: '#ffffff' })
  expect(blink(face, '#ffffff', 0, 3).cells).not.toContain('#ffffff')
  expect(blink(face, '#123456', 0, 3)).toBe(face)
})

it('le chapeau seul est ce qui manque à la tête nue, et la planche aligne les images', () => {
  const full = new Canvas(3, 2).stamp(0, 0, ['hhh', '.s.'], { h: '#111111', s: '#eeeeee' }), bare = new Canvas(3, 2).stamp(0, 0, ['...', '.s.'], { s: '#eeeeee' })
  expect(difference(full, bare, 2).cells.filter(Boolean)).toEqual(['#111111', '#111111', '#111111'])
  const both = strip([full, bare])
  expect([both.width, both.height, both.get(4, 1), both.get(4, 0) || null]).toEqual([6, 2, '#eeeeee', null])
})

it('Billy garde sa taille dans toutes les poses, quelle que soit la tenue', () => {
  for (const skin of ['', ...SKINS.map((s) => s.id)] as const) {
    const rest = getBillyPose(LEVELS, skin, '')
    for (const pose of [...BILLY_POSES, ...BILLY_SPINS]) {
      const canvas = getBillyPose(LEVELS, skin, pose)
      expect(canvas.height, `${skin} ${pose}`).toBe(rest.height)
      // Les bottes ne glissent pas
      expect(canvas.get(33, canvas.height - 3) || '', `${skin} ${pose}`).toBe(rest.get(33, rest.height - 3) || '')
    }
    expect(getBillyPose(LEVELS, skin, 'dip').cells.join()).not.toBe(rest.cells.join())
  }
})

it('le recul relève le canon au lieu de le baisser', () => {
  const top = (c: Canvas) => { for (let y = 0; y < c.height; y++) for (let x = 34; x < c.width; x++) if (c.get(x, y)) return y; return c.height }
  expect(top(getBillyPose(LEVELS, '', 'kick'))).toBeLessThan(top(getBillyPose(LEVELS, '', '')))
})

it('chaque bandit a ses poses, sa tête nue et son chapeau, à la même taille', () => {
  for (const golden of [false, true]) for (let i = 0; i < 12; i++) {
    const rest = getBandit('cattleRustler', i, i * 3, golden)
    for (const pose of [...BANDIT_POSES, 'bare', 'hat'] as const) {
      const canvas = getBandit('cattleRustler', i, i * 3, golden, pose)
      expect([canvas.width, canvas.height]).toEqual([rest.width, rest.height])
      expect(canvas.cells.some(Boolean), pose).toBe(true)
    }
  }
})
