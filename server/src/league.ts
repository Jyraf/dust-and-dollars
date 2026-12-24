import { bearer, corsHeaders, fingerprint, isCode, readJson } from './http'

/** Classement entre amis (GDD §9.8) : une ligne par joueur et par groupe. */
export interface ScoreRow {
  player: string
  score: string
  updatedAt: number
}
export interface LeagueDb {
  list(crew: string): Promise<ScoreRow[]>
  put(crew: string, player: string, score: string, now: number): Promise<void>
  remove(crew: string, player: string): Promise<void>
  /** Oublie les joueurs du groupe absents depuis `before`. */
  prune(crew: string, before: number): Promise<void>
  count(): Promise<number>
}

export const CREW_MAX = 50
export const SCORES_MAX = 5_000
const FORGET_MS = 90 * 24 * 3_600_000

const whole = (value: unknown, max: number): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : null)
const words = (value: unknown, max: number): string | null => {
  // Ni caractères de contrôle, ni caractères invisibles ou qui retournent le texte.
  const clean = typeof value === 'string' ? value.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim() : ''
  return clean && clean.length <= max ? clean : null
}

/** Tenue du portrait : un identifiant et des niveaux, rien d'autre ; vide si elle manque. */
const look = (value: unknown, shape: RegExp): string | null => (value === undefined ? '' : typeof value === 'string' && shape.test(value) ? value : null)

/** Garde seulement les champs attendus, dans des limites plausibles ; null si quelque chose cloche. */
export function cleanScore(body: Record<string, unknown> | null): string | null {
  if (!body) return null
  const score = {
    name: words(body.name, 22),
    town: words(body.town, 40),
    earned: typeof body.earned === 'string' && /^\d(\.\d{1,6})?e\d{1,6}$/.test(body.earned) ? body.earned : null,
    towns: whole(body.towns, 100_000),
    reaction: whole(body.reaction, 10_000),
    posters: whole(body.posters, 1_000),
    kills: whole(body.kills, 1e12),
    achievements: whole(body.achievements, 10_000),
    // Absents chez les joueurs qui n'ont pas encore rechargé le jeu.
    skin: look(body.skin, /^[a-z]{0,20}$/i),
    gear: look(body.gear, /^[0-9]{0,12}$/),
    debug: typeof body.debug === 'boolean' ? body.debug : null,
  }
  return Object.values(score).includes(null) ? null : JSON.stringify(score)
}

export async function handleLeague(request: Request, db: LeagueDb, origins: readonly string[], now: number): Promise<Response> {
  const headers = corsHeaders(request, origins)
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers })
  // Le groupe, puis le secret du joueur : personne ne peut écrire le score d'un autre.
  const [crewCode = '', playerCode = ''] = bearer(request).split('.')
  if (!isCode(crewCode, 8) || (playerCode && !isCode(playerCode, 20))) return reply(401, { error: 'code' })
  const crew = await fingerprint(`crew:${crewCode}`), me = playerCode ? await fingerprint(`player:${playerCode}`) : ''
  const answer = (rows: ScoreRow[]) => reply(200, { players: rows.map((r) => ({ ...(JSON.parse(r.score) as object), updatedAt: r.updatedAt, me: r.player === me })) })

  if (request.method === 'GET') return answer(await db.list(crew))
  if (!me) return reply(401, { error: 'code' })
  if (request.method === 'DELETE') {
    await db.remove(crew, me)
    return reply(200, {})
  }
  if (request.method !== 'PUT') return reply(405, { error: 'method' })
  const text = await request.text()
  const score = text.length > 2_000 ? null : cleanScore(readJson(text))
  if (!score) return reply(400, { error: 'body' })
  await db.prune(crew, now - FORGET_MS)
  const before = await db.list(crew)
  if (!before.some((r) => r.player === me) && (before.length >= CREW_MAX || (await db.count()) >= SCORES_MAX)) return reply(507, { error: 'full' })
  await db.put(crew, me, score, now)
  return answer([...before.filter((r) => r.player !== me), { player: me, score, updatedAt: now }])
}
