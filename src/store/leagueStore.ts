import { create } from 'zustand'
import { readCode, newCode, CREW_CODE_LENGTH } from '../sync/protocol'
import { fetchRivals, leaveLeague, sendScore, syncAvailable } from '../sync/client'
import { toScore, type Rival } from '../sync/league'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/** Classement entre amis (GDD §9.8). Le groupe et le secret du joueur suivent la partie (`permanent.league`). */
const EVERY_MS = 5 * 60_000
/** Rouvrir le panneau n'envoie pas à chaque fois. */
const FRESH_MS = 15_000

export type LeagueStatus = 'idle' | 'busy' | 'offline' | 'full' | 'unknown' | 'badCode' | 'noName'

interface LeagueStore {
  rivals: Rival[]
  status: LeagueStatus
  updatedAt: number
  /** Code reçu dans un lien d'invitation. */
  invite: string
  start: () => Promise<void>
  join: (code: string) => Promise<void>
  refresh: (force?: boolean) => Promise<void>
  leave: () => Promise<void>
}

const league = () => useGame.getState().game.permanent.league

export const useLeague = create<LeagueStore>((set, get) => {
  const send = async (group: string, player: string): Promise<boolean> => {
    const reply = await sendScore(group, player, toScore(useGame.getState().game))
    if (reply.type !== 'rivals') {
      set({ status: reply.type === 'full' ? 'full' : 'offline' })
      return false
    }
    set({ rivals: reply.rivals, status: 'idle', updatedAt: Date.now() })
    return true
  }
  const enter = async (group: string) => {
    const player = league().player || newCode()
    if (await send(group, player)) {
      useGame.getState().setLeague({ group, player })
      set({ invite: '' })
    }
  }
  const named = () => {
    if (useGame.getState().game.permanent.settings.outlawName.trim()) return true
    set({ status: 'noName' })
    return false
  }

  return {
    rivals: [],
    status: 'idle',
    updatedAt: 0,
    invite: '',

    start: async () => {
      if (get().status === 'busy' || !named()) return
      set({ status: 'busy' })
      await enter(newCode(CREW_CODE_LENGTH))
    },

    join: async (text) => {
      if (get().status === 'busy' || !named()) return
      const code = readCode(text, CREW_CODE_LENGTH)
      if (!code) return set({ status: 'badCode' })
      set({ status: 'busy' })
      // Un code mal recopié créerait un groupe vide : on vérifie qu'il y a déjà quelqu'un.
      const reply = await fetchRivals(code)
      if (reply.type !== 'rivals') return set({ status: 'offline' })
      if (reply.rivals.length === 0) return set({ status: 'unknown' })
      await enter(code)
    },

    refresh: async (force = false) => {
      const { group, player } = league()
      if (!group || get().status === 'busy' || useGame.getState().takenOver) return
      if (!force && Date.now() - get().updatedAt < FRESH_MS) return
      if (!named()) return
      set({ status: 'busy' })
      await send(group, player)
    },

    leave: async () => {
      const { group, player } = league()
      if (!group || get().status === 'busy') return
      set({ status: 'busy' })
      const reply = await leaveLeague(group, player)
      if (reply.type !== 'removed') return set({ status: 'offline' })
      useGame.getState().setLeague({ group: '', player: '' })
      set({ rivals: [], status: 'idle', updatedAt: 0 })
    },
  }
})

/** Envoie le score toutes les 5 minutes quand on regarde le jeu, et lit les invitations « …#groupe=CODE ». */
export function startLeague(): () => void {
  if (!syncAvailable) return () => {}
  const onHash = () => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get('groupe')
    if (!code) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    useLeague.setState({ invite: code.slice(0, 20) })
    if (useUi.getState().panel !== 'league') useUi.getState().togglePanel('league')
  }
  onHash()
  const timer = window.setInterval(() => !document.hidden && void useLeague.getState().refresh(), EVERY_MS)
  window.addEventListener('hashchange', onHash)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('hashchange', onHash)
  }
}
