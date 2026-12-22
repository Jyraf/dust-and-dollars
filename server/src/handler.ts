/** Serveur de synchronisation (GDD §15.10) : garde la dernière version de chaque partie, sans la comprendre. */
export interface SaveRow {
  data: string
  rev: number
  updatedAt: number
}

/** Accès aux données, injecté pour rester testable (D1 en ligne, Map en test). */
export interface SaveDb {
  get(id: string): Promise<SaveRow | null>
  /** Faux si la partie existe déjà. */
  insert(id: string, data: string, now: number): Promise<boolean>
  /** Remplace seulement si la version est toujours `baseRev` ; faux sinon. */
  update(id: string, data: string, baseRev: number, now: number): Promise<boolean>
  remove(id: string): Promise<void>
  count(): Promise<number>
}

export const MAX_BYTES = 60_000
/** Garde-fou : bien plus que le groupe d'amis, bien moins que de quoi remplir la base. */
export const MAX_SAVES = 2_000
const CODE = /^[0-9A-HJKMNP-TV-Z]{20}$/
/** Une partie exportée par le jeu (`DD1.` + base64 + somme de contrôle), rien d'autre. */
const DATA = /^DD1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/

async function fingerprint(code: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function handle(request: Request, db: SaveDb, origins: readonly string[], now: number): Promise<Response> {
  const origin = request.headers.get('Origin') ?? ''
  const headers = {
    'Access-Control-Allow-Origin': origins.includes(origin) ? origin : (origins[0] ?? ''),
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, PUT, DELETE',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (new URL(request.url).pathname !== '/v1/save') return reply(404, { error: 'notFound' })
  const code = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  if (!CODE.test(code)) return reply(401, { error: 'code' })
  const id = await fingerprint(code)

  if (request.method === 'GET') {
    const row = await db.get(id)
    return row ? reply(200, row) : reply(404, { error: 'unknown' })
  }
  if (request.method === 'DELETE') {
    await db.remove(id)
    return reply(200, {})
  }
  if (request.method !== 'PUT') return reply(405, { error: 'method' })

  const text = await request.text()
  if (text.length > MAX_BYTES) return reply(413, { error: 'tooBig' })
  let body: { data?: unknown; baseRev?: unknown }
  try {
    body = (JSON.parse(text) ?? {}) as typeof body
  } catch {
    return reply(400, { error: 'body' })
  }
  const { data, baseRev } = body
  if (typeof data !== 'string' || !DATA.test(data) || !Number.isInteger(baseRev) || (baseRev as number) < 0) return reply(400, { error: 'body' })
  const base = baseRev as number
  if (base === 0 && (await db.count()) >= MAX_SAVES) return reply(507, { error: 'full' })
  const done = base === 0 ? await db.insert(id, data, now) : await db.update(id, data, base, now)
  if (done) return reply(200, { rev: base + 1, updatedAt: now })
  // Un autre appareil est passé avant : on renvoie sa version, au joueur de choisir.
  const row = await db.get(id)
  return row ? reply(409, row) : reply(404, { error: 'unknown' })
}
