import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cannons, RAID, STAGES, volleyAt } from '../content/raid'
import type { Raid, RaidBody, RaidDue, RaidReply } from '../sync/raid'

/** Déroulement du siège en coop (GDD §9.12), avec un faux serveur dont l'horloge avance de 7 s. */
const AHEAD = 7_000, HP = 100
let server: { raid: Raid | null; dues: RaidDue[]; mine: number; down: boolean; calls: (RaidBody | number)[] }
const me = () => server.raid!.fighters[0]
const pass = (now: number) => {
  const raid = server.raid!
  if (server.mine) server.dues.push({ stage: raid.stage, damage: server.mine, doneAt: now })
  server.mine = 0
  raid.stage++
  raid.left = raid.stage < STAGES ? HP : 0
}
vi.mock('../sync/client', () => ({
  syncAvailable: true,
  sendScore: async () => ({ type: 'offline' }),
  fetchRivals: async () => ({ type: 'offline' }),
  leaveLeague: async () => ({ type: 'offline' }),
  callRaid: async (_auth: string, body: RaidBody | number): Promise<RaidReply> => {
    server.calls.push(body)
    if (server.down) return { type: 'offline' }
    const now = Date.now() + AHEAD, since = typeof body === 'number' ? body : body.since
    if (typeof body !== 'number') {
      if (body.start && (!server.raid || server.raid.stage >= STAGES)) {
        const fighter = { skin: '', gear: '', damage: 0 }
        server.raid = { id: now, number: (server.raid?.number ?? 0) + 1, starter: 'Moi', stage: 0, hp: HP, left: HP, fighters: [{ id: 'a', name: 'Moi', ...fighter, here: true, me: true }, { id: 'b', name: 'Kevin', ...fighter, here: false, me: false }] }
      } else if (server.raid?.id === body.siege && server.raid.stage < STAGES) {
        const added = Math.max(0, body.damage - me().damage)
        me().damage += added
        server.mine += added
        server.raid.left = Math.max(0, server.raid.left - added)
        if (!server.raid.left) pass(now)
      }
    }
    return structuredClone({ type: 'raid', now, raid: server.raid, dues: server.dues.filter((d) => d.doneAt > since) })
  },
}))
const { useGame } = await import('./gameStore')
const { useRaid, serverNow, gunsNow } = await import('./raidStore')
const { useUi } = await import('./uiStore')

const raid = () => useRaid.getState()
const medals = () => useGame.getState().game.permanent.raids.medals
/** Fait tourner la boucle comme dans la page. */
const run = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) {
    raid().tick()
    await vi.advanceTimersByTimeAsync(250)
  }
}
/** Tire en laissant passer les salves. */
const fire = async (shots: number, weak = false) => {
  for (let i = 0; i < shots; i++) {
    while (cannons(server.raid!.id, serverNow()) === 'firing') await run(250)
    expect(raid().shoot(weak)).toBe('hit')
  }
}

