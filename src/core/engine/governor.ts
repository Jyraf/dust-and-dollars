import { DECREES, GOVERNOR, LAW_CLASHES, LAWS_BY_ID, type DecreeId, type LawId } from '../../content/laws'
import { BUILDINGS_BY_ID } from '../../content/buildings'
import { isForSale } from '../formulas/buildings'
import { isBuilt } from '../formulas/modifiers'
import { ingotGain } from '../formulas/prestige'
import { hasDecree, territoriesLeft } from '../formulas/territory'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import { createLayer1State } from '../state/initialState'
import type { GameState } from '../state/types'
import { arrive, generateTownName } from './prestige'

/** Départ vers un nouveau territoire (GDD §10.7). */

/** L'Union ne reçoit que ceux qui ont mené la Ligne jusqu'à l'océan. */
export const governorOpen = (state: GameState): boolean => isBuilt(state, GOVERNOR.station)

/** Lingots gagnés dans ce territoire, ceux de la ville en cours compris. */
export const territoryIngots = (state: GameState): Decimal => state.layer1.ingotsEarned.add(ingotGain(state))

/** 100 000 lingots → 1, 300 000 → 2, 900 000 → 3… */
export function signaturesFor(ingots: Decimal): number {
  if (ingots.lt(GOVERNOR.firstIngots)) return 0
  // La petite marge absorbe l'arrondi du logarithme aux valeurs exactes.
  return 1 + Math.floor(ingots.div(GOVERNOR.firstIngots).log(GOVERNOR.step) + 1e-9)
}
/** Lingots à atteindre pour `count` signatures. */
export const ingotsForSignatures = (count: number): Decimal => new Decimal(GOVERNOR.step).pow(count - 1).mul(GOVERNOR.firstIngots)

export const isLawUnlocked = (state: GameState, id: LawId): boolean => LAWS_BY_ID[id].cost === 0 || (state.permanent.governor.unlocked[id] ?? 0) > 0
/** Signatures à payer pour voter ces lois. */
export const lawsCost = (state: GameState, laws: readonly LawId[]): number => laws.reduce((sum, id) => sum + (isLawUnlocked(state, id) ? 0 : LAWS_BY_ID[id].cost), 0)
export const lawsClash = (laws: readonly LawId[]): boolean => LAW_CLASHES.some((pair) => pair.every((id) => laws.includes(id)))

/** Lois qu'on peut voter au plus : le troisième siège est facultatif, chaque loi a son défaut. */
export const seats = (state: GameState): number => GOVERNOR.seats + (hasDecree(state, 'thirdSeat') ? 1 : 0)

/** Signe un décret avec les signatures en poche. État inchangé si c'est impossible. */
export function signDecree(state: GameState, id: DecreeId): GameState {
  const def = DECREES.find((d) => d.id === id), { governor } = state.permanent
  if (!def || !governorOpen(state) || hasDecree(state, id) || governor.signatures < def.cost) return state
  return { ...state, permanent: { ...state.permanent, governor: { ...governor, signatures: governor.signatures - def.cost, unlocked: { ...governor.unlocked, [id]: 1 } } } }
}

export interface Ballot {
  laws: LawId[]
  /** Bâtiment choisi pour « Monopole » ; vide sinon. */
  monopoly: string
}
export type BallotError = 'seats' | 'clash' | 'building' | 'signatures'

/** Ce qui empêche de partir avec ces votes, ou null. */
export function ballotError(state: GameState, { laws, monopoly }: Ballot): BallotError | null {
  if (laws.length < GOVERNOR.seats || laws.length > seats(state) || new Set(laws).size !== laws.length || laws.some((id) => !Object.hasOwn(LAWS_BY_ID, id))) return 'seats'
  if (lawsClash(laws)) return 'clash'
  if (laws.includes('monopoly') && !(BUILDINGS_BY_ID[monopoly] && isForSale(state, BUILDINGS_BY_ID[monopoly]))) return 'building'
  return lawsCost(state, laws) > state.permanent.governor.signatures + signaturesFor(territoryIngots(state)) ? 'signatures' : null
}

export const canLeave = (state: GameState): boolean => governorOpen(state) && signaturesFor(territoryIngots(state)) > 0

/** Quitte le territoire : `run` et `layer1` repartent de zéro, tout le reste demeure. État inchangé si c'est impossible. */
export function leaveTerritory(state: GameState, ballot: Ballot, now: number, rng: Rng): GameState {
  if (!canLeave(state) || ballotError(state, ballot)) return state
  const { layer1, permanent } = state
  const { governor, stats } = permanent
  const ingots = territoryIngots(state), signatures = signaturesFor(ingots)
  const unlocked = { ...governor.unlocked }, left = governor.signatures + signatures - lawsCost(state, ballot.laws)
  for (const id of ballot.laws) if (LAWS_BY_ID[id].cost > 0) unlocked[id] = 1
  return arrive({
    ...state,
    layer1: {
      ...createLayer1State(),
      townName: generateTownName(rng, [layer1.townName, ...layer1.history.map((town) => town.name)]),
      laws: [...ballot.laws],
      monopoly: ballot.laws.includes('monopoly') ? ballot.monopoly : '',
      startedPlayMs: stats.playTimeMs,
    },
    permanent: {
      ...permanent,
      governor: {
        ...governor,
        signatures: left,
        // De quoi signer un décret : le bureau rappelle le Gouverneur.
        seen: DECREES.some(({ id, cost }) => !hasDecree(state, id) && cost <= left) ? 0 : 1,
        unlocked,
        towns: governor.towns + layer1.townsFounded,
        ingots: governor.ingots.add(ingots),
        archive: [...governor.archive, { number: territoriesLeft(state) + 1, laws: layer1.laws, monopoly: layer1.monopoly, towns: layer1.townsFounded + 1, ingots, signatures, playTimeMs: stats.playTimeMs - layer1.startedPlayMs, endedAt: now }],
      },
    },
  }, now, rng)
}
