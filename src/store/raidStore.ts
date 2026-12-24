import { create } from 'zustand'
import { cannons, fightEnd, fightStart, RAID } from '../content/raid'
import { t } from '../i18n'
import type { RaidReward } from '../core/engine/raids'
import { callRaid, syncAvailable } from '../sync/client'
import { toScore } from '../sync/league'
import type { Raid, RaidReply } from '../sync/raid'
import { rehearse } from '../sync/rehearsal'
import { useGame } from './gameStore'
import { useLeague } from './leagueStore'
import { useUi } from './uiStore'

/**
 * Déroulement du combat en coop (GDD §9.12), hors de la sauvegarde. Une boucle décide quand interroger le serveur,
 * quand entrer dans le combat et quand verser les récompenses. Toutes les heures sont celles du serveur.
 */
export type RaidPhase = 'none' | 'gather' | 'fight' | 'over'
export interface RaidResult {
  won: boolean
  damage: number
  reward: RaidReward | null
}
interface RaidStore {
  /** Le serveur a répondu au moins une fois : avant cela, on ne propose rien. */
  known: boolean
  raid: Raid | null
  phase: RaidPhase
  /** Le combat occupe l'écran. */
  fighting: boolean
  /** Dégâts du joueur, comptés ici ; le serveur les apprend toutes les deux secondes. */
  damage: number
  stunnedUntil: number
  result: RaidResult | null
  offline: boolean
  busy: boolean
  /** Alerte à laquelle le joueur a dit non. */
  declined: number
  /** Répétition avec de faux coéquipiers (debug). */
  rehearsing: boolean
  start: () => Promise<void>
  join: () => Promise<void>
  decline: () => void
  shoot: (weak: boolean) => 'hit' | 'stunned' | null
  close: () => void
  rehearse: () => void
  /** Un pas de la boucle. */
  tick: () => void
}

const STEP_MS = 250
const EVERY = { fight: 2_000, closing: 900, gather: 4_000, watch: 5_000, idle: 30_000, hidden: 60_000, retry: 10_000 }
/** À la fin, on ignore les clics un instant : le joueur martèle encore. */
const CLICK_GRACE_MS = 800

/** Écart entre l'horloge du serveur et celle de l'appareil. */
let offset = 0
export const serverNow = (): number => Date.now() + offset
let crew = ''
let nextCallAt = 0
let lastCallAt = 0
/** Heure du serveur à la dernière réponse. */
let seenAt = 0
let sent = 0
let calling = false
let resultAt = 0
/** Combat déjà montré jusqu'au bout. */
let closed = 0
let fake: ReturnType<typeof rehearse> | null = null

const phaseOf = (raid: Raid | null, now: number): RaidPhase =>
  !raid ? 'none' : raid.wonAt || now > fightEnd(raid.startedAt) + RAID.graceMs ? 'over' : now < fightStart(raid.startedAt) ? 'gather' : 'fight'
export const myFighter = (raid: Raid | null) => raid?.fighters.find((f) => f.me)
/** Prochaine alerte possible ; 0 = tout de suite. */
export const nextRaidAt = (raid: Raid | null): number => (raid ? raid.startedAt + RAID.everyMs : 0)
/** Vie restante, avec les tirs du joueur que le serveur ne connaît pas encore. */
export const hpLeft = (raid: Raid, damage: number): number =>
  raid.wonAt ? 0 : Math.max(0, raid.hp - raid.fighters.reduce((sum, f) => sum + (f.me ? Math.max(f.damage, damage) : f.damage), 0))

