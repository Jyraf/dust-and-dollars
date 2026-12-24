import { handle, type SaveDb, type SaveRow } from './handler'
import { corsHeaders } from './http'
import { handleLeague, type LeagueDb, type ScoreRow } from './league'
import { handleRaid, type FighterRow, type RaidDb, type RaidRow } from './raid'

/** Le strict nécessaire des types Cloudflare, pour ne pas en dépendre. */
interface Statement {
  bind(...values: unknown[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}
interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}
interface Env {
  DB: { prepare(sql: string): Statement }
  LIMITER?: Limiter
  /** Plus large : un combat envoie ses dégâts toutes les deux secondes. */
  RAID_LIMITER?: Limiter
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
  remove: async (crew, player) => {
    await DB.prepare('DELETE FROM scores WHERE crew = ? AND player = ?').bind(crew, player).run()
    await DB.prepare('DELETE FROM raid_fighters WHERE crew = ? AND player = ?').bind(crew, player).run()
  },
  prune: async (crew, before) => {
    await DB.prepare('DELETE FROM scores WHERE crew = ? AND updated_at < ?').bind(crew, before).run()
    await DB.prepare('DELETE FROM raid_fighters WHERE crew = ? AND seen_at < ?').bind(crew, before).run()
  },
  count: async () => (await DB.prepare('SELECT COUNT(*) AS n FROM scores').first<{ n: number }>())?.n ?? 0,
})

const raids = (env: Env): RaidDb => {
  const { DB } = env
  return {
    members: league(env).list,
    raid: (crew) => DB.prepare('SELECT started_at AS startedAt, starter, won_at AS wonAt FROM raids WHERE crew = ?').bind(crew).first<RaidRow>(),
    start: async (crew, player, now, before) => void (await DB.prepare('INSERT INTO raids (crew, started_at, starter) VALUES (?, ?, ?) ON CONFLICT (crew) DO UPDATE SET started_at = excluded.started_at, starter = excluded.starter, won_at = 0 WHERE raids.started_at <= ?').bind(crew, now, player, before).run()),
    fighters: async (crew, raid) => (await DB.prepare('SELECT player, damage, share, seen_at AS seenAt FROM raid_fighters WHERE crew = ? AND raid = ? ORDER BY damage DESC, player').bind(crew, raid).all<FighterRow>()).results,
    hit: async (crew, player, raid, { damage, share, seenAt }) =>
      void (await DB.prepare(
        `INSERT INTO raid_fighters (crew, player, raid, damage, share, seen_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (crew, player) DO UPDATE SET
          damage = CASE WHEN raid = excluded.raid THEN MAX(damage, excluded.damage) ELSE excluded.damage END,
          share = CASE WHEN raid = excluded.raid THEN share ELSE excluded.share END,
          raid = excluded.raid, seen_at = excluded.seen_at`,
      ).bind(crew, player, raid, damage, share, seenAt).run()),
    win: async (crew, raid, now) => void (await DB.prepare('UPDATE raids SET won_at = ? WHERE crew = ? AND started_at = ? AND won_at = 0').bind(now, crew, raid).run()),
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = env.ORIGINS.split(',')
    const headers = corsHeaders(request, origins)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    const { pathname } = new URL(request.url)
    const limiter = pathname === '/v1/raid' ? env.RAID_LIMITER : env.LIMITER
    if (limiter) {
      const { success } = await limiter.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' })
      if (!success) return Response.json({ error: 'slowDown' }, { status: 429, headers })
    }
    switch (pathname) {
      case '/v1/save': return handle(request, database(env), origins, Date.now())
      case '/v1/league': return handleLeague(request, league(env), origins, Date.now())
      case '/v1/raid': return handleRaid(request, raids(env), origins, Date.now())
      default: return Response.json({ error: 'notFound' }, { status: 404, headers })
    }
  },
}
