import type { Rival, Score } from './league'
import type { RaidBody, RaidReply } from './raid'

/** Appels au serveur de synchro (GDD §15.10). Sans adresse configurée, la synchro n'est pas proposée. */
const URL_BASE = (import.meta.env.VITE_SYNC_URL ?? '').replace(/\/$/, '')
export const syncAvailable = URL_BASE !== ''

export interface RemoteSave {
  data: string
  rev: number
  updatedAt: number
}
export type Reply =
  | { type: 'saved'; rev: number }
  | { type: 'found' | 'newer'; remote: RemoteSave }
  | { type: 'unknown' | 'full' | 'offline' | 'removed' }

async function call(code: string, method: string, body?: unknown, keepalive = false): Promise<Reply> {
  try {
    const response = await fetch(`${URL_BASE}/v1/save`, {
      method,
      keepalive,
      headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 404) return { type: 'unknown' }
    if (response.status === 507) return { type: 'full' }
    const answer = await response.json()
    if (response.status === 409) return { type: 'newer', remote: answer }
    if (!response.ok) return { type: 'offline' }
    if (method === 'DELETE') return { type: 'removed' }
    return method === 'GET' ? { type: 'found', remote: answer } : { type: 'saved', rev: answer.rev }
  } catch {
    return { type: 'offline' }
  }
}

export const fetchRemote = (code: string) => call(code, 'GET')
export const removeRemote = (code: string) => call(code, 'DELETE')
/** `keepalive` : l'envoi se termine même si la page se ferme. */
export const sendSave = (code: string, data: string, baseRev: number, keepalive = false) => call(code, 'PUT', { data, baseRev }, keepalive)

export type LeagueReply = { type: 'rivals'; rivals: Rival[] } | { type: 'full' | 'offline' | 'removed' }

async function callLeague(auth: string, method: string, score?: Score): Promise<LeagueReply> {
  try {
    const response = await fetch(`${URL_BASE}/v1/league`, {
      method,
      headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
      body: score && JSON.stringify(score),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 507) return { type: 'full' }
    if (!response.ok) return { type: 'offline' }
    return method === 'DELETE' ? { type: 'removed' } : { type: 'rivals', rivals: (await response.json()).players }
  } catch {
    return { type: 'offline' }
  }
}
export const fetchRivals = (group: string) => callLeague(group, 'GET')
export const sendScore = (group: string, player: string, score: Score) => callLeague(`${group}.${player}`, 'PUT', score)
export const leaveLeague = (group: string, player: string) => callLeague(`${group}.${player}`, 'DELETE')

/** Siège en coop (GDD §9.12). Avec un nombre, on regarde depuis cette dernière étape payée ; avec un `RaidBody`, on participe. */
export async function callRaid(auth: string, body: RaidBody | number): Promise<RaidReply> {
  const watching = typeof body === 'number'
  try {
    const response = await fetch(`${URL_BASE}/v1/siege${watching ? `?since=${body}` : ''}`, {
      method: watching ? 'GET' : 'PUT',
      headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
      body: watching ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(6_000),
    })
    if (response.status === 403) return { type: 'member' }
    if (!response.ok) return { type: 'offline' }
    return { type: 'raid', ...(await response.json()) }
  } catch {
    return { type: 'offline' }
  }
}
