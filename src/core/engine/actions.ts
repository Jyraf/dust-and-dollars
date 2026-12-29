import { EQUIPMENT, EQUIPMENT_BY_ID, EQUIPMENT_MAX_LEVEL } from '../../content/equipment'
import { MYTHIC } from '../../content/mythic'
import { quoteEquipment } from '../formulas/equipment'
import { BUILDINGS, BUILDINGS_BY_ID } from '../../content/buildings'
import { buildingLimit, isForSale, quotePurchase } from '../formulas/buildings'
import { banditLevel, bountyFor, critChance, goldenChance, shotProduction, spawnBandit } from '../formulas/combat'
import { critMultiplier, goldenSecondsBonus, hasPower, mythicValue, powerOf, trinketValue } from '../formulas/modifiers'
import { shotsPay } from '../formulas/territory'
import { CHESTS } from '../../content/trinkets'
import { eventGain } from './events'
import { addChests } from './trinkets'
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
  /** Il a laissé une malle. */
  chest: boolean
  /** Explosion du Bâton de dynamite, comprise dans `bounty`. */
  blast: Decimal | null
  /** La Balle en argent a fait mouche. */
  silver: boolean
  /** Bandits abattus d'un coup par la rafale de l'Arme mythique ; 1 = tir ordinaire. */
  volley: number
  /** Un allié mythique y a mis du sien (GDD §6.8), ou le serpent : le plus gros effet du tir. */
  power: 'bullet' | 'chain' | 'superCrit' | 'venom' | 'twice' | null
}

/** Gros lot d'un bandit en or, hors bonus temporaires (GDD §3.7). */
export const goldenGain = (state: GameState): Decimal => eventGain(state, { ...BALANCE.goldenGain, productionSeconds: BALANCE.goldenGain.productionSeconds + goldenSecondsBonus(state) })

/** Explosion du Bâton de dynamite, hors bonus temporaires ; zéro sans lui (GDD §5.9). */
export const dynamiteGain = (state: GameState): Decimal => {
  const productionSeconds = trinketValue(state, 'dynamite')
  return productionSeconds > 0 ? eventGain(state, { productionSeconds, bounties: 0 }) : new Decimal(0)
}

