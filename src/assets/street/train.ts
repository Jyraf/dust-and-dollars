import { Canvas } from '../sprites/canvas'

const LOCO = [
  '...............................kkkkk....',
  '...............................kdsdk....',
  '................................kdk.....',
  '.kkkkkkkkkkkkkk.................kdk.....',
  'krrlrrrrrrrrrrrk......kkkk......kdk.....',
  '.kkkkkkkkkkkkkk......kyywyk.kkk.kdk.....',
  '..krkkkkkrkkrk.......kyyyyk.kyk.kdk.....',
  '..krkwwwkrkwrk.kkkkkkkkkkkkkkkkkdddkkk..',
  '..krkwyykrkyrk.kssysssssyssssssyssssyk..',
  '..krkkkkkrkkrk.kddyssdddyddddddyddddykk.',
  '..krrrrrrrrrrkkkddydddddyddddddyddddykwk',
  '..kyyyyyyyyyykddddydddddyddddddyddddykwk',
  '..krrrrrrrrrrkdddeyeeeeeyeeeeeeyeeeeykk.',
  '..krrrrrrrrrrkeeeeyeeeeeyeeeeeeyeeeeyk..',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  '.kRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRk.',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkrrk',
  '...kyyk..kyyk...kyrryk.kyrryk.kyrryk.krr',
  '..kykkyk.ykkyk..yrkkry.yrkkry.yrkkry..kr',
  '..kykkyk.ykkyk..ssssssssssssssssskry...k',
  '...kyyk..kyyk...kyrryk.kyrryk.kyrryk....',
]
const LOCO_COLORS = { k: '#241418', d: '#4a5262', s: '#8690a4', e: '#353a48', y: '#f0b83c', w: '#fff0b8', r: '#cc4030', l: '#f07050', R: '#a02c24' }
const WAGON = [
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  'kllllllllllllllllllllllllllllk',
  '.kmmkmmmmmmkmmmmmmkmmmmmmkmmk.',
  '.kmmkwwyyymkmwwyyykmwwyyymkmmk',
  '.kmmkwyyyymkmwyyyykmwyyyymkmmk',
  '.kmmkmmmmmmkmmmmmmkmmmmmmkmmkk',
  '.kddkddddddkddddddkddddddkddk.',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  '...kkkk................kkkk...',
  '..kyssyk..............kyssyk..',
  '..kyssyk..............kyssyk..',
  '...kkkk................kkkk...',
]
const WAGON_COLORS = { k: '#241418', l: '#e08a4a', m: '#b8562c', d: '#8a3c20', w: '#fff0b8', y: '#ffc85a', s: '#8690a4' }

const GOLD_WAGON = { ...WAGON_COLORS, l: '#ffe28a', m: '#e0a92e', d: '#a87820' }
const GOLD_LOCO = { ...LOCO_COLORS, d: '#c8922a', s: '#ffe28a', e: '#8a6018', y: '#fff0b8' }

/** Le train du viaduc : la locomotive, tournée vers la droite, et ses wagons, qui se dorent aux paliers 7 et 8. */
export function trainCanvas(tier: number): Canvas {
  const wagons = Math.min(5, tier + 1)
  const s = new Canvas(wagons * 32 + 41, 21)
  for (let i = 0; i < wagons; i++) s.stamp(i * 32, 9, WAGON, tier >= 7 ? GOLD_WAGON : WAGON_COLORS)
  return s.stamp(wagons * 32, 0, LOCO, tier >= 8 ? GOLD_LOCO : LOCO_COLORS)
}
