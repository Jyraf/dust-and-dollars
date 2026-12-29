import { PRESTIGE_NODES_BY_ID } from '../../content/prestigeNodes'
import { BUILDINGS } from '../../content/buildings'
import { POWER } from '../../content/mythicAllies'
import { EQUIPMENT_MAX_LEVEL } from '../../content/equipment'
import { TOWN_PREFIXES, TOWN_SUFFIXES } from '../../content/towns'
import { banditLevel, spawnBandit } from '../formulas/combat'
import { DECREE } from '../../content/laws'
import { hasDecree } from '../formulas/territory'
import { hasPower, mythicLevel, powerOf } from '../formulas/modifiers'
import { ingotBonus, ingotGain, quoteNode } from '../formulas/prestige'
import { pick, type Rng } from '../rng'
import { buildingLimit } from '../formulas/buildings'
import { addChests } from './trinkets'
import { createRunState } from '../state/initialState'
import type { GameState } from '../state/types'

/** Fondation d'une nouvelle ville (GDD §10). */

const NAME_ATTEMPTS = 50
const ROMAN: readonly (readonly [number, string])[] = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]

function roman(value: number): string {
  let left = value
  let text = ''
  for (const [amount, symbol] of ROMAN) {
    while (left >= amount) {
      text += symbol
      left -= amount
    }
  }
  return text
}

/** Nom jamais utilisé : on retire tant qu'il existe, puis on ajoute « II », « III »… en dernier recours. */
export function generateTownName(rng: Rng, used: readonly string[]): string {
  const taken = new Set(used)
  let name = ''
  for (let i = 0; i < NAME_ATTEMPTS; i++) {
    name = pick(rng, TOWN_PREFIXES) + pick(rng, TOWN_SUFFIXES)
    if (!taken.has(name)) return name
  }
  let n = 2
  while (taken.has(`${name} ${roman(n)}`)) n++
  return `${name} ${roman(n)}`
}

/** Place un bandit adapté à la renommée actuelle (celle des nœuds compte dès le premier tir). */
function withFreshBandit(state: GameState, rng: Rng): GameState {
  return { ...state, run: { ...state.run, bandit: spawnBandit(banditLevel(state), rng) } }
}

/** Arrivée dans une ville vide : seule la portée `run` repart de zéro. */
export function arrive(state: GameState, now: number, rng: Rng): GameState {
  const fresh = createRunState(now, rng)
  // Une pièce mythique ne se rachète pas : Billy la porte dès son arrivée.
  for (const id of Object.keys(fresh.equipment)) if (mythicLevel(state, id) > 0) fresh.equipment[id] = EQUIPMENT_MAX_LEVEL
  // Dynamite Dan mythique a déjà déblayé le terrain.
  if (hasPower(state, 'groundwork')) for (const { id } of BUILDINGS.slice(0, POWER.groundwork.kinds)) fresh.buildings[id] = Math.min(buildingLimit(state), powerOf(state, 'groundwork').count)
  // Les Prospecteurs s'ajoutent à ce qu'il a bâti.
  if (hasDecree(state, 'settlers')) for (const { id } of BUILDINGS.slice(0, DECREE.settlers.kinds)) fresh.buildings[id] = Math.min(buildingLimit(state), fresh.buildings[id] + DECREE.settlers.count)
  return withFreshBandit({ ...state, run: fresh }, rng)
}

/**
 * Encaisse les lingots et repart de zéro, avec une malle : seule la portée `run` est réinitialisée (GDD §10.2).
 * État inchangé si le gain est inférieur à 1 lingot.
 */
export function foundTown(state: GameState, now: number, rng: Rng): GameState {
  const gain = ingotGain(state)
  if (gain.lt(1)) return state
  const received = gain.add(ingotBonus(state))
  const { layer1, run } = state
  // Mabel ajoute une malle, et ses étoiles une chance d'une autre.
  const { chests } = powerOf(state, 'townChest'), extra = hasPower(state, 'townChest') ? Math.floor(chests) + (chests % 1 > 0 && rng() < chests % 1 ? 1 : 0) : 0
  const history = [
    ...layer1.history,
    {
      name: layer1.townName,
      number: layer1.townsFounded + 1,
      startedAt: run.startedAt,
      playTimeMs: run.stats.playTimeMs,
      earned: run.stats.earned,
      ingots: received,
    },
  ]
  return arrive(
    addChests({
      ...state,
      layer1: {
        ...layer1,
        ingots: layer1.ingots.add(received),
        ingotsEarned: layer1.ingotsEarned.add(gain),
        townsFounded: layer1.townsFounded + 1,
        townName: generateTownName(rng, history.map((town) => town.name)),
        history,
      },
    }, 1 + extra),
    now,
    rng,
  )
}

/** Achète le niveau suivant d'un nœud. État inchangé si c'est impossible. */
export function buyNode(state: GameState, nodeId: string): GameState {
  const def = PRESTIGE_NODES_BY_ID[nodeId]
  if (!def) return state
  const quote = quoteNode(state, def)
  if (!quote.affordable || quote.cost === null) return state
  const { layer1 } = state
  return {
    ...state,
    layer1: {
      ...layer1,
      ingots: layer1.ingots.sub(quote.cost),
      ingotsSpent: layer1.ingotsSpent.add(quote.cost),
      nodes: { ...layer1.nodes, [nodeId]: quote.level + 1 },
    },
  }
}
