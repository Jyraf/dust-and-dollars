import { describe, expect, it } from 'vitest'
import { RAID, stageHp, STAGES } from '../../src/content/raid'
import { handleRaid, type FighterRow, type RaidDb, type SiegeRow } from './raid'
import { fingerprint } from './http'
import type { Raid, RaidDue } from '../../src/sync/raid'

const CREW = 'ABCD2345', ANNE = 'A'.repeat(20), KEVIN = 'K'.repeat(20), INTRUDER = 'Z'.repeat(20)
const T0 = 10_000_000, MIN = 60_000

async function memory(updatedAt = T0 - RAID.recentMs): Promise<RaidDb> {
  let row: SiegeRow | null = null
  let rows: (FighterRow & { siege: number })[] = []
  const stages: { siege: number; stage: number; doneAt: number }[] = []
  const members = await Promise.all([[ANNE, 'Anne'], [KEVIN, 'Kevin']].map(async ([code, name]) => ({ player: await fingerprint(`player:${code}`), score: JSON.stringify({ name, skin: 'ronin', gear: '01' }), updatedAt })))
  const crew = await fingerprint(`crew:${CREW}`)
  return {
    members: async (c) => (c === crew ? members : []),
    siege: async () => row,
    start: async (_c, next, previous) => { if ((row?.siege ?? 0) === previous) row = next },
    passed: async (_c, siege) => stages.filter((s) => s.siege === siege).length,
    fighters: async (_c, siege) => rows.filter((r) => r.siege === siege),
    hit: async (_c, siege, f) => {
      const old = rows.find((r) => r.siege === siege && r.player === f.player && r.stage === f.stage)
      rows = [...rows.filter((r) => r !== old), { siege, ...f, damage: f.damage + (old?.damage ?? 0) }]
    },
    pass: async (_c, siege, stage, now) => { if (!stages.some((s) => s.siege === siege && s.stage === stage)) stages.push({ siege, stage, doneAt: now }) },
    dues: async (_c, player, since) => stages.filter((s) => s.doneAt > since).flatMap((s) => rows.filter((r) => r.siege === s.siege && r.stage === s.stage && r.player === player && r.damage > 0).map((r) => ({ stage: s.stage, damage: r.damage, doneAt: s.doneAt }))),
  }
}
interface View { now: number; raid: Raid | null; dues: RaidDue[] }
const call = (db: RaidDb, who: string, now: number, body?: unknown, since = 0) =>
  handleRaid(new Request(`https://s.test/v1/siege?since=${since}`, { method: body ? 'PUT' : 'GET', headers: { Authorization: `Bearer ${CREW}.${who}` }, body: body ? JSON.stringify(body) : undefined }), db, ['https://jeu.test'], now)
const view = async (r: Promise<Response>) => (await (await r).json()) as View
const start = (db: RaidDb, who: string, now: number) => view(call(db, who, now, { start: true, siege: 0, damage: 0, since: 0 }))
const hit = (db: RaidDb, who: string, now: number, siege: number, damage: number, since = 0) => view(call(db, who, now, { siege, damage, since }))
/** Assez de temps entre deux envois pour que tout passe. */
async function finish(db: RaidDb, who: string, from: number, siege: number, already = 0) {
  let now = from, damage = already, last = await hit(db, who, now, siege, damage)
  while (last.raid!.stage < STAGES) last = await hit(db, who, (now += 3 * MIN), siege, (damage += Math.min(12_000, last.raid!.left)))
  return { now, damage, last }
}

