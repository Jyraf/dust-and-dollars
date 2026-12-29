import type { Rng } from '../rng'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import type { RawSave } from './migrations'
import { deserializeSave, serializeState, type LoadedSave } from './serialize'

/** Accès au stockage, injecté pour rester testable (localStorage en jeu, Map en test). */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const SAVE_KEY = 'dust-and-dollars:save'
export const BACKUP_KEY = 'dust-and-dollars:backup'
/** Ancienne mise de côté, à une seule place (jusqu'à la v1.37.1) : toujours lue. */
export const STASH_KEY = 'dust-and-dollars:before-import'
/** Parties remplacées, la plus récente d'abord (GDD §15.5). */
export const SHELF_KEY = 'dust-and-dollars:shelf'
export const SHELF_SIZE = 5
/** Identifiant de l'onglet qui a la main sur la sauvegarde. */
export const OWNER_KEY = 'dust-and-dollars:owner'

/**
 * Deux onglets ouverts écraseraient la partie l'un de l'autre à chaque autosauvegarde.
 * Le dernier ouvert prend la main ; les autres ne doivent plus rien écrire.
 */
export function claimSave(store: KeyValueStore, ownerId: string): void {
  store.setItem(OWNER_KEY, ownerId)
}

export function ownsSave(store: KeyValueStore, ownerId: string): boolean {
  return store.getItem(OWNER_KEY) === ownerId
}

export function writeSave(store: KeyValueStore, state: GameState, now: number): void {
  const previous = store.getItem(SAVE_KEY)
  if (previous) store.setItem(BACKUP_KEY, previous)
  store.setItem(SAVE_KEY, JSON.stringify(serializeState(state, now)))
}

/** Charge la sauvegarde principale, puis la copie de secours si la première est corrompue. */
export function readSave(store: KeyValueStore, now: number, rng: Rng): LoadedSave | null {
  for (const key of [SAVE_KEY, BACKUP_KEY]) {
    const text = store.getItem(key)
    if (!text) continue
    try {
      return deserializeSave(JSON.parse(text), now, rng)
    } catch (error) {
      console.warn(`Sauvegarde « ${key} » ignorée :`, error)
    }
  }
  return null
}

/** Partie remplacée. `auto` : par la suite jouée ailleurs, donc sans rien perdre ; une seule est gardée. */
interface Shelved {
  id: number
  auto: boolean
  save: RawSave
}
export interface ShelfItem {
  id: number
  savedAt: number
  town: string
  towns: number
  /** Territoires quittés. */
  territories: number
  earned: Decimal
}

function readShelf(store: KeyValueStore): Shelved[] {
  const parse = <T>(key: string): T | null => {
    try {
      return JSON.parse(store.getItem(key) ?? 'null') as T | null
    } catch {
      return null
    }
  }
  const list = parse<Shelved[]>(SHELF_KEY), old = parse<RawSave>(STASH_KEY)
  const items = Array.isArray(list) ? list.filter((s) => s?.save?.state) : []
  return old?.state ? [...items, { id: 0, auto: false, save: old }] : items
}

function writeShelf(store: KeyValueStore, items: Shelved[]): void {
  store.setItem(SHELF_KEY, JSON.stringify(items))
  store.removeItem(STASH_KEY)
}

/** Met une partie de côté. Les reprises automatiques n'occupent qu'une place : elles ne chassent pas les autres. */
export function shelve(store: KeyValueStore, state: GameState, savedAt: number, auto = false): void {
  const items = readShelf(store)
  const item = { id: Math.max(0, ...items.map((s) => s.id)) + 1, auto, save: serializeState(state, savedAt) }
  const chosen = [item, ...items].filter((s) => !s.auto).slice(0, SHELF_SIZE)
  const lastAuto = [item, ...items].find((s) => s.auto)
  writeShelf(store, [...chosen, ...(lastAuto ? [lastAuto] : [])].sort((a, b) => b.id - a.id))
}

export function listShelf(store: KeyValueStore): ShelfItem[] {
  return readShelf(store).map(({ id, save }) => {
    const { layer1, permanent } = save.state as { layer1?: { townName?: string; townsFounded?: number }; permanent?: { stats?: { totalEarned?: string }; governor?: { archive?: unknown[] } } }
    const earned = new Decimal(String(permanent?.stats?.totalEarned ?? '0').replace(/^D:/, ''))
    return { id, savedAt: save.savedAt, town: layer1?.townName ?? '?', towns: layer1?.townsFounded ?? 0, territories: permanent?.governor?.archive?.length ?? 0, earned }
  })
}

/** Lit une partie mise de côté, sans l'enlever. */
export function readShelved(store: KeyValueStore, id: number, now: number, rng: Rng): LoadedSave | null {
  const item = readShelf(store).find((s) => s.id === id)
  if (!item) return null
  try {
    return deserializeSave(item.save, now, rng)
  } catch (error) {
    console.warn('Partie mise de côté illisible :', error)
    return null
  }
}

export function dropShelved(store: KeyValueStore, id: number): void {
  writeShelf(store, readShelf(store).filter((s) => s.id !== id))
}

export function clearSave(store: KeyValueStore): void {
  store.removeItem(SAVE_KEY)
  store.removeItem(BACKUP_KEY)
  store.removeItem(SHELF_KEY)
  store.removeItem(STASH_KEY)
}
