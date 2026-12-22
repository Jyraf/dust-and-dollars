import { handle, type SaveDb, type SaveRow } from './handler'

/** Le strict nécessaire des types Cloudflare, pour ne pas en dépendre. */
interface Statement {
  bind(...values: unknown[]): Statement
  first<T>(): Promise<T | null>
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = env.ORIGINS.split(',')
    if (request.method !== 'OPTIONS' && env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' })
      if (!success) return new Response('{"error":"slowDown"}', { status: 429, headers: { 'Access-Control-Allow-Origin': origins.find((o) => o === request.headers.get('Origin')) ?? origins[0]! } })
    }
    return handle(request, database(env), origins, Date.now())
  },
}
