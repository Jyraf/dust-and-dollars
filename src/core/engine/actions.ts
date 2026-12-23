import { EQUIPMENT, EQUIPMENT_BY_ID, EQUIPMENT_MAX_LEVEL } from '../../content/equipment'
import { quoteEquipment } from '../formulas/equipment'
import { BUILDINGS, BUILDINGS_BY_ID } from '../../content/buildings'
import { quotePurchase } from '../formulas/buildings'
import { banditLevel, bountyFor, critChance, goldenChance, shotProduction, spawnBandit } from '../formulas/combat'
import { goldenSecondsBonus } from '../formulas/modifiers'
import { eventGain } from './events'
import { BALANCE } from '../../content/balance'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { BuyMode, GameState, Settings } from '../state/types'

export interface ClickResult {
  state: GameState
  crit: boolean
  /** Dollars encaissés : prime et part de production, critique compris. */
  bounty: Decimal
  /** C'était un bandit en or : son gros lot, compris dans `bounty`. */
  golden: Decimal | null
}

/** Gros lot d'un bandit en or, hors bonus temporaires (GDD §3.7). */
export const goldenGain = (state: GameState): Decimal => eventGain(state, { ...BALANCE.goldenGain, productionSeconds: BALANCE.goldenGain.productionSeconds + goldenSecondsBonus(state) })

/** Un tir, un bandit abattu (GDD §3). `withProduction` : ce tir a droit à la part de production (limite par seconde). */
export function clickBandit(state: GameState, rng: Rng, withProduction = true): ClickResult {
  const crit = rng() < critChance(state)
  const base = withProduction ? bountyFor(state).add(shotProduction(state)) : bountyFor(state)
  const golden = state.run.bandit.golden ? goldenGain(state) : null
  const bounty = (crit ? base.mul(BALANCE.critMultiplier) : base).add(golden ?? 0)
  const level = banditLevel(state)
  const { stats } = state.run
  const perm = state.permanent.stats
  return {
    state: {
      ...state,
      run: {
        ...state.run,
        dollars: state.run.dollars.add(bounty),
        // L'avis de recherche se compte en bandits abattus.
        buffs: { ...state.run.buffs, wanted: Math.max(0, state.run.buffs.wanted - 1) },
        // Comme la part de production, l'or ne suit pas les autoclickers au-delà de la limite.
        bandit: { ...spawnBandit(level, rng), golden: withProduction && rng() < goldenChance(state) },
        streak: Math.min(BALANCE.streakShots, state.run.streak + 1),
        stats: {
          ...stats,
          clicks: stats.clicks + 1,
          kills: stats.kills + 1,
          crits: stats.crits + (crit ? 1 : 0),
          msSinceLastClick: 0,
          earned: stats.earned.add(bounty),
          earnedFromClicks: stats.earnedFromClicks.add(bounty),
        },
      },
      permanent: {
        ...state.permanent,
        stats: {
          ...perm,
          clicks: perm.clicks + 1,
          kills: perm.kills + 1,
          crits: perm.crits + (crit ? 1 : 0),
          totalEarned: perm.totalEarned.add(bounty),
          bestBounty: Decimal.max(perm.bestBounty, bounty),
          maxBanditLevel: Math.max(perm.maxBanditLevel, level),
        },
      },
    },
    crit,
    bounty,
    golden,
  }
}

/** Achat de bâtiments selon le mode ×1 / ×10 / ×100 / Max. Renvoie l'état inchangé si inabordable. */
export function buyBuilding(state: GameState, buildingId: string, mode: BuyMode): GameState {
  const def = BUILDINGS_BY_ID[buildingId]
  if (!def) return state
  const quote = quotePurchase(state, def, mode)
  if (!quote.affordable) return state
  const owned = state.run.buildings[def.id] ?? 0
  const revealed = state.permanent.revealedBuildings.includes(def.id)
    ? state.permanent.revealedBuildings
    : [...state.permanent.revealedBuildings, def.id]
  const spent = recordSpending(state, quote.cost, quote.amount)
  return {
    ...spent,
    run: {
      ...spent.run,
      dollars: state.run.dollars.sub(quote.cost),
      buildings: { ...state.run.buildings, [def.id]: owned + quote.amount },
    },
    permanent: { ...spent.permanent, revealedBuildings: revealed },
  }
}

