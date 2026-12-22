import { handle, type SaveDb, type SaveRow } from './handler'
import { corsHeaders } from './http'
import { handleLeague, type LeagueDb, type ScoreRow } from './league'

/** Le strict nécessaire des types Cloudflare, pour ne pas en dépendre. */
interface Statement {
  bind(...values: unknown[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}
interface Env {
  DB: { prepare(sql: string): Statement }
  LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ORIGINS: string
}

const database = ({ DB }: Env): SaveDb => ({
  get: (id) => DB.prepare('SELECT data, rev, updated_at AS updatedAt FROM saves WHERE id = ?').bind(id).first<SaveRow>(),
  insert: async (id, data, now) => (await DB.prepare('INSERT INTO saves (id, data, rev, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT DO NOTHING').bind(id, data, now).run()).meta.changes > 0,
  update: async (id, data, baseRev, now) => (await DB.prepare('UPDATE saves SET data = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?').bind(data, now, id, baseRev).run()).meta.changes > 0,
  remove: async (id) => void (await DB.prepare('DELETE FROM saves WHERE id = ?').bind(id).run()),
  count: async () => (await DB.prepare('SELECT COUNT(*) AS n FROM saves').first<{ n: number }>())?.n ?? 0,
})

const league = ({ DB }: Env): LeagueDb => ({
  list: async (crew) => (await DB.prepare('SELECT player, score, updated_at AS updatedAt FROM scores WHERE crew = ?').bind(crew).all<ScoreRow>()).results,
  put: async (crew, player, score, now) => void (await DB.prepare('INSERT INTO scores (crew, player, score, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (crew, player) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at').bind(crew, player, score, now).run()),
  remove: async (crew, player) => void (await DB.prepare('DELETE FROM scores WHERE crew = ? AND player = ?').bind(crew, player).run()),
  prune: async (crew, before) => void (await DB.prepare('DELETE FROM scores WHERE crew = ? AND updated_at < ?').bind(crew, before).run()),
  count: async () => (await DB.prepare('SELECT COUNT(*) AS n FROM scores').first<{ n: number }>())?.n ?? 0,
})

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = env.ORIGINS.split(',')
    const headers = corsHeaders(request, origins)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' })
      if (!success) return Response.json({ error: 'slowDown' }, { status: 429, headers })
    }
    switch (new URL(request.url).pathname) {
      case '/v1/save': return handle(request, database(env), origins, Date.now())
      case '/v1/league': return handleLeague(request, league(env), origins, Date.now())
      default: return Response.json({ error: 'notFound' }, { status: 404, headers })
    }
  },
}
