import { createInitialState } from '../state/initialState'
import { QUALITIES } from '../state/types'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { GameState } from '../state/types'
import { cleanTrips } from '../engine/expeditions'
import { cleanSlots, slotCount } from '../engine/trinkets'
import { migrate, SAVE_VERSION, type RawSave } from './migrations'

/**
 * Sérialisation de l'état. Les Decimal sont écrits sous forme de chaînes marquées (`"D:1.5e300"`)
 * pour être reconnus à la lecture sans schéma.
 */
const DECIMAL_PREFIX = 'D:'

function encode(value: unknown): unknown {
  if (value instanceof Decimal) return `${DECIMAL_PREFIX}${value.toString()}`
  if (Array.isArray(value)) return value.map(encode)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]))
  }
  return value
}

function decode(value: unknown): unknown {
  if (typeof value === 'string' && value.startsWith(DECIMAL_PREFIX)) return new Decimal(value.slice(DECIMAL_PREFIX.length))
  if (Array.isArray(value)) return value.map(decode)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]))
  }
  return value
}

/**
 * Fusionne une valeur lue avec la valeur par défaut : les champs manquants sont complétés,
 * les champs inconnus ignorés, les types incohérents remplacés par la valeur par défaut.
 */
function mergeWithDefaults(defaults: unknown, loaded: unknown): unknown {
  if (defaults instanceof Decimal) return loaded instanceof Decimal && !Number.isNaN(loaded.mantissa) ? loaded : defaults
  if (Array.isArray(defaults)) return Array.isArray(loaded) ? loaded : defaults
  if (defaults && typeof defaults === 'object') {
    if (!loaded || typeof loaded !== 'object' || Array.isArray(loaded)) return defaults
    const result: Record<string, unknown> = {}
    const loadedObj = loaded as Record<string, unknown>
    for (const [key, def] of Object.entries(defaults)) {
      result[key] = key in loadedObj ? mergeWithDefaults(def, loadedObj[key]) : def
    }
    // Dictionnaires ouverts (ex. bâtiments) : on garde aussi les clés lues absentes des défauts.
    for (const [key, value] of Object.entries(loadedObj)) {
      if (!(key in result) && typeof value === 'number') result[key] = value
    }
    return result
  }
  return typeof loaded === typeof defaults ? loaded : defaults
}

export function serializeState(state: GameState, now: number): RawSave {
  return { version: SAVE_VERSION, savedAt: now, state: encode(state) as Record<string, unknown> }
}

export interface LoadedSave {
  state: GameState
  savedAt: number
}

/** Lit une sauvegarde brute (déjà parsée) : migrations, décodage, complétion. */
export function deserializeSave(raw: unknown, now: number, rng: Rng): LoadedSave {
  if (!raw || typeof raw !== 'object') throw new Error('Sauvegarde illisible.')
  const save = raw as RawSave
  if (typeof save.version !== 'number' || !save.state || typeof save.state !== 'object') {
    throw new Error('Sauvegarde incomplète.')
  }
  const migrated = migrate(save)
  const defaults = createInitialState(now, rng)
  const decoded = decode(migrated.state) as Record<string, unknown>
  const state = mergeWithDefaults(defaults, decoded) as GameState
  // Champs à type union, que la fusion générique ne sait pas valider.
  const rawBuyMode = (decoded?.permanent as { settings?: { buyMode?: unknown } } | undefined)?.settings?.buyMode
  if (rawBuyMode === 1 || rawBuyMode === 10 || rawBuyMode === 100 || rawBuyMode === 'max') {
    state.permanent.settings.buyMode = rawBuyMode
  }
  if (state.permanent.settings.numberStyle !== 'short') state.permanent.settings.numberStyle = 'long'
  if (!QUALITIES.includes(state.permanent.settings.quality)) state.permanent.settings.quality = 'auto'
  const { trinkets } = state.permanent
  trinkets.slots = cleanSlots(trinkets.slots, trinkets.levels, slotCount(state))
  state.permanent.expeditions.trips = cleanTrips(state.permanent.expeditions.trips)
  return { state, savedAt: typeof migrated.savedAt === 'number' ? migrated.savedAt : now }
}
