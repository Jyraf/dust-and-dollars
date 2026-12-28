import { CHESTS, RARITIES, TRINKET_MAX_LEVEL, TRINKET_SLOTS, TRINKETS, TRINKETS_BY_ID, type Rarity, type TrinketDef } from '../../content/trinkets'
import { BALANCE } from '../../content/balance'
import { isBuilt, trinketValue } from '../formulas/modifiers'
import type { Decimal } from '../numbers/decimal'
import { pick, type Rng } from '../rng'
import type { GameState } from '../state/types'
import { creditEventGain, eventGain } from './events'

/** Malles et accessoires (GDD §5.9). */

type Trinkets = GameState['permanent']['trinkets']
const withTrinkets = (state: GameState, patch: Partial<Trinkets>): GameState => ({
  ...state,
  permanent: { ...state.permanent, trinkets: { ...state.permanent.trinkets, ...patch } },
})

export const addChests = (state: GameState, count: number): GameState => withTrinkets(state, { chests: state.permanent.trinkets.chests + count })

const canGrow = (state: GameState, rarity: Rarity): TrinketDef[] =>
  TRINKETS.filter((def) => def.rarity === rarity && (state.permanent.trinkets.levels[def.id] ?? 0) < TRINKET_MAX_LEVEL)

/** Tire un accessoire encore améliorable. Rareté épuisée : on prend la suivante, sinon la précédente. Null si tout est au maximum. */
function draw(state: GameState, rng: Rng): TrinketDef | null {
  let roll = rng()
  let index = RARITIES.findIndex(({ chance }) => (roll -= chance) < 0)
  if (index < 0) index = 0
  if (state.permanent.trinkets.dry >= CHESTS.pity - 1) index = RARITIES.length - 1
  const order = [...RARITIES.slice(index), ...RARITIES.slice(0, index).reverse()]
  for (const { id } of order) {
    const pool = canGrow(state, id)
    if (pool.length > 0) return pick(rng, pool)
  }
  return null
}

/** Contenu d'une malle : un accessoire (et son nouveau niveau), ou des dollars si la collection est complète. */
export type ChestContent = { id: string; level: number } | { dollars: Decimal }

export function openChest(state: GameState, rng: Rng): { state: GameState; content: ChestContent | null } {
  const { chests, opened, dry, levels, slots } = state.permanent.trinkets
  if (chests < 1) return { state, content: null }
  const def = draw(state, rng)
  const taken = withTrinkets(state, { chests: chests - 1, opened: opened + 1, dry: def?.rarity === 'legendary' ? 0 : dry + 1 })
  if (!def) {
    const dollars = eventGain(state, CHESTS.fallback)
    return { state: creditEventGain(taken, dollars), content: { dollars } }
  }
  const level = (levels[def.id] ?? 0) + 1
  // Le premier exemplaire se met tout seul s'il reste une place.
  const free = level === 1 ? slots.indexOf('') : -1
  return {
    state: withTrinkets(taken, { levels: { ...levels, [def.id]: level }, slots: free < 0 ? slots : slots.map((id, i) => (i === free ? def.id : id)) }),
    content: { id: def.id, level },
  }
}

/** Porte l'accessoire à cette place (vide = la libérer). S'il était à une autre place, les deux s'échangent. */
export function wearTrinket(state: GameState, slot: number, id: string): GameState {
  const { slots, levels } = state.permanent.trinkets
  if (!(slot in slots) || (id !== '' && !(levels[id] > 0 && TRINKETS_BY_ID[id]))) return state
  const next = slots.map((worn, i) => (i === slot ? id : worn === id && id !== '' ? slots[slot] : worn))
  const changed = withTrinkets(state, { slots: next })
  // Sans l'Étoile, la gloire s'éteint.
  if (trinketValue(changed, 'glory') > 0 || changed.run.buffs.glory <= 0) return changed
  return { ...changed, run: { ...changed.run, buffs: { ...changed.run.buffs, glory: 0 } } }
}

/** L'Étoile du shérif attend une série pleine, et la fin de son temps de repos. */
export const gloryReady = (state: GameState): boolean =>
  trinketValue(state, 'glory') > 0 && state.run.gloryWaitMs <= 0 && state.run.streak >= BALANCE.streakShots

export function startGlory(state: GameState): GameState {
  if (!gloryReady(state)) return state
  const durationMs = trinketValue(state, 'glory') * 1000
  return { ...state, run: { ...state.run, buffs: { ...state.run.buffs, glory: durationMs }, gloryWaitMs: durationMs + CHESTS.gloryWaitMs } }
}

/** Places d'accessoires : une de plus avec la gare du Lac salé (GDD §10.8). */
export const slotCount = (state: GameState): number => TRINKET_SLOTS + (isBuilt(state, 'saltLake') ? 1 : 0)

/** Places remises en ordre : `count` places, sans doublon ni accessoire inconnu. */
export function cleanSlots(slots: readonly unknown[], levels: Record<string, number>, count: number): string[] {
  const seen = new Set<string>()
  return Array.from({ length: count }, (_, i) => {
    const id = slots[i]
    if (typeof id !== 'string' || !TRINKETS_BY_ID[id] || !(levels[id] > 0) || seen.has(id)) return ''
    seen.add(id)
    return id
  })
}
