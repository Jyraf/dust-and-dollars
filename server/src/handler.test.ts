import { describe, expect, it } from 'vitest'
import { handle, MAX_BYTES, MAX_SAVES, type SaveDb, type SaveRow } from './handler'

const SITE = 'https://jeu.test'
const CODE = 'ABCDEFGH0123456789JK'
const DATA = 'DD1.abc=.0123abcd'

function memory(size = 0): SaveDb & { rows: Map<string, SaveRow> } {
  const rows = new Map<string, SaveRow>()
  return {
    rows,
    get: async (id) => rows.get(id) ?? null,
    insert: async (id, data, updatedAt) => !rows.has(id) && !!rows.set(id, { data, rev: 1, updatedAt }),
    update: async (id, data, baseRev, updatedAt) => rows.get(id)?.rev === baseRev && !!rows.set(id, { data, rev: baseRev + 1, updatedAt }),
    remove: async (id) => void rows.delete(id),
    count: async () => size + rows.size,
  }
}
const call = (db: SaveDb, method: string, body?: unknown, code = CODE, origin = SITE) =>
  handle(new Request('https://serveur.test/v1/save', { method, headers: { Authorization: `Bearer ${code}`, Origin: origin }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), db, [SITE], 1000)

describe('serveur de synchro', () => {
  it('crée, relit, remplace et efface une partie', async () => {
    const db = memory()
    expect((await call(db, 'GET')).status).toBe(404)
    expect(await (await call(db, 'PUT', { data: DATA, baseRev: 0 })).json()).toEqual({ rev: 1, updatedAt: 1000 })
    expect(await (await call(db, 'PUT', { data: 'DD1.def.0123abcd', baseRev: 1 })).json()).toMatchObject({ rev: 2 })
    expect(await (await call(db, 'GET')).json()).toEqual({ data: 'DD1.def.0123abcd', rev: 2, updatedAt: 1000 })
    await call(db, 'DELETE')
    expect((await call(db, 'GET')).status).toBe(404)
  })

  it('n’écrase jamais une version plus récente : il la renvoie', async () => {
    const db = memory()
    await call(db, 'PUT', { data: DATA, baseRev: 0 })
    await call(db, 'PUT', { data: DATA, baseRev: 1 })
    for (const baseRev of [0, 1]) {
      const late = await call(db, 'PUT', { data: 'DD1.vieux.0123abcd', baseRev })
      expect(late.status).toBe(409)
      expect(await late.json()).toMatchObject({ data: DATA, rev: 2 })
    }
  })

  it('n’enregistre pas le code en clair', async () => {
    const db = memory()
    await call(db, 'PUT', { data: DATA, baseRev: 0 })
    expect([...db.rows.keys()][0]).toMatch(/^[0-9a-f]{64}$/)
  })

  it('refuse les codes et contenus invalides, les parties énormes et une base pleine', async () => {
    const db = memory()
    expect((await call(db, 'GET', undefined, 'court')).status).toBe(401)
    for (const body of ['{', 'null', { data: 'bonjour', baseRev: 0 }, { data: DATA }, { data: DATA, baseRev: -1 }, { data: DATA, baseRev: 1.5 }]) expect((await call(db, 'PUT', body)).status).toBe(400)
    expect((await call(db, 'PUT', 'x'.repeat(MAX_BYTES + 1))).status).toBe(413)
    expect((await call(memory(MAX_SAVES), 'PUT', { data: DATA, baseRev: 0 })).status).toBe(507)
  })

  it('n’autorise que le site du jeu', async () => {
    expect((await call(memory(), 'OPTIONS', undefined, CODE, 'https://autre.test')).headers.get('Access-Control-Allow-Origin')).toBe(SITE)
  })
})
