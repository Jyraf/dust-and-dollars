import { CONTRACT, CONTRACT_FAMILIES, CONTRACTS_BY_ID } from '../../content/contracts'
import type { GameState } from '../state/types'
import { creditEventGain, eventGain } from './events'
import { isBuilt } from './line'
import { addChests } from './trinkets'

/** Contrats du jour (GDD §10.9), ouverts par la gare du Grand Canyon. */

/** Numéro du jour, à l'heure de l'appareil : les contrats changent à minuit. */
export const dayNumber = (now: number, offsetMinutes = new Date(now).getTimezoneOffset()): number => Math.floor((now - offsetMinutes * 60_000) / 86_400_000)

/** Chaque famille tourne à son rythme : les trois mêmes contrats ne reviennent pas ensemble avant longtemps. */
export const contractsOf = (day: number): string[] => CONTRACT_FAMILIES.map((family, i) => family[Math.floor(day / (i === 2 ? family.length : 1)) % family.length].id)

export const contractProgress = (state: GameState, id: string): number => {
  const { goal, value } = CONTRACTS_BY_ID[id]
  const { base, done } = state.permanent.contracts
  return done[id] ? goal : Math.max(0, Math.min(goal, value(state) - (base[id] ?? 0)))
}

/** Change les contrats au nouveau jour, et paie ceux qui viennent d'être remplis. */
export function advanceContracts(state: GameState, day: number): { state: GameState; done: string[]; chest: boolean } {
  if (!isBuilt(state, 'canyon')) return { state, done: [], chest: false }
  if (state.permanent.contracts.day !== day) {
    const base = Object.fromEntries(contractsOf(day).map((id) => [id, CONTRACTS_BY_ID[id].value(state)]))
    return { state: { ...state, permanent: { ...state.permanent, contracts: { ...state.permanent.contracts, day, base, done: {} } } }, done: [], chest: false }
  }
  const ids = contractsOf(day)
  const { contracts } = state.permanent
  const fresh = ids.filter((id) => !contracts.done[id] && contractProgress(state, id) >= CONTRACTS_BY_ID[id].goal)
  if (fresh.length === 0) return { state, done: [], chest: false }
  const done = { ...contracts.done, ...Object.fromEntries(fresh.map((id) => [id, 1])) }
  const paid = creditEventGain(state, eventGain(state, CONTRACT.gain).mul(fresh.length))
  const next = { ...paid, permanent: { ...paid.permanent, contracts: { ...contracts, done, total: contracts.total + fresh.length } } }
  const chest = ids.every((id) => done[id])
  return { state: chest ? addChests(next, CONTRACT.chests) : next, done: fresh, chest }
}