export function setBuyMode(state: GameState, buyMode: BuyMode): GameState {
  return { ...state, permanent: { ...state.permanent, settings: { ...state.permanent.settings, buyMode } } }
}

/** Debug : ajoute des dollars (comptés comme gagnés, pour déclencher les déblocages). */
export function debugAddDollars(state: GameState, amount: Decimal): GameState {
  return {
    ...state,
    run: {
      ...state.run,
      dollars: state.run.dollars.add(amount),
      stats: { ...state.run.stats, earned: state.run.stats.earned.add(amount) },
    },
    permanent: {
      ...state.permanent,
      stats: { ...state.permanent.stats, totalEarned: state.permanent.stats.totalEarned.add(amount) },
    },
  }
}

export function updateSettings(state: GameState, patch: Partial<Settings>): GameState {
  return { ...state, permanent: { ...state.permanent, settings: { ...state.permanent.settings, ...patch } } }
}

/** Debug : révèle tous les bâtiments et emplacements (comme si la ville avait gagné de quoi les voir), sans donner d'argent. */
export function debugRevealAll(state: GameState): GameState {
  const goal = Math.max(...BUILDINGS.map((b) => b.baseCost), ...EQUIPMENT.map((e) => e.costs[0]))
  return {
    ...state,
    run: { ...state.run, stats: { ...state.run.stats, earned: Decimal.max(state.run.stats.earned, goal) } },
    permanent: { ...state.permanent, revealedBuildings: BUILDINGS.map((b) => b.id) },
  }
}

export function debugMaxEquipment(state: GameState): GameState {
  return { ...state, run: { ...state.run, equipment: Object.fromEntries(EQUIPMENT.map((e) => [e.id, EQUIPMENT_MAX_LEVEL])) } }
}

export function unlockDebug(state: GameState): GameState {
  return {
    ...state,
    permanent: { ...state.permanent, settings: { ...state.permanent.settings, debugUnlocked: true } },
  }
}

/** Achat du niveau suivant d'un emplacement d'équipement (GDD §5). État inchangé si impossible. */
export function buyEquipment(state: GameState, slotId: string): GameState {
  const def = EQUIPMENT_BY_ID[slotId]
  if (!def) return state
  const quote = quoteEquipment(state, def)
  if (quote.nextLevel === null || quote.cost === null || !quote.affordable) return state
  const spent = recordSpending(state, quote.cost, 0)
  return {
    ...spent,
    run: {
      ...spent.run,
      dollars: state.run.dollars.sub(quote.cost),
      equipment: { ...state.run.equipment, [def.id]: quote.nextLevel },
    },
  }
}

/** Comptabilise une dépense (et des bâtiments achetés) dans les stats de la ville et globales. */
function recordSpending(state: GameState, cost: Decimal, buildings: number): GameState {
  return {
    ...state,
    run: {
      ...state.run,
      stats: {
        ...state.run.stats,
        spent: state.run.stats.spent.add(cost),
        buildingsBought: state.run.stats.buildingsBought + buildings,
      },
    },
    permanent: {
      ...state.permanent,
      stats: {
        ...state.permanent.stats,
        totalSpent: state.permanent.stats.totalSpent.add(cost),
        buildingsBought: state.permanent.stats.buildingsBought + buildings,
      },
    },
  }
}

/** Clic sur Dusty Billy lui-même (succès secret « Arrête de me chatouiller »). */
export function clickBilly(state: GameState): GameState {
  return {
    ...state,
    permanent: {
      ...state.permanent,
      stats: { ...state.permanent.stats, billyClicks: state.permanent.stats.billyClicks + 1 },
    },
  }
}

/** Ouverture du panneau debug (succès secret « Shérif corrompu »). */
export function markDebugOpened(state: GameState): GameState {
  if (state.permanent.stats.debugOpened >= 1) return state
  return {
    ...state,
    permanent: { ...state.permanent, stats: { ...state.permanent.stats, debugOpened: 1 } },
  }
}