/** Un tir, un bandit abattu (GDD §3). `withProduction` : ce tir a droit à la part de production (limite par seconde). */
export function clickBandit(state: GameState, rng: Rng, withProduction = true): ClickResult {
  const crit = rng() < critChance(state)
  const shots = state.permanent.stats.clicks + 1
  const volley = withProduction && shots % MYTHIC.volleyEvery === 0 ? Math.max(1, mythicValue(state, 'volley')) : 1
  const base = (withProduction ? bountyFor(state).add(shotProduction(state)) : bountyFor(state)).mul(volley)
  const golden = state.run.bandit.golden ? goldenGain(state) : null
  const lit = withProduction && shots % CHESTS.dynamiteShots === 0 && trinketValue(state, 'dynamite') > 0
  const blast = lit ? dynamiteGain(state) : null
  const chest = golden !== null && rng() < CHESTS.goldenChance + trinketValue(state, 'chestChance')
  // Balle en argent : un critique, parfois, en vaut dix.
  const silverChance = crit && withProduction ? trinketValue(state, 'silverBullet') : 0
  const silver = silverChance > 0 && rng() < silverChance
  // Alliés mythiques : comme la part de production, réservé aux tirs sous la limite des autoclickers.
  const superCrit = crit && withProduction && hasPower(state, 'superCrit') && (state.permanent.stats.crits + 1) % powerOf(state, 'superCrit').every === 0
  const bullet = withProduction && hasPower(state, 'bullet') && (state.permanent.powers.bullet ?? 0) >= powerOf(state, 'bullet').everyMs
  const twice = withProduction && hasPower(state, 'twice') && rng() < powerOf(state, 'twice').chance
  // Le serpent a mordu ce bandit : il ne bouge plus (GDD §6.7).
  const venom = withProduction ? (state.permanent.powers.venom ?? 0) : 0
  const boost = (superCrit ? powerOf(state, 'superCrit').mult : 1) * (bullet ? powerOf(state, 'bullet').mult : 1) * (twice ? 2 : 1) * (venom || 1)
  const chained = golden !== null && withProduction && hasPower(state, 'chain') ? base.mul(powerOf(state, 'chain').bandits) : null
  const bounty = (crit ? base.mul(critMultiplier(state) * (silver ? CHESTS.silverMult : 1)) : base).mul(boost).add(golden ?? 0).add(chained ?? 0).add(blast ?? 0).mul(shotsPay(state) ? 1 : 0)
  const level = banditLevel(state)
  const { stats } = state.run
  const perm = state.permanent.stats
  const next: GameState = {
      ...state,
      run: {
        ...state.run,
        dollars: state.run.dollars.add(bounty),
        // L'avis de recherche se compte en bandits abattus.
        buffs: { ...state.run.buffs, wanted: Math.max(0, state.run.buffs.wanted - 1) },
        // Comme la part de production, l'or ne suit pas les autoclickers au-delà de la limite.
        bandit: { ...spawnBandit(level, rng), golden: withProduction && rng() < Math.max(goldenChance(state), golden ? trinketValue(state, 'goldenAgain') : 0) },
        streak: Math.min(BALANCE.streakShots, state.run.streak + 1),
        stats: {
          ...stats,
          clicks: stats.clicks + 1,
          kills: stats.kills + volley,
          crits: stats.crits + (crit ? 1 : 0),
          msSinceLastClick: 0,
          earned: stats.earned.add(bounty),
          earnedFromClicks: stats.earnedFromClicks.add(bounty),
        },
      },
      layer1: { ...state.layer1, earned: state.layer1.earned.add(bounty) },
      permanent: {
        ...state.permanent,
        powers: bullet || venom ? { ...state.permanent.powers, ...(bullet && { bullet: 0 }), ...(venom && { venom: 0 }) } : state.permanent.powers,
        stats: {
          ...perm,
          clicks: perm.clicks + 1,
          kills: perm.kills + volley,
          crits: perm.crits + (crit ? 1 : 0),
          totalEarned: perm.totalEarned.add(bounty),
          bestBounty: Decimal.max(perm.bestBounty, bounty),
          maxBanditLevel: Math.max(perm.maxBanditLevel, level),
        },
      },
  }
  return { state: chest ? addChests(next, 1) : next, crit, bounty, golden, chest, blast, silver, volley, power: bullet ? 'bullet' : chained ? 'chain' : superCrit ? 'superCrit' : venom ? 'venom' : twice ? 'twice' : null }
}

/** Achat de bâtiments selon le mode ×1 / ×10 / ×100 / Max. Renvoie l'état inchangé si inabordable. */
export function buyBuilding(state: GameState, buildingId: string, mode: BuyMode): GameState {
  const def = BUILDINGS_BY_ID[buildingId]
  if (!def || !isForSale(state, def)) return state
  const quote = quotePurchase(state, def, mode)
  if (!quote.affordable) return state
  const owned = state.run.buildings[def.id] ?? 0, limit = buildingLimit(state)
  const revealed = state.permanent.revealedBuildings.includes(def.id)
    ? state.permanent.revealedBuildings
    : [...state.permanent.revealedBuildings, def.id]
  // Le Maire mythique : un bâtiment acheté sur dix est offert.
  const bought = state.run.stats.buildingsBought
  const { every } = powerOf(state, 'bribe')
  const gift = hasPower(state, 'bribe') ? Math.floor((bought + quote.amount) / every) - Math.floor(bought / every) : 0
  const spent = recordSpending(state, quote.cost, quote.amount)
  return {
    ...spent,
    run: {
      ...spent.run,
      dollars: state.run.dollars.sub(quote.cost),
      buildings: { ...state.run.buildings, [def.id]: Math.min(limit, owned + quote.amount + gift) },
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
    layer1: { ...state.layer1, earned: state.layer1.earned.add(amount) },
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
