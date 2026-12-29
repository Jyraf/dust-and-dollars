import { beforeEach, expect, it, vi } from 'vitest'
import type { RemoteSave, Reply } from '../sync/client'
import type { GameState } from '../core/state/types'

/** Synchro (GDD §15.10) : cet appareil est le vrai, l'autre écrit directement sur le faux serveur. */
let server: RemoteSave | null = null
let down = false
vi.mock('../sync/client', () => ({
  syncAvailable: true,
  fetchRemote: async (): Promise<Reply> => (server ? { type: 'found', remote: { ...server } } : { type: 'unknown' }),
  removeRemote: async (): Promise<Reply> => ({ type: 'removed' }),
  sendSave: async (_code: string, data: string, baseRev: number): Promise<Reply> => {
    if (down) return { type: 'offline' }
    if (baseRev !== (server?.rev ?? 0)) return { type: 'newer', remote: { ...server! } }
    server = { data, rev: baseRev + 1, updatedAt: Date.now() }
    return { type: 'saved', rev: server.rev }
  },
}))
const kept = new Map<string, string>()
vi.stubGlobal('window', { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }, location: { search: '' } })
const { useGame } = await import('./gameStore')
const { useSync } = await import('./syncStore')
const { exportSave, parseExport } = await import('../core/save/codec')
const { createRng } = await import('../core/rng')

const game = () => useGame.getState().game
const town = () => game().layer1.townsFounded
const online = () => {
  const read = parseExport(server!.data, Date.now(), createRng(1))
  if (!read.ok) throw new Error(read.error)
  return read.state
}
/** Une partie arrivée à cette ville, avec ce nombre de tirs. */
const at = (state: GameState, towns: number, clicks: number): GameState => ({
  ...state,
  layer1: { ...state.layer1, townsFounded: towns, townName: `Ville ${towns}` },
  permanent: { ...state.permanent, stats: { ...state.permanent.stats, clicks } },
})
const here = (towns: number, clicks: number) => useGame.setState({ game: at(game(), towns, clicks) })
/** L'autre appareil enregistre sa partie par-dessus celle en ligne. */
const there = (towns: number, clicks: number) => (server = { data: exportSave(at(game(), towns, clicks), Date.now()), rev: server!.rev + 1, updatedAt: Date.now() })
const sync = () => useSync.getState().sync()

beforeEach(async () => {
  server = null
  down = false
  useSync.getState().unlink()
  useGame.getState().resetAll()
  here(5, 100)
  await useSync.getState().enable()
})

it('reprend sans question la suite jouée ailleurs', async () => {
  there(6, 150)
  await sync()
  expect(town()).toBe(6)
  expect(useSync.getState().choice).toBeNull()
})

it('ne reprend jamais tout seul une partie moins avancée', async () => {
  there(2, 40)
  await sync()
  expect(town()).toBe(5)
  expect(useSync.getState().choice).not.toBeNull()
})

it('un appareil resté ouvert sans joueur ne provoque pas de question', async () => {
  there(5, 100)
  here(6, 130)
  await sync()
  expect(useSync.getState().choice).toBeNull()
  expect(online().layer1.townsFounded).toBe(6)
})

it('demande si les deux appareils ont joué', async () => {
  there(6, 150)
  here(5, 120)
  await sync()
  expect(useSync.getState().choice).not.toBeNull()
})

it('quel que soit le choix, l’autre partie reste récupérable, et y revenir ne perd rien', async () => {
  for (const which of ['local', 'remote'] as const) {
    here(8, 900)
    await sync()
    there(9, 950)
    here(8, 920)
    await sync()
    await useSync.getState().choose(which)
    const [won, lost] = which === 'local' ? [8, 9] : [9, 8]
    expect(town()).toBe(won)
    useGame.getState().restore(useGame.getState().shelf().find((s) => s.towns === lost)!.id)
    expect(town()).toBe(lost)
    expect(useGame.getState().shelf().some((s) => s.towns === won)).toBe(true)
    await sync()
    expect(online().layer1.townsFounded).toBe(lost)
  }
})

it('les reprises automatiques ne chassent pas une partie mise de côté par un choix', async () => {
  there(7, 300)
  here(5, 120)
  await sync()
  await useSync.getState().choose('remote')
  for (let i = 0; i < 12; i++) {
    there(8 + i, 400 + i)
    await sync()
  }
  expect(town()).toBe(19)
  expect(useGame.getState().shelf().some((s) => s.towns === 5)).toBe(true)
})

it('prévient quand la synchro ne marche plus depuis cinq minutes', async () => {
  vi.useFakeTimers()
  down = true
  await sync()
  expect(useSync.getState().stuck).toBe(false)
  vi.advanceTimersByTime(6 * 60_000)
  await sync()
  expect(useSync.getState().stuck).toBe(true)
  down = false
  await sync()
  expect(useSync.getState().stuck).toBe(false)
  vi.useRealTimers()
})
