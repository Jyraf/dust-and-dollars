import { describe, expect, it } from 'vitest'
import { fightEnd, fightStart, RAID } from '../../src/content/raid'
import { handleRaid, type FighterRow, type RaidDb, type RaidRow } from './raid'
import { fingerprint } from './http'

const CREW = 'ABCD2345', ANNE = 'A'.repeat(20), KEVIN = 'K'.repeat(20), INTRUDER = 'Z'.repeat(20)
const T0 = 10_000_000

async function memory(): Promise<RaidDb> {
  let raid: RaidRow | null = null
  const rows = new Map<string, FighterRow & { raid: number }>()
  const members = await Promise.all([[ANNE, 'Anne'], [KEVIN, 'Kevin']].map(async ([code, name]) => ({ player: await fingerprint(`player:${code}`), score: JSON.stringify({ name, skin: 'ronin', gear: '01' }), updatedAt: 0 })))
  const crew = await fingerprint(`crew:${CREW}`)
  return {
    members: async (c) => (c === crew ? members : []),
    raid: async () => raid,
    start: async (_c, starter, now, before) => { if (!raid || raid.startedAt <= before) raid = { startedAt: now, starter, wonAt: 0 } },
    fighters: async (_c, id) => [...rows.values()].filter((r) => r.raid === id),
    hit: async (_c, player, id, f) => {
      const old = rows.get(player)
      rows.set(player, old?.raid === id ? { ...old, damage: Math.max(old.damage, f.damage), seenAt: f.seenAt } : { player, raid: id, ...f })
    },
    win: async (_c, _id, now) => { if (raid && !raid.wonAt) raid.wonAt = now },
  }
}
interface View { now: number; raid: null | { startedAt: number; wonAt: number; hp: number; starter: string; fighters: { name: string; damage: number; me: boolean }[] } }
const call = (db: RaidDb, who: string, now: number, body?: unknown) =>
  handleRaid(new Request('https://s.test/v1/raid', { method: body ? 'PUT' : 'GET', headers: { Authorization: `Bearer ${CREW}.${who}` }, body: body ? JSON.stringify(body) : undefined }), db, ['https://jeu.test'], now)
const view = async (r: Promise<Response>) => ((await (await r).json()) as View).raid!
const FIGHT = fightStart(T0)

describe('combat en coop', () => {
  it('une seule alerte par heure ; la seconde rejoint la première', async () => {
    const db = await memory()
    expect(((await (await call(db, ANNE, T0)).json()) as View).raid).toBeNull()
    expect(await view(call(db, ANNE, T0, { start: true }))).toMatchObject({ startedAt: T0, starter: 'Anne', hp: RAID.hpPerFighter })
    expect(await view(call(db, KEVIN, T0 + 5_000, { start: true }))).toMatchObject({ startedAt: T0, starter: 'Anne', hp: 2 * RAID.hpPerFighter, fighters: [{ name: 'Anne', me: false }, { name: 'Kevin', me: true }] })
    expect((await view(call(db, KEVIN, T0 + RAID.everyMs - 1, { start: true }))).startedAt).toBe(T0)
    const again = await view(call(db, KEVIN, T0 + RAID.everyMs, { start: true }))
    expect(again).toMatchObject({ startedAt: T0 + RAID.everyMs, starter: 'Kevin', wonAt: 0 })
    expect(again.fighters).toMatchObject([{ name: 'Kevin', damage: 0 }])
  })

  it('les dégâts s’ajoutent, et la victoire reste acquise', async () => {
    const db = await memory()
    await call(db, ANNE, T0, { start: true })
    await call(db, KEVIN, T0, { damage: 0 })
    // Rien ne compte avant le combat
    expect((await view(call(db, ANNE, T0 + 60_000, { damage: 900 }))).fighters[0].damage).toBe(0)
    await call(db, KEVIN, FIGHT + 1_000, { damage: 3 })
    await call(db, ANNE, FIGHT + 40_000, { damage: 900 })
    // Un envoi en retard ne fait pas baisser les dégâts
    expect((await view(call(db, ANNE, FIGHT + 41_000, { damage: 200 }))).fighters[0].damage).toBe(900)
    const won = await view(call(db, KEVIN, FIGHT + 50_000, { damage: 750 }))
    expect(won.wonAt).toBe(FIGHT + 50_000)
    expect((await view(call(db, ANNE, FIGHT + 51_000, { damage: 9_000 }))).fighters[0].damage).toBe(900)
    expect((await view(call(db, ANNE, T0 + RAID.everyMs - 1))).wonAt).toBe(won.wonAt)
  })

  it('un inscrit absent ne pèse plus, un retardataire pèse moins', async () => {
    const db = await memory()
    await call(db, KEVIN, T0, { start: true })
    await call(db, ANNE, FIGHT + 1_000, { damage: 5 })
    expect((await view(call(db, ANNE, FIGHT + RAID.noShowMs + 1, { damage: 9 }))).hp).toBe(Math.round((RAID.hpPerFighter * 89) / 90))
    expect((await view(call(db, KEVIN, FIGHT + 45_000, { damage: 9 }))).hp).toBeGreaterThan(RAID.hpPerFighter * 1.9)
    const late = await memory()
    await call(late, ANNE, T0, { start: true })
    await call(late, ANNE, FIGHT + 1_000, { damage: 5 })
    expect((await view(call(late, KEVIN, FIGHT + 45_000, { damage: 9 }))).hp).toBe(RAID.hpPerFighter * 1.5)
  })

  it('refuse les intrus, l’impossible, et ce qui arrive trop tard', async () => {
    const db = await memory()
    expect((await call(db, INTRUDER, T0, { start: true })).status).toBe(403)
    expect((await call(db, 'court', T0)).status).toBe(401)
    for (const damage of [-1, 1.5, '9', null, 1e400]) expect((await call(db, ANNE, T0, { damage })).status, String(damage)).toBe(damage === null || damage === Infinity ? 200 : 400)
    await call(db, ANNE, T0, { start: true })
    await call(db, KEVIN, T0, { damage: 0 })
    expect((await view(call(db, ANNE, FIGHT + 2_000, { damage: 1e9 }))).fighters[0].damage).toBe(2 * RAID.maxDamagePerSecond)
    expect((await view(call(db, KEVIN, fightEnd(T0) + RAID.graceMs + 1, { damage: 5_000 }))).wonAt).toBe(0)
  })

  it('aucun code ni empreinte ne ressort', async () => {
    const db = await memory()
    const text = await (await call(db, ANNE, T0, { start: true })).text()
    for (const secret of [ANNE, CREW, await fingerprint(`player:${ANNE}`)]) expect(text).not.toContain(secret)
  })
})
