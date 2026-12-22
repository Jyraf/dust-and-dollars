import type { Rng } from '../rng'
import type { GameState } from '../state/types'
import { SaveVersionError } from './migrations'
import { deserializeSave, serializeState, type LoadedSave } from './serialize'

/** Export et import en texte (GDD §15.5) : `DD1.` + base64(JSON) + `.` + somme de contrôle. */
const PREFIX = 'DD1'

export type ImportError = 'empty' | 'format' | 'damaged' | 'tooRecent'
export type ImportResult = ({ ok: true } & LoadedSave) | { ok: false; error: ImportError }

/** FNV-1a 32 bits : repère un texte tronqué ou abîmé (pas une protection contre la triche). */
function checksum(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function toBase64(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export function exportSave(state: GameState, now: number): string {
  const body = toBase64(JSON.stringify(serializeState(state, now)))
  return `${PREFIX}.${body}.${checksum(body)}`
}

/** Ne modifie rien : renvoie la partie lue, ou la raison du refus. */
export function parseExport(text: string, now: number, rng: Rng): ImportResult {
  // Les messageries ajoutent volontiers des espaces et des retours à la ligne.
  const clean = text.replace(/\s+/g, '')
  if (!clean) return { ok: false, error: 'empty' }
  const parts = clean.split('.')
  if (parts[0] !== PREFIX) return { ok: false, error: 'format' }
  if (parts.length !== 3 || checksum(parts[1]) !== parts[2]) return { ok: false, error: 'damaged' }
  try {
    return { ok: true, ...deserializeSave(JSON.parse(fromBase64(parts[1])), now, rng) }
  } catch (error) {
    return { ok: false, error: error instanceof SaveVersionError ? 'tooRecent' : 'damaged' }
  }
}
