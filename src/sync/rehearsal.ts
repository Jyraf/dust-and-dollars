import { crowdOf, stageHp, STAGES } from '../content/raid'
import type { Raid, RaidBody, RaidDue, RaidFighter, RaidReply } from './raid'

/** Répétition du siège en coop (panneau debug) : trois faux coéquipiers, sans serveur, à la vraie durée. */
const BOTS = [
  { name: 'Mamie Gâchette', skin: 'redhead', gear: '3333333', perSecond: 24 },
  { name: 'Kevin l’Économe', skin: 'potato', gear: '1111111', perSecond: 20 },
  { name: 'Le Muet', skin: 'ronin', gear: '4444444', perSecond: 28 },
] as const

export function rehearse(me: Pick<RaidFighter, 'name' | 'skin' | 'gear'>, start = Date.now(), number = 1) {
  let id = start, last = start, stage = 0, dealt = 0, mine = 0, mineHere = 0
  let bots: number[] = BOTS.map(() => 0)
  const hp = () => stageHp(Math.min(stage, STAGES - 1), crowdOf([1, 1, 1, 1]), number)
  const call = (body: RaidBody | number, now = Date.now()): RaidReply => {
    const put = typeof body === 'number' ? null : body
    if (put?.start && stage >= STAGES) {
      ;[id, last, stage, dealt, mine, mineHere, bots] = [now, now, 0, 0, 0, 0, BOTS.map(() => 0)]
      number++
    }
    // Annoncées une seule fois : personne d'autre n'écoute.
    const dues: RaidDue[] = []
    if (stage < STAGES) {
      const seconds = Math.max(0, now - last) / 1000, added = put?.siege === id ? Math.max(0, put.damage - mine) : 0
      bots = bots.map((d, i) => d + seconds * BOTS[i].perSecond)
      dealt += added + BOTS.reduce((sum, bot) => sum + bot.perSecond * seconds, 0)
      mine += added
      mineHere += added
      if (dealt >= hp()) {
        if (mineHere > 0) dues.push({ stage, damage: mineHere, doneAt: now })
        stage++
        dealt = mineHere = 0
      }
    }
    last = now
    const fighters: RaidFighter[] = [{ id: 'me', ...me, damage: mine, here: true, me: true }, ...BOTS.map(({ name, skin, gear }, i) => ({ id: `bot${i}`, name, skin, gear, damage: Math.floor(bots[i]), here: true, me: false }))]
    const raid: Raid = { id, number, starter: BOTS[0].name, stage, hp: hp(), left: stage >= STAGES ? 0 : Math.ceil(hp() - dealt), fighters: fighters.sort((a, b) => b.damage - a.damage) }
    return { type: 'raid', now, raid, dues }
  }
  /** Il ne reste presque rien de l'étape. */
  const skip = () => { dealt = Math.max(dealt, hp() - 60) }
  return { call, skip }
}