export const useRaid = create<RaidStore>((set, get) => {
  const pace = (): number => {
    const { phase, raid, fighting } = get(), now = serverNow()
    if (fighting && raid) return now > fightEnd(raid.startedAt) ? EVERY.closing : EVERY.fight
    // Personne ne peut sonner l'alerte avant l'heure : inutile de demander.
    if (phase === 'none' || phase === 'over') return Math.max(document.hidden ? EVERY.hidden : EVERY.idle, nextRaidAt(raid) - now)
    if (document.hidden) return EVERY.hidden
    if (phase === 'gather') return EVERY.gather
    return EVERY.watch
  }

  const receive = (reply: RaidReply) => {
    if (reply.type !== 'raid') {
      // Pas encore dans le classement : on s'y inscrit, puis on redemande.
      if (reply.type === 'member') void useLeague.getState().refresh(true)
      set({ offline: true })
      nextCallAt = Date.now() + (get().fighting ? EVERY.fight : EVERY.retry)
      return
    }
    offset = reply.now - Date.now()
    seenAt = reply.now
    const fresh = reply.raid?.startedAt !== get().raid?.startedAt
    set({ known: true, offline: false, raid: reply.raid, phase: phaseOf(reply.raid, reply.now), ...(fresh && !get().fighting ? { damage: myFighter(reply.raid)?.damage ?? 0 } : {}) })
    nextCallAt = Date.now() + pace()
  }

  const call = async (body?: { start?: true; damage: number }) => {
    if (calling) return
    calling = true
    lastCallAt = Date.now()
    const asked = crew, { group, player } = useGame.getState().game.permanent.league
    if (body) sent = body.damage
    const reply = fake ? fake(body?.damage ?? 0) : await callRaid(`${group}.${player}`, body)
    calling = false
    // Le joueur a changé de groupe entre-temps.
    if (asked === crew) receive(reply)
  }
  /** Une action du joueur passe devant l'interrogation en cours. */
  const act = async (body: { start?: true; damage: number }) => {
    if (get().busy) return
    set({ busy: true })
    while (calling) await new Promise((done) => window.setTimeout(done, 50))
    await call(body)
    set({ busy: false })
    step()
  }

  const reset = () => {
    nextCallAt = sent = 0
    if (get().fighting) useGame.getState().setEventsPaused(false)
    set({ known: false, raid: null, phase: 'none', fighting: false, damage: 0, stunnedUntil: 0, result: null, offline: false })
  }

  const enter = () => {
    useGame.getState().setEventsPaused(true)
    useUi.getState().closePanel()
    set({ fighting: true, result: null, stunnedUntil: 0, damage: Math.max(get().damage, myFighter(get().raid)?.damage ?? 0) })
    nextCallAt = 0
  }

  const settle = (raid: Raid) => {
    const damage = Math.max(get().fighting ? get().damage : 0, myFighter(raid)?.damage ?? 0)
    const friends = raid.fighters.filter((f) => !f.me && f.damage > 0).length
    resultAt = Date.now()
    set({ result: { won: raid.wonAt > 0, damage, reward: useGame.getState().resolveRaid({ startedAt: raid.startedAt, won: raid.wonAt > 0, damage, friends }, get().rehearsing) } })
  }

  const step = () => {
    const { game, takenOver, eventsPaused } = useGame.getState()
    const { group, player } = game.permanent.league
    const key = fake ? 'rehearsal' : group && player ? `${group}.${player}` : ''
    if (key !== crew) {
      crew = key
      reset()
    }
    if (!key || takenOver) return
    const now = serverNow(), { raid, fighting, result, damage } = get()
    const phase = phaseOf(raid, now)
    if (phase !== get().phase) {
      set({ phase })
      nextCallAt = Math.min(nextCallAt, Date.now() + pace())
    }
    if (raid) {
      const mine = myFighter(raid), pending = game.permanent.raids.last < raid.startedAt && closed !== raid.startedAt
      // Le verdict vient toujours du serveur : victoire, ou réponse reçue après les derniers tirs.
      const decided = raid.wonAt > 0 || seenAt > fightEnd(raid.startedAt) + RAID.graceMs
      if (fighting && decided && !result) settle(raid)
      else if (!fighting && mine && pending && !eventsPaused && !document.hidden) {
        if (phase === 'fight') enter()
        // Parti avant la fin : sa récompense l'attendait.
        else if (decided && mine.damage > 0) {
          enter()
          settle(raid)
        }
      }
    }
    if (calling) return
    const since = Date.now() - lastCallAt
    const urgent = get().fighting && !get().result && raid && since > 400 && damage > sent && (hpLeft(raid, damage) === 0 || now > fightEnd(raid.startedAt))
    if (!urgent && Date.now() < nextCallAt) return
    void call(get().fighting && !get().result ? { damage: get().damage } : undefined)
  }

  return {
    known: false,
    raid: null,
    phase: 'none',
    fighting: false,
    damage: 0,
    stunnedUntil: 0,
    result: null,
    offline: false,
    busy: false,
    declined: 0,
    rehearsing: false,

    start: () => act({ start: true, damage: 0 }),
    join: () => act({ damage: 0 }),
    decline: () => set((s) => ({ declined: s.raid?.startedAt ?? 0 })),

    shoot: (weak) => {
      const { raid, fighting, result, stunnedUntil, damage } = get(), now = serverNow()
      if (!raid || !fighting || result || raid.wonAt || now < fightStart(raid.startedAt) || now >= fightEnd(raid.startedAt) || hpLeft(raid, damage) === 0) return null
      if (now < stunnedUntil) return null
      if (cannons(raid.startedAt, now - fightStart(raid.startedAt)) === 'firing') {
        set({ stunnedUntil: now + RAID.stunMs })
        return 'stunned'
      }
      set({ damage: damage + (weak ? RAID.weakDamage : 1) })
      return 'hit'
    },

    close: () => {
      const { fighting, result, raid, offline } = get()
      // Sans réseau à la fin, on peut partir : la récompense viendra plus tard.
      const stuck = offline && raid && serverNow() > fightEnd(raid.startedAt) + RAID.graceMs
      if (!fighting || (result ? Date.now() - resultAt < CLICK_GRACE_MS : !stuck)) return
      if (result) closed = raid?.startedAt ?? 0
      useGame.getState().setEventsPaused(false)
      fake = null
      set({ fighting: false, result: null, rehearsing: false })
      step()
    },

    rehearse: () => {
      if (get().fighting || useGame.getState().eventsPaused) return
      const { name, skin = '', gear = '' } = toScore(useGame.getState().game)
      fake = rehearse({ name, skin, gear })
      set({ rehearsing: true })
      step()
    },
    tick: step,
  }
})

/** Tant que la page est ouverte ; s'arrête sans rien laisser derrière. */
export function startRaids(): () => void {
  const timer = window.setInterval(() => (syncAvailable || useRaid.getState().rehearsing) && useRaid.getState().tick(), STEP_MS)
  const onShow = () => { if (!document.hidden) nextCallAt = Math.min(nextCallAt, Date.now() + 500) }
  document.addEventListener('visibilitychange', onShow)
  // Le jeu est dans un autre onglet : le titre prévient.
  const title = document.title
  const stop = useRaid.subscribe(({ raid, phase, fighting, declined }) => {
    const calls = (phase === 'gather' || phase === 'fight') && !fighting && declined !== raid?.startedAt
    const wanted = calls ? t('raid.tabTitle') : title
    if (document.title !== wanted) document.title = wanted
  })
  return () => {
    stop()
    document.title = title
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onShow)
  }
}