describe('siège en coop', () => {
  it('un seul siège à la fois ; dès qu’il tombe, on relance, un peu plus coriace', async () => {
    const db = await memory()
    expect((await view(call(db, ANNE, T0))).raid).toBeNull()
    expect((await start(db, ANNE, T0)).raid).toMatchObject({ id: T0, number: 1, starter: 'Anne', stage: 0, hp: RAID.stageHp[0], left: RAID.stageHp[0], fighters: [] })
    // Encore debout : le deuxième lancement rejoint le premier
    expect((await start(db, KEVIN, T0 + MIN)).raid).toMatchObject({ id: T0, starter: 'Anne' })
    const { now } = await finish(db, ANNE, T0 + MIN, T0)
    expect((await start(db, KEVIN, now)).raid).toMatchObject({ id: now, number: 2, starter: 'Kevin', stage: 0, hp: Math.round(RAID.stageHp[0] * 1.05), fighters: [] })
  })

  it('les dégâts restent des jours, et changent d’étape avec le groupe', async () => {
    const db = await memory()
    await start(db, ANNE, T0)
    await hit(db, ANNE, T0, T0, 0)
    await hit(db, KEVIN, T0, T0, 0)
    expect((await hit(db, ANNE, T0 + MIN, T0, 1_000)).raid).toMatchObject({ stage: 0, left: 8_000 })
    // Renvoyer le même total, ou un total en retard, ne compte pas deux fois
    expect((await hit(db, ANNE, T0 + 2 * MIN, T0, 1_000)).raid!.left).toBe(8_000)
    expect((await hit(db, ANNE, T0 + 3 * MIN, T0, 400)).raid!.left).toBe(8_000)
    const later = T0 + 5 * 86_400_000
    expect((await hit(db, KEVIN, later, T0, 8_100)).raid).toMatchObject({ stage: 1, hp: 10_500, left: 10_500 })
    expect((await hit(db, KEVIN, later + MIN, T0, 8_600)).raid).toMatchObject({ stage: 1, left: 10_000 })
    expect((await hit(db, KEVIN, later + MIN, T0, 8_600)).raid!.fighters).toMatchObject([{ name: 'Kevin', damage: 8_600, here: true, me: true }, { name: 'Anne', damage: 1_000, here: false, me: false }])
  })

  it('chaque étape est due à ceux qui y ont tiré, même absents, même après la relance', async () => {
    const db = await memory()
    await start(db, ANNE, T0)
    await hit(db, ANNE, T0, T0, 0)
    await hit(db, ANNE, T0 + MIN, T0, 700)
    const { now } = await finish(db, KEVIN, T0 + 2 * MIN, T0)
    await start(db, KEVIN, now + 1)
    const { dues } = await view(call(db, ANNE, now + MIN))
    expect(dues).toEqual([{ stage: 0, damage: 700, doneAt: expect.any(Number) }])
    expect((await view(call(db, ANNE, now + MIN, undefined, dues[0].doneAt))).dues).toEqual([])
    expect((await view(call(db, KEVIN, now + MIN))).dues.map((d) => d.stage)).toEqual([0, 1, 2, 3])
  })

  it('le siège suivant attend autant de monde que le précédent en a vu', async () => {
    const db = await memory()
    await start(db, ANNE, T0)
    await hit(db, ANNE, T0, T0, 0)
    await hit(db, ANNE, T0 + MIN, T0, 5_000)
    const { now } = await finish(db, KEVIN, T0 + 2 * MIN, T0)
    const next = await start(db, ANNE, now)
    expect(next.raid!.hp).toBe(stageHp(0, 2, 2))
    const alone = await finish(db, ANNE, now, next.raid!.id)
    expect((await start(db, ANNE, alone.now)).raid!.hp).toBe(stageHp(0, 1, 3))
    // Au tout premier, ceux qui ont joué ces derniers jours
    expect((await start(await memory(T0 - 1), ANNE, T0)).raid!.hp).toBe(stageHp(0, 2, 1))
  })

  it('refuse les intrus et l’impossible ; un vieux siège ne reçoit plus rien', async () => {
    const db = await memory()
    expect((await call(db, INTRUDER, T0)).status).toBe(403)
    expect((await call(db, 'court', T0)).status).toBe(401)
    for (const damage of [-1, 1.5, '9', null, undefined]) expect((await call(db, ANNE, T0, { siege: 0, since: 0, damage })).status, String(damage)).toBe(400)
    expect((await call(db, ANNE, T0, undefined, NaN)).status).toBe(400)
    await start(db, ANNE, T0)
    expect((await hit(db, ANNE, T0, T0, 1e9)).raid!.left).toBe(9_000)
    expect((await hit(db, ANNE, T0 + 2_000, T0, 1e9)).raid!.left).toBe(9_000 - 2 * RAID.maxDamagePerSecond)
    expect((await hit(db, ANNE, T0 + 9_000, T0 - 1, 1e9)).raid!.left).toBe(9_000 - 2 * RAID.maxDamagePerSecond)
  })

  it('aucun code ni empreinte ne ressort', async () => {
    const db = await memory()
    await start(db, ANNE, T0)
    const text = JSON.stringify(await hit(db, ANNE, T0, T0, 0))
    for (const secret of [ANNE, CREW, await fingerprint(`player:${ANNE}`)]) expect(text).not.toContain(secret)
  })
})
