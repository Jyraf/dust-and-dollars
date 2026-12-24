import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cannons, fightEnd, fightStart, RAID, volleys } from '../content/raid'
import type { Raid, RaidReply } from '../sync/raid'

/** Déroulement du combat en coop (GDD §9.12), avec un faux serveur dont l'horloge avance de 7 s. */
const AHEAD = 7_000
let server: { raid: Raid | null; down: boolean; calls: ({ start?: true; damage: number } | undefined)[] }
const me = () => server.raid!.fighters[0]
vi.mock('../sync/client', () => ({
  syncAvailable: true,
  sendScore: async () => ({ type: 'offline' }),
  fetchRivals: async () => ({ type: 'offline' }),
  leaveLeague: async () => ({ type: 'offline' }),
  callRaid: async (_auth: string, body?: { start?: true; damage: number }): Promise<RaidReply> => {
    server.calls.push(body)
    if (server.down) return { type: 'offline' }
    const now = Date.now() + AHEAD
    if (body?.start) server.raid = { startedAt: now, wonAt: 0, hp: 450, starter: 'Moi', fighters: [{ id: 'a', name: 'Moi', skin: '', gear: '', damage: 0, me: true }, { id: 'b', name: 'Kevin', skin: '', gear: '', damage: 3, me: false }] }
    if (body && server.raid && !server.raid.wonAt) {
      me().damage = Math.max(me().damage, body.damage)
      if (server.raid.fighters.reduce((s, f) => s + f.damage, 0) >= server.raid.hp) server.raid.wonAt = now
    }
    return { type: 'raid', now, raid: structuredClone(server.raid) }
  },
}))
const { useGame } = await import('./gameStore')
const { useRaid, serverNow } = await import('./raidStore')

const raid = () => useRaid.getState()
/** Fait tourner la boucle comme dans la page. */
const run = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) {
    raid().tick()
    await vi.advanceTimersByTimeAsync(250)
  }
}

beforeEach(async () => {
  server = { raid: null, down: false, calls: [] }
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('document', { hidden: false })
  // Chaque test repart sans récompense récente
  useGame.setState((s) => ({ game: { ...s.game, permanent: { ...s.game.permanent, raids: { ...s.game.permanent.raids, last: 0 } } } }))
  useGame.getState().setLeague({ group: `G${Math.random()}`, player: 'P' })
  await run(1_000)
})
afterEach(async () => {
  raid().close()
  await vi.advanceTimersByTimeAsync(1_000)
  useGame.getState().setEventsPaused(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const start = async () => {
  await raid().start()
  await run(fightStart(server.raid!.startedAt) - serverNow() + 500)
}

it('alerte, rassemblement, combat, victoire payée une fois', async () => {
  expect(raid()).toMatchObject({ known: true, phase: 'none' })
  await raid().start()
  expect(raid().phase).toBe('gather')
  expect(raid().shoot(false)).toBeNull()
  await run(RAID.gatherMs + 500)
  expect(raid()).toMatchObject({ phase: 'fight', fighting: true })
  expect(useGame.getState().eventsPaused).toBe(true)
  const { won, medals } = useGame.getState().game.permanent.raids
  for (let i = 0; i < 90; i++) expect(raid().shoot(true)).toBe('hit')
  // La vie est à zéro ici : plus rien à tirer, et le serveur est prévenu sans attendre.
  expect(raid().shoot(true)).toBeNull()
  await run(1_000)
  expect(raid().result).toMatchObject({ won: true, damage: 450, reward: { medals: 3 } })
  expect(useGame.getState().game.permanent.raids).toMatchObject({ won: won + 1, medals: medals + 3 })
  await run(1_000)
  raid().close()
  await run(5_000)
  expect(raid()).toMatchObject({ fighting: false, result: null })
  expect(useGame.getState()).toMatchObject({ eventsPaused: false })
  expect(useGame.getState().game.permanent.raids.won).toBe(won + 1)
  // Plus d'appel avant la prochaine alerte possible
  const calls = server.calls.length
  await run(20 * 60_000)
  expect(server.calls.length).toBe(calls)
})

it('tirer pendant une salve laisse sonné trois secondes', async () => {
  await start()
  const id = server.raid!.startedAt, volley = fightStart(id) + volleys(id)[0] + RAID.warnMs
  await run(volley - serverNow() + 200)
  expect(cannons(id, serverNow() - fightStart(id))).toBe('firing')
  expect(raid().shoot(false)).toBe('stunned')
  expect(raid().shoot(false)).toBeNull()
  await run(RAID.stunMs + 250)
  expect(raid().shoot(false)).toBe('hit')
})

it('coupure de réseau : les tirs attendent, et une défaite paie un peu', async () => {
  await start()
  server.down = true
  for (let i = 0; i < 10; i++) raid().shoot(false)
  await run(20_000)
  expect(raid()).toMatchObject({ fighting: true, offline: true, damage: 10 })
  server.down = false
  await run(4_000)
  expect(me().damage).toBe(10)
  await run(fightEnd(server.raid!.startedAt) + RAID.graceMs - serverNow() + 3_000)
  expect(raid().result).toMatchObject({ won: false, damage: 10, reward: { medals: 1 } })
})

it('un duel en cours retarde l’entrée ; une récompense manquée attend le retour', async () => {
  await raid().start()
  useGame.getState().setEventsPaused(true)
  await run(RAID.gatherMs + 5_000)
  expect(raid().fighting).toBe(false)
  me().damage = 40
  server.raid!.wonAt = serverNow()
  await run(6_000)
  useGame.getState().setEventsPaused(false)
  await run(1_000)
  expect(raid().result).toMatchObject({ won: true, damage: 40, reward: { medals: 3 } })
})
