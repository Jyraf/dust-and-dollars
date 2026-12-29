import { create } from 'zustand'
import { createRng } from '../core/rng'
import { parseExport } from '../core/save/codec'
import type { LoadedSave } from '../core/save/serialize'
import { fetchRemote, removeRemote, sendSave, syncAvailable, type RemoteSave } from '../sync/client'
import { decide, newCode, playerActions, readCode, type SyncLink } from '../sync/protocol'
import { gameStorage, useGame } from './gameStore'
import { useUi } from './uiStore'

/** Synchro entre appareils (GDD §15.10). Le code reste dans ce navigateur : il n'est jamais dans la partie exportée. */
const LINK_KEY = 'dust-and-dollars:sync'
const EVERY_MS = 60_000
/** Échecs pendant ce temps : on prévient le joueur, qui croit sa partie en lieu sûr. */
const STUCK_MS = 5 * 60_000

export type SyncStatus = 'idle' | 'busy' | 'ok' | 'offline' | 'full' | 'unknown' | 'badCode' | 'outdated' | 'gone' | 'duel'

/** Deux parties différentes : au joueur de choisir. `joining` : il vient de saisir le code. */
export interface SyncChoice {
  code: string
  remote: LoadedSave
  rev: number
  updatedAt: number
  joining: boolean
}

interface SyncStore {
  link: SyncLink | null
  status: SyncStatus
  lastOk: number
  /** La partie n'arrive plus en ligne depuis un moment. */
  stuck: boolean
  choice: SyncChoice | null
  enable: () => Promise<void>
  join: (text: string) => Promise<void>
  /** Échange avec le serveur, si cet appareil est relié. */
  sync: (leaving?: boolean) => Promise<void>
  choose: (which: 'local' | 'remote' | 'cancel') => Promise<void>
  /** Oublie le code ici ; la partie en ligne et les autres appareils ne changent pas. */
  unlink: () => void
  /** Efface la partie en ligne, puis délie cet appareil. */
  removeOnline: () => Promise<void>
}

function readLink(): SyncLink | null {
  try {
    const link = JSON.parse(gameStorage()?.getItem(LINK_KEY) ?? 'null') as SyncLink | null
    return link && readCode(link.code) && Number.isInteger(link.rev) ? link : null
  } catch {
    return null
  }
}

const actions = () => playerActions(useGame.getState().game)

