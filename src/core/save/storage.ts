import type { Rng } from '../rng'
import type { GameState } from '../state/types'
import { deserializeSave, serializeState, type LoadedSave } from './serialize'

/** Accès au stockage, injecté pour rester testable (localStorage en jeu, Map en test). */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const SAVE_KEY = 'dust-and-dollars:save'
export const BACKUP_KEY = 'dust-and-dollars:backup'
/** Identifiant de l'onglet qui a la main sur la sauvegarde. */
/** Partie mise de côté avant un import, pour pouvoir l'annuler. */
export const STASH_KEY = 'dust-and-dollars:before-import'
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

/** Met la sauvegarde actuelle de côté. */
export function stashSave(store: KeyValueStore): void {
  const current = store.getItem(SAVE_KEY)
  if (current) store.setItem(STASH_KEY, current)
}

/** Reprend la partie mise de côté (et l'oublie), ou null. */
export function takeStash(store: KeyValueStore, now: number, rng: Rng): LoadedSave | null {
  const text = store.getItem(STASH_KEY)
  if (!text) return null
  const loaded = deserializeSave(JSON.parse(text), now, rng)
  store.removeItem(STASH_KEY)
  return loaded
}

export function clearSave(store: KeyValueStore): void {
  store.removeItem(SAVE_KEY)
  store.removeItem(BACKUP_KEY)
  store.removeItem(STASH_KEY)
}
