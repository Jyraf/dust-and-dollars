import { fightStart, RAID, raidHp, shareAt } from '../content/raid'
import type { Raid, RaidFighter, RaidReply } from './raid'

/** Répétition du combat en coop (panneau debug) : trois faux coéquipiers, sans serveur. */
const BOTS = [
  { name: 'Mamie Gâchette', skin: 'redhead', gear: '3333333', perSecond: 9 },
  { name: 'Kevin l’Économe', skin: 'potato', gear: '1111111', perSecond: 6 },
  { name: 'Le Muet', skin: 'ronin', gear: '4444444', perSecond: 12 },
] as const
const WAIT_MS = 8_000

export function rehearse(me: Pick<RaidFighter, 'name' | 'skin' | 'gear'>, start = Date.now()): (damage: number, now?: number) => RaidReply {
  const startedAt = start - RAID.gatherMs + WAIT_MS
  let wonAt = 0, best = 0
  let last: Raid | null = null
  return (damage, now = Date.now()) => {
    if (wonAt && last) return { type: 'raid', now, raid: last }
    best = Math.max(best, damage)
    const seconds = Math.max(0, Math.min(RAID.fightMs, now - fightStart(startedAt))) / 1000
    const fighters: RaidFighter[] = [{ id: 'me', ...me, damage: best, me: true }, ...BOTS.map(({ perSecond, ...bot }, i) => ({ id: `bot${i}`, ...bot, damage: Math.floor(seconds * perSecond), me: false }))]
    const hp = raidHp(fighters.map((f) => ({ damage: f.damage, share: shareAt(startedAt, startedAt), seenAt: now })), startedAt, now)
    if (seconds > 0 && fighters.reduce((sum, f) => sum + f.damage, 0) >= hp) wonAt = now
    last = { startedAt, wonAt, hp, starter: BOTS[0].name, fighters: fighters.sort((a, b) => b.damage - a.damage) }
    return { type: 'raid', now, raid: last }
  }
}
