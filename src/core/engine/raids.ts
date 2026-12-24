import { RAID_REWARD } from '../../content/events'
import { STAGES } from '../../content/raid'
import { SKINS_BY_ID } from '../../content/skins'
import type { Decimal } from '../numbers/decimal'
import type { GameState, RaidsState } from '../state/types'
import { creditEventGain, eventGain } from './events'
import { skinUnlocked } from './skins'
import { addChests } from './trinkets'

/** Récompenses du siège en coop (GDD §9.12). */
export interface RaidStageDue {
  stage: number
  /** Dégâts du joueur à cette étape. */
  damage: number
  /** Heure (serveur) où elle a cédé. */
  doneAt: number
}
export interface RaidReward {
  /** Étapes payées d'un coup. */
  stages: number
  gain: Decimal
  medals: number
  chest: boolean
}

const withRaids = (state: GameState, patch: Partial<RaidsState>): GameState => ({ ...state, permanent: { ...state.permanent, raids: { ...state.permanent.raids, ...patch } } })

/** Verse les étapes passées, une seule fois chacune, et seulement à qui y a tiré ; `null` s'il n'y a rien à verser. */
export function resolveRaid(state: GameState, dues: readonly RaidStageDue[], day: number): { state: GameState; reward: RaidReward } | null {
  const { raids } = state.permanent
  const fresh = dues.filter((due) => due.doneAt > raids.last && due.damage > 0)
  if (!fresh.length) return null
  const damage = fresh.reduce((sum, due) => sum + due.damage, 0)
  const gain = eventGain(state, RAID_REWARD.gain).mul(damage / RAID_REWARD.perDamage)
  const medals = fresh.reduce((sum, due) => sum + (RAID_REWARD.medals[due.stage] ?? 0), 0)
  const won = fresh.filter((due) => due.stage === STAGES - 1).length
  // Un changement de fuseau peut faire reculer le jour : pas de deuxième malle pour autant.
  const chest = won > 0 && day > raids.chestDay
  const paid = withRaids(creditEventGain(state, gain), {
    last: Math.max(...fresh.map((due) => due.doneAt)),
    chestDay: chest ? day : raids.chestDay,
    medals: raids.medals + medals,
    won: raids.won + won,
    damage: raids.damage + damage,
  })
  return { state: chest ? addChests(paid, RAID_REWARD.chests) : paid, reward: { stages: fresh.length, gain, medals, chest } }
}

/** Échange des médailles contre un skin. */
export function buySkin(state: GameState, id: string): GameState {
  const def = SKINS_BY_ID[id], { raids } = state.permanent
  if (def?.condition !== 'medals' || skinUnlocked(state, def) || raids.medals < def.value) return state
  return withRaids(state, { medals: raids.medals - def.value, skins: { ...raids.skins, [id]: 1 } })
}