beforeEach(async () => {
  server = { raid: null, dues: [], mine: 0, down: false, calls: [] }
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('document', { hidden: false })
  // Chaque test repart sans récompense récente
  useGame.setState((s) => ({ game: { ...s.game, permanent: { ...s.game.permanent, raids: { ...s.game.permanent.raids, last: 0 } } } }))
  useGame.getState().setLeague({ group: `G${Math.random()}`, player: 'P' })
  useUi.setState({ toasts: [] })
  await run(1_000)
})
afterEach(async () => {
  await vi.advanceTimersByTimeAsync(1_000)
  raid().leave()
  // Le dernier appel se termine tant que la fausse page existe.
  await vi.advanceTimersByTimeAsync(100)
  useGame.getState().setEventsPaused(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('lancer, casser les quatre étapes, puis relancer aussitôt', async () => {
  expect(raid()).toMatchObject({ known: true, raid: null, fighting: false })
  await raid().launch()
  await run(500)
  expect(raid()).toMatchObject({ fighting: true, won: false })
  expect(useGame.getState().eventsPaused).toBe(true)
  const before = medals()
  await fire(HP / RAID.weakDamage, true)
  // La vie est à zéro ici : plus rien à tirer, et le serveur est prévenu sans attendre.
  expect(raid().shoot(true)).toBeNull()
  await run(1_000)
  expect(raid()).toMatchObject({ fighting: true, won: false, news: { stage: 0, reward: { medals: 2 } } })
  expect(medals()).toBe(before + 2)
  for (let stage = 1; stage < STAGES; stage++) {
    await fire(HP / RAID.weakDamage, true)
    await run(1_000)
  }
  expect(raid()).toMatchObject({ won: true, news: { stage: STAGES - 1, reward: { medals: 6 } } })
  expect(medals()).toBe(before + 12)
  const first = server.raid!.id
  await run(1_000)
  await raid().launch()
  expect(raid()).toMatchObject({ fighting: true, won: false, damage: 0, news: null, raid: { number: 2, stage: 0 } })
  expect(server.raid!.id).toBeGreaterThan(first)
  await fire(3)
  expect(raid().damage).toBe(3)
})

it('partir et revenir : les dégâts restent, le jeu reprend entre-temps', async () => {
  await raid().launch()
  await fire(30)
  raid().leave()
  expect(raid().fighting).toBe(false)
  expect(useGame.getState().eventsPaused).toBe(false)
  await run(1_000)
  expect(me().damage).toBe(30)
  // Hors du combat, on se contente de regarder, une fois par minute.
  server.calls = []
  await run(5 * 60_000)
  expect(server.calls.length).toBeLessThan(7)
  expect(server.calls.every((c) => typeof c === 'number')).toBe(true)
  raid().enter()
  await fire(5)
  await run(2_500)
  expect(me().damage).toBe(35)
  expect(raid().raid!.left).toBe(HP - 35)
})

it('une étape tombée sans lui est payée par une notification, une seule fois', async () => {
  await raid().launch()
  await fire(30)
  raid().leave()
  await run(1_000)
  const before = medals()
  pass(serverNow())
  await run(130_000)
  expect(medals()).toBe(before + 2)
  expect(useUi.getState().toasts.filter((x) => x.kind === 'siege')).toHaveLength(1)
})

it('tirer pendant une salve laisse sonné trois secondes ; l’arrivant a un répit', async () => {
  await raid().launch()
  const id = server.raid!.id
  let n = Math.floor(serverNow() / RAID.volleyEveryMs)
  while (volleyAt(id, n) < serverNow() + RAID.arrivalMs) n++
  await run(volleyAt(id, n) + RAID.warnMs + 200 - serverNow())
  expect(cannons(id, serverNow())).toBe('firing')
  expect(raid().shoot(false)).toBe('stunned')
  expect(raid().shoot(false)).toBeNull()
  raid().leave()
  raid().enter()
  expect(raid().shoot(false)).toBe('hit')
})

it('une salve commencée pendant le répit ne compte pas', () => {
  const id = 1_798_000_000_000, at = volleyAt(id, Math.floor(id / RAID.volleyEveryMs) + 5), firing = at + RAID.warnMs + 200
  const raid = { id } as Raid
  expect(gunsNow(raid, 0, firing)).toBe('firing')
  expect(gunsNow(raid, at + 500, firing)).toBe('calm')
})

it('coupure de réseau : les tirs attendent le retour du serveur', async () => {
  await raid().launch()
  await run(1_000)
  server.down = true
  await fire(10)
  await run(20_000)
  expect(raid()).toMatchObject({ fighting: true, offline: true, damage: 10 })
  server.down = false
  await run(4_000)
  expect(me().damage).toBe(10)
  expect(raid().offline).toBe(false)
})

it('un ami présent renforce la cible jaune ; qui s’endort rentre en ville', async () => {
  await raid().launch()
  server.raid!.fighters[1].here = true
  await run(2_500)
  await fire(1, true)
  expect(raid().damage).toBe(RAID.weakDamage + 1)
  await run(3 * 60_000 + 1_000)
  expect(raid().fighting).toBe(false)
})

it('l’essai garde ses dégâts quand on repart en ville, et ne rapporte rien', async () => {
  const before = medals()
  raid().rehearse()
  await run(500)
  expect(raid()).toMatchObject({ fighting: true, rehearsing: true })
  expect(raid().shoot(false)).toBe('hit')
  raid().leave()
  await run(1_000)
  expect(raid()).toMatchObject({ fighting: false, rehearsing: true, damage: 1 })
  raid().rehearse()
  expect(raid()).toMatchObject({ fighting: true, damage: 1 })
  raid().skipStage()
  await run(8_000)
  expect(raid().raid!.stage).toBe(1)
  raid().endRehearsal()
  await run(1_000)
  expect(raid()).toMatchObject({ fighting: false, rehearsing: false, raid: null })
  expect(medals()).toBe(before)
})
