import { EQUIPMENT_MAX_LEVEL } from '../../content/equipment'
import { MYTHICS, MYTHICS_BY_ID } from '../../content/mythic'
import { mythicLevel } from '../formulas/modifiers'
import { forgeAmount, forgeCost, forgeLock, forgeMissing, forgeReady } from '../formulas/mythic'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'

/** Verse une part de la bourse dans la Forge (GDD §5.10). Acquis pour toujours, même en changeant de ville. */
export function payForge(state: GameState, share: number): GameState {
  const amount = forgeAmount(state, share)
  if (amount.lte(0)) return state
  // Le dernier versement tombe juste, sans reste d'arrondi.
  const forge = amount.gte(forgeMissing(state)) ? forgeCost(state) : state.permanent.forge.add(amount)
  return { ...state, run: { ...state.run, dollars: Decimal.max(0, state.run.dollars.sub(amount)) }, permanent: { ...state.permanent, forge } }
}

/** Cagnotte pleine : forge la pièce choisie, ou son étoile suivante. État inchangé si c'est impossible. */
export function forgeMythic(state: GameState, id: string): GameState {
  if (!MYTHICS_BY_ID[id] || !forgeReady(state) || forgeLock(state, id)) return state
  const { permanent } = state
  return { ...state, permanent: { ...permanent, forge: new Decimal(0), mythics: { ...permanent.mythics, [id]: mythicLevel(state, id) + 1 } } }
}

/** Debug : remplit la cagnotte, donne les huit pièces (puis une étoile à chacune), ou remet tout à zéro. */
export function debugForge(state: GameState, action: 'pay' | 'all' | 'reset'): GameState {
  const { permanent, layer1, run } = state
  if (action === 'pay') return { ...state, layer1: { ...layer1, townsFounded: Math.max(6, layer1.townsFounded) }, permanent: { ...permanent, forge: forgeCost(state) } }
  const give = action === 'all'
  return {
    ...state,
    run: give ? { ...run, equipment: Object.fromEntries(Object.keys(run.equipment).map((id) => [id, EQUIPMENT_MAX_LEVEL])) } : run,
    permanent: { ...permanent, forge: new Decimal(0), mythics: Object.fromEntries(MYTHICS.map(({ id }) => [id, give ? mythicLevel(state, id) + 1 : 0])) },
  }
}