export const useSync = create<SyncStore>((set, get) => {
  let running = false
  /** Départ demandé pendant un échange : la dernière version doit partir aussi. */
  let leftDuring = false
  let failingSince = 0

  const keep = (link: SyncLink | null) => {
    const store = gameStorage()
    if (link) store?.setItem(LINK_KEY, JSON.stringify(link))
    else store?.removeItem(LINK_KEY)
    set({ link })
  }
  const read = (remote: RemoteSave) => parseExport(remote.data, Date.now(), createRng(Date.now()))

  const done = () => {
    failingSince = 0
    set({ status: 'ok', lastOk: Date.now(), stuck: false })
  }
  const fail = (status: 'offline' | 'full' | 'outdated') => {
    failingSince ||= Date.now()
    // Une page trop ancienne ne se remettra pas toute seule.
    set({ status, stuck: status === 'outdated' || Date.now() - failingSince >= STUCK_MS })
  }

  /** Remplace la partie d'ici ; l'ancienne est mise de côté. */
  const take = (code: string, loaded: LoadedSave, rev: number, auto = false): boolean => {
    if (!useGame.getState().importSave(loaded, auto)) {
      set({ status: 'duel' })
      return false
    }
    keep({ code, rev, actions: actions() })
    done()
    useUi.getState().pushSynced()
    return true
  }

  const send = async (link: SyncLink, leaving = false): Promise<void> => {
    const game = useGame.getState()
    // La partie d'ici doit être enregistrée au moins aussi loin que celle qu'on envoie.
    game.save()
    const sent = actions()
    // Noté avant l'envoi : si la page se ferme avant la réponse, on reconnaîtra notre propre version.
    keep({ ...link, sent })
    const reply = await sendSave(link.code, game.exportSave(), link.rev, leaving)
    // Délié ou relié à autre chose pendant l'échange.
    if (get().link?.code !== link.code) return
    if (reply.type === 'saved') {
      keep({ code: link.code, rev: reply.rev, actions: sent })
      done()
    } else if (reply.type === 'newer') {
      const result = read(reply.remote)
      if (!result.ok) return fail('outdated')
      const { rev, updatedAt } = reply.remote
      const ours = rev === link.rev + 1 && link.sent !== undefined && playerActions(result.state) === link.sent
      if (ours) return send({ code: link.code, rev, actions: link.sent! }, leaving)
      const decision = decide(link, useGame.getState().game, result.state)
      if (decision === 'send') return send({ ...link, rev }, leaving)
      if (decision === 'take') take(link.code, result, rev, true)
      else set({ status: 'idle', choice: { code: link.code, remote: result, rev, updatedAt, joining: false } })
    } else if (reply.type === 'unknown') {
      // Effacée depuis un autre appareil : on ne la recrée pas dans son dos.
      keep(null)
      set({ status: 'gone' })
    } else fail(reply.type === 'full' ? 'full' : 'offline')
  }

  const alone = async (work: () => Promise<void>) => {
    if (running) return
    running = true
    try {
      await work()
    } finally {
      running = false
    }
  }

  return {
    link: syncAvailable ? readLink() : null,
    status: 'idle',
    lastOk: 0,
    stuck: false,
    choice: null,

    enable: () =>
      alone(async () => {
        set({ status: 'busy' })
        const code = newCode()
        const game = useGame.getState()
        game.save()
        const sent = actions()
        const reply = await sendSave(code, game.exportSave(), 0)
        if (reply.type !== 'saved') return set({ status: reply.type === 'full' ? 'full' : 'offline' })
        keep({ code, rev: reply.rev, actions: sent })
        done()
      }),

    join: (text) =>
      alone(async () => {
        const code = readCode(text)
        if (!code) return set({ status: 'badCode' })
        if (get().link?.code === code) return
        set({ status: 'busy' })
        const reply = await fetchRemote(code)
        if (reply.type !== 'found') return set({ status: reply.type === 'unknown' ? 'unknown' : 'offline' })
        const result = read(reply.remote)
        if (!result.ok) return set({ status: 'outdated' })
        set({ status: 'idle', choice: { code, remote: result, rev: reply.remote.rev, updatedAt: reply.remote.updatedAt, joining: true } })
      }),

    sync: async (leaving = false) => {
      const { link, choice } = get()
      if (!link || choice || useGame.getState().takenOver) return
      if (running) {
        leftDuring ||= leaving
        return
      }
      await alone(() => send(link, leaving))
      if (!leftDuring) return
      leftDuring = false
      await get().sync(true)
    },

    choose: async (which) => {
      const { choice } = get()
      if (!choice) return
      if (which === 'cancel') return set({ choice: null, status: 'idle' })
      if (which === 'remote') {
        if (take(choice.code, choice.remote, choice.rev)) set({ choice: null })
        return
      }
      // Celle en ligne va être remplacée : elle reste récupérable ici.
      useGame.getState().shelve(choice.remote)
      keep({ code: choice.code, rev: choice.rev, actions: '' })
      set({ choice: null })
      await get().sync()
    },

    unlink: () => {
      keep(null)
      failingSince = 0
      set({ status: 'idle', choice: null, stuck: false })
    },

    removeOnline: () =>
      alone(async () => {
        const { link } = get()
        if (!link) return
        const reply = await removeRemote(link.code)
        if (reply.type !== 'removed') return set({ status: 'offline' })
        keep(null)
        set({ status: 'gone' })
      }),
  }
})

/** Seul l'appareil qu'on regarde envoie sa partie : à l'ouverture, toutes les minutes, et en partant. */
export function startSync(): () => void {
  if (!syncAvailable) return () => {}
  const { sync, join } = useSync.getState()
  const onVisibility = () => void sync(document.hidden)
  // Lien « …#sync=CODE » reçu d'un autre appareil ; le code ne doit pas rester dans la barre d'adresse.
  const onHash = () => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get('sync')
    if (!code) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    void join(code)
  }
  onHash()
  void sync()
  const timer = window.setInterval(() => !document.hidden && void sync(), EVERY_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('hashchange', onHash)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('hashchange', onHash)
  }
}
