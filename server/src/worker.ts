import { handle, type SaveDb, type SaveRow } from './handler'
import { corsHeaders } from './http'
import { handleLeague, type LeagueDb, type ScoreRow } from './league'
import { handleRaid, type DueRow, type FighterRow, type RaidDb, type SiegeRow } from './raid'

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
  /** Plus large : un siège envoie ses dégâts toutes les deux secondes. */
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
    await DB.prepare('DELETE FROM siege_fighters WHERE crew = ? AND player = ?').bind(crew, player).run()
  },
  prune: async (crew, before) => {
    await DB.prepare('DELETE FROM scores WHERE crew = ? AND updated_at < ?').bind(crew, before).run()
    await DB.prepare('DELETE FROM siege_fighters WHERE crew = ? AND seen_at < ?').bind(crew, before).run()
    await DB.prepare('DELETE FROM siege_stages WHERE crew = ? AND done_at < ?').bind(crew, before).run()
  },
  count: async () => (await DB.prepare('SELECT COUNT(*) AS n FROM scores').first<{ n: number }>())?.n ?? 0,
})

const raids = (env: Env): RaidDb => {
  const { DB } = env
  return {
    members: league(env).list,
    siege: (crew) => DB.prepare('SELECT siege, number, crowd, starter FROM sieges WHERE crew = ?').bind(crew).first<SiegeRow>(),
    start: async (crew, { siege, number, crowd, starter }, previous) => {
      await DB.prepare(
        `INSERT INTO sieges (crew, siege, number, crowd, starter) VALUES (?, ?, ?, ?, ?) ON CONFLICT (crew) DO UPDATE SET
          siege = excluded.siege, number = excluded.number, crowd = excluded.crowd, starter = excluded.starter WHERE sieges.siege = ?`,
      ).bind(crew, siege, number, crowd, starter, previous).run()
    },
    passed: async (crew, siege) => (await DB.prepare('SELECT COUNT(*) AS n FROM siege_stages WHERE crew = ? AND siege = ?').bind(crew, siege).first<{ n: number }>())?.n ?? 0,
    fighters: async (crew, siege) => (await DB.prepare('SELECT player, stage, damage, seen_at AS seenAt FROM siege_fighters WHERE crew = ? AND siege = ? ORDER BY player, stage').bind(crew, siege).all<FighterRow>()).results,
    hit: async (crew, siege, { player, stage, damage, seenAt }) =>
      void (await DB.prepare(
        `INSERT INTO siege_fighters (crew, player, siege, stage, damage, seen_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (crew, siege, player, stage) DO UPDATE SET
          damage = damage + excluded.damage, seen_at = excluded.seen_at`,
      ).bind(crew, player, siege, stage, damage, seenAt).run()),
    pass: async (crew, siege, stage, now) => void (await DB.prepare('INSERT INTO siege_stages (crew, siege, stage, done_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(crew, siege, stage, now).run()),
    dues: async (crew, player, since) => (await DB.prepare(
      `SELECT s.stage, f.damage, s.done_at AS doneAt FROM siege_stages s JOIN siege_fighters f ON f.crew = s.crew AND f.siege = s.siege AND f.stage = s.stage
        WHERE s.crew = ? AND f.player = ? AND s.done_at > ? AND f.damage > 0 ORDER BY s.done_at LIMIT 40`,
    ).bind(crew, player, since).all<DueRow>()).results,
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = env.ORIGINS.split(',')
    const headers = corsHeaders(request, origins)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    const { pathname } = new URL(request.url)
    const limiter = pathname === '/v1/siege' ? env.RAID_LIMITER : env.LIMITER
    if (limiter) {
      const { success } = await limiter.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' })
      if (!success) return Response.json({ error: 'slowDown' }, { status: 429, headers })
    }
    switch (pathname) {
      case '/v1/save': return handle(request, database(env), origins, Date.now())
      case '/v1/league': return handleLeague(request, league(env), origins, Date.now())
      case '/v1/siege': return handleRaid(request, raids(env), origins, Date.now())
      default: return Response.json({ error: 'notFound' }, { status: 404, headers })
    }
  },
}
