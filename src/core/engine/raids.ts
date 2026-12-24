import { RAID_REWARD } from '../../content/events'
import { RAID } from '../../content/raid'
import { SKINS_BY_ID } from '../../content/skins'
import type { Decimal } from '../numbers/decimal'
import type { GameState, RaidsState } from '../state/types'
import { creditEventGain, eventGain } from './events'
import { skinUnlocked } from './skins'
import { addChests } from './trinkets'

/** Récompenses du combat en coop (GDD §9.12). */
export interface RaidOutcome {
  /** Heure de l'alerte : identifie le combat. */
  startedAt: number
  won: boolean
  damage: number
  /** Ceux qui ont tiré au moins une fois, sans compter le joueur. */
  friends: number
}
export interface RaidReward {
  gain: Decimal
  medals: number
  chest: boolean
  record: boolean
}

const withRaids = (state: GameState, patch: Partial<RaidsState>): GameState => ({ ...state, permanent: { ...state.permanent, raids: { ...state.permanent.raids, ...patch } } })

/** Verse les récompenses, une seule fois par combat, et seulement à qui a tiré ; `null` s'il n'y a rien à verser. */
export function resolveRaid(state: GameState, { startedAt, won, damage, friends }: RaidOutcome, day: number): { state: GameState; reward: RaidReward } | null {
  const { raids } = state.permanent
  // Une récompense par heure, même en passant d'un groupe à l'autre.
  if (damage <= 0 || (raids.last > 0 && startedAt < raids.last + RAID.everyMs)) return null
  const bonus = 1 + RAID_REWARD.friendBonus * Math.min(RAID_REWARD.friendsMax, friends)
  const gain = eventGain(state, won ? RAID_REWARD.win : RAID_REWARD.lose).mul(won ? bonus : 1)
  const medals = won ? RAID_REWARD.medals.win : RAID_REWARD.medals.lose
  // Un changement de fuseau peut faire reculer le jour : pas de deuxième malle pour autant.
  const chest = won && day > raids.chestDay
  const paid = withRaids(creditEventGain(state, gain), {
    last: startedAt,
    chestDay: chest ? day : raids.chestDay,
    medals: raids.medals + medals,
    won: raids.won + (won ? 1 : 0),
    lost: raids.lost + (won ? 0 : 1),
    bestDamage: Math.max(raids.bestDamage, damage),
  })
  return { state: chest ? addChests(paid, RAID_REWARD.chests) : paid, reward: { gain, medals, chest, record: damage > raids.bestDamage } }
}

/** Échange des médailles contre un skin. */
export function buySkin(state: GameState, id: string): GameState {
  const def = SKINS_BY_ID[id], { raids } = state.permanent
  if (def?.condition !== 'medals' || skinUnlocked(state, def) || raids.medals < def.value) return state
  return withRaids(state, { medals: raids.medals - def.value, skins: { ...raids.skins, [id]: 1 } })
}
