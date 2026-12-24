import { describe, expect, it } from 'vitest'
import { cleanScore, CREW_MAX, handleLeague, type LeagueDb, type ScoreRow } from './league'

const CREW = 'ABCD2345', ANNE = 'A'.repeat(20), KEVIN = 'K'.repeat(20)
const score = (name: string, more = {}) => ({ name, town: 'Dusty Gulch', earned: '1.5e12', towns: 1, reaction: 210, posters: 3, kills: 40, achievements: 12, skin: 'ronin', gear: '0123450', debug: false, ...more })

function memory(): LeagueDb & { rows: Map<string, ScoreRow & { crew: string }> } {
  const rows = new Map<string, ScoreRow & { crew: string }>()
  return {
    rows,
    list: async (crew) => [...rows.values()].filter((r) => r.crew === crew),
    put: async (crew, player, s, updatedAt) => void rows.set(crew + player, { crew, player, score: s, updatedAt }),
    remove: async (crew, player) => void rows.delete(crew + player),
    prune: async (crew, before) => rows.forEach((r, k) => r.crew === crew && r.updatedAt < before && rows.delete(k)),
    count: async () => rows.size,
  }
}
const call = (db: LeagueDb, method: string, auth: string, body?: unknown, now = 1000) =>
  handleLeague(new Request('https://s.test/v1/league', { method, headers: { Authorization: `Bearer ${auth}` }, body: body === undefined ? undefined : JSON.stringify(body) }), db, ['https://jeu.test'], now)
const names = async (r: Response) => ((await r.json()) as { players: { name: string; me: boolean }[] }).players.map((p) => p.name + (p.me ? '*' : ''))

describe('classement entre amis', () => {
  it('chacun a sa ligne, la met à jour, et peut partir', async () => {
    const db = memory()
    await call(db, 'PUT', `${CREW}.${ANNE}`, score('Anne'))
    expect(await names(await call(db, 'PUT', `${CREW}.${KEVIN}`, score('Kevin')))).toEqual(['Anne', 'Kevin*'])
    expect(await names(await call(db, 'PUT', `${CREW}.${KEVIN}`, score('Kev')))).toEqual(['Anne', 'Kev*'])
    expect(await names(await call(db, 'GET', CREW))).toEqual(['Anne', 'Kev'])
    await call(db, 'DELETE', `${CREW}.${KEVIN}`)
    expect(await names(await call(db, 'GET', CREW))).toEqual(['Anne'])
  })

  it('les groupes ne se voient pas, et aucun code ne ressort', async () => {
    const db = memory()
    const text = await (await call(db, 'PUT', `${CREW}.${ANNE}`, score('Anne'))).text()
    expect(text).not.toContain(ANNE)
    expect(text).not.toContain('player"')
    expect(await names(await call(db, 'GET', 'ZZZZ2345'))).toEqual([])
    expect([...db.rows.keys()].join()).not.toContain(CREW)
  })

  it('refuse les scores absurdes et les codes invalides', async () => {
    const db = memory()
    for (const bad of [{ name: '' }, { name: 'x'.repeat(23) }, { name: 5 }, { earned: 'Infinity' }, { earned: '1e9999999' }, { earned: 12 }, { towns: -1 }, { reaction: 1.5 }, { kills: Number.MAX_VALUE }, { debug: 'non' }, { skin: '<b>' }, { skin: 'x'.repeat(21) }, { skin: 3 }, { gear: '12a' }])
      expect((await call(db, 'PUT', `${CREW}.${ANNE}`, score('Anne', bad))).status, JSON.stringify(bad)).toBe(400)
    expect((await call(db, 'PUT', CREW, score('Anne'))).status).toBe(401)
    expect((await call(db, 'GET', 'court')).status).toBe(401)
    expect(cleanScore(score('A\u202Enne\n', { triche: 1 }))).toBe(JSON.stringify(score('Anne')))
  })

  it('accepte les versions du jeu qui n\'envoient pas encore la tenue', async () => {
    const { skin: _skin, gear: _gear, ...old } = score('Anne')
    const { players } = (await (await call(memory(), 'PUT', `${CREW}.${ANNE}`, old)).json()) as { players: object[] }
    expect(players[0]).toMatchObject({ name: 'Anne', skin: '', gear: '' })
  })

  it('limite la taille du groupe et oublie les absents après 90 jours', async () => {
    const db = memory()
    const code = (i: number) => String(i).padStart(20, '0')
    for (let i = 0; i < CREW_MAX; i++) await call(db, 'PUT', `${CREW}.${code(i)}`, score(`J${i}`))
    expect((await call(db, 'PUT', `${CREW}.${KEVIN}`, score('Kevin'))).status).toBe(507)
    expect((await call(db, 'PUT', `${CREW}.${code(3)}`, score('J3'))).status).toBe(200)
    expect(await names(await call(db, 'PUT', `${CREW}.${KEVIN}`, score('Kevin'), 91 * 24 * 3_600_000))).toEqual(['Kevin*'])
  })
})
