import { create } from 'zustand'
import { cannons, lastVolley, RAID, STAGES, weakDamage } from '../content/raid'
import { formatNumber } from '../core/numbers/format'
import { t } from '../i18n'
import type { RaidReward } from '../core/engine/raids'
import { callRaid, syncAvailable } from '../sync/client'
import { toScore } from '../sync/league'
import type { Raid, RaidBody, RaidReply } from '../sync/raid'
import { rehearse } from '../sync/rehearsal'
import { useGame } from './gameStore'
import { useLeague } from './leagueStore'
import { useUi } from './uiStore'

/**
 * Déroulement du siège en coop (GDD §9.12), hors de la sauvegarde. On entre et on sort quand on veut ;
 * une boucle échange les dégâts avec le serveur et verse les étapes passées. Toutes les heures sont celles du serveur.
 */
/** Une étape vient de céder sous les yeux du joueur. */
export interface RaidNews {
  stage: number
  /** Heure de l'appareil : l'annonce s'efface d'elle-même. */
  at: number
  reward: RaidReward | null
}
interface RaidStore {
  /** Le serveur a répondu au moins une fois : avant cela, on ne propose rien. */
  known: boolean
  raid: Raid | null
  /** Le siège occupe l'écran. */
  fighting: boolean
  enteredAt: number
  /** Les canons se taisent jusque-là : on vient d'arriver, ou une étape vient de céder. */
  calmUntil: number
  /** Dégâts du joueur depuis le début du siège, comptés ici ; le serveur les apprend toutes les deux secondes. */
  damage: number
  stunnedUntil: number
  news: RaidNews | null
  /** L'ennemi est tombé pendant que le joueur était là. */
  won: boolean
  offline: boolean
  busy: boolean
  /** Répétition avec de faux coéquipiers (debug). */
  rehearsing: boolean
  /** Lance le siège suivant et entre dedans. */
  launch: () => Promise<void>
  /** Rejoint le siège en cours. */
  enter: () => void
  shoot: (weak: boolean) => 'hit' | 'stunned' | null
  leave: () => void
  /** `number` : numéro du premier siège de l'essai, qui décide de l'ennemi. */
  rehearse: (number?: number) => void
  skipStage: () => void
  endRehearsal: () => void
  /** Un pas de la boucle. */
  tick: () => void
}

const STEP_MS = 250
const EVERY = { fight: 2_000, resting: 5_000, watch: 15_000, idle: 60_000, hidden: 300_000, retry: 10_000 }
/** À la victoire, on ignore les clics un instant : le joueur martèle encore. */
const CLICK_GRACE_MS = 800
/** Sans un tir pendant ce temps, on rentre en ville : les événements reprennent. */
const ASLEEP_MS = 180_000

/** Écart entre l'horloge du serveur et celle de l'appareil. */
let offset = 0
export const serverNow = (): number => Date.now() + offset
let crew = ''
let nextCallAt = 0
let lastCallAt = 0
let calling = false
let wonAt = 0
/** Dernier tir ou dernière entrée. */
let activeAt = 0
let fake: ReturnType<typeof rehearse> | null = null

export const myFighter = (raid: Raid | null) => raid?.fighters.find((f) => f.me)
/** Amis qui se battent en ce moment. */
export const friendsHere = (raid: Raid | null): number => raid?.fighters.filter((f) => f.here && !f.me).length ?? 0
export const siegeOpen = (raid: Raid | null): raid is Raid => !!raid && raid.stage < STAGES
/** Vie restante de l'étape, avec les tirs du joueur que le serveur ne connaît pas encore. */
export const hpLeft = (raid: Raid, damage: number): number => Math.max(0, raid.left - Math.max(0, damage - (myFighter(raid)?.damage ?? 0)))
/** Une salve partie pendant le répit ne compte pas : on n'arrive jamais au milieu. */
export const gunsNow = (raid: Raid, calmUntil: number, now: number) => (Math.min(now, lastVolley(raid.id, now)) < calmUntil ? 'calm' : cannons(raid.id, now))

export const useRaid = create<RaidStore>((set, get) => {
  const pace = (): number => {
    const { fighting, raid } = get()
    if (fighting) return Date.now() - activeAt < 5_000 ? EVERY.fight : EVERY.resting
    if (document.hidden) return EVERY.hidden
    return friendsHere(raid) ? EVERY.watch : EVERY.idle
  }

  const receive = (reply: RaidReply) => {
    if (reply.type !== 'raid') {
      // Pas encore dans le classement : on s'y inscrit, puis on redemande.
      if (reply.type === 'member') void useLeague.getState().refresh(true)
      set({ offline: true })
      nextCallAt = Date.now() + (get().fighting ? EVERY.fight : EVERY.retry)
      return
    }
    const { raid: before, fighting, damage } = get(), { raid } = reply
    offset = reply.now - Date.now()
    const fresh = raid?.id !== before?.id, mine = myFighter(raid)?.damage ?? 0
    set({ known: true, offline: false, raid, damage: fresh ? mine : Math.max(mine, damage) })
    const reward = useGame.getState().resolveRaid(reply.dues, !!fake)
    const passed = raid && !fresh && before ? raid.stage > before.stage : false
    if (fighting && raid && passed) {
      set({ news: { stage: raid.stage - 1, at: Date.now(), reward }, calmUntil: serverNow() + RAID.arrivalMs })
      if (raid.stage >= STAGES) {
        wonAt = Date.now()
        set({ won: true, stunnedUntil: 0 })
      }
    } else {
      if (fighting && fresh && before) set({ news: null, won: false, enteredAt: serverNow(), calmUntil: serverNow() + RAID.arrivalMs, stunnedUntil: 0 })
      // Passée sans lui, ou pendant une coupure.
      if (reward && !fake) useUi.getState().pushSiege(t('raid.toast', { count: reward.stages, gain: formatNumber(reward.gain), medals: t('raid.medals', { count: reward.medals }) }))
    }
    nextCallAt = Date.now() + pace()
  }

  const call = async (body?: Omit<RaidBody, 'since'>) => {
    if (calling) return
    calling = true
    lastCallAt = Date.now()
    const asked = crew, { league: { group, player }, raids } = useGame.getState().game.permanent
    const full = body ? { ...body, since: raids.last } : raids.last
    const reply = fake ? fake.call(full) : await callRaid(`${group}.${player}`, full)
    calling = false
    // Le joueur a changé de groupe entre-temps.
    if (asked === crew) receive(reply)
  }

  const reset = () => {
    nextCallAt = 0
    if (get().fighting) useGame.getState().setEventsPaused(false)
    set({ known: false, raid: null, fighting: false, damage: 0, stunnedUntil: 0, news: null, won: false, offline: false })
  }

  const step = () => {
    const { game, takenOver } = useGame.getState()
    const { group, player } = game.permanent.league
    const key = fake ? 'rehearsal' : group && player ? `${group}.${player}` : ''
    if (key !== crew) {
      crew = key
      reset()
    }
    if (!key || takenOver) return
    if (get().fighting && Date.now() - activeAt > ASLEEP_MS) get().leave()
    // Devant la fiche de victoire, plus rien à demander : le bouton rejoint ou lance le suivant.
    if (calling || get().won) return
    const { raid, fighting, damage } = get()
    const open = siegeOpen(raid), pending = open && damage > (myFighter(raid)?.damage ?? 0)
    // Étape finie ici, ou départ : le serveur l'apprend sans attendre.
    const urgent = pending && Date.now() - lastCallAt > 400 && !get().offline && (!fighting || hpLeft(raid, damage) === 0)
    if (!urgent && Date.now() < nextCallAt) return
    void call(open && (fighting || pending) ? { siege: raid.id, damage } : undefined)
  }

  return {
    known: false,
    raid: null,
    fighting: false,
    enteredAt: 0,
    calmUntil: 0,
    damage: 0,
    stunnedUntil: 0,
    news: null,
    won: false,
    offline: false,
    busy: false,
    rehearsing: false,

    launch: async () => {
      if (get().busy || (get().fighting && Date.now() - wonAt < CLICK_GRACE_MS)) return
      activeAt = Date.now()
      set({ busy: true })
      // Une action du joueur passe devant l'interrogation en cours.
      while (calling) await new Promise((done) => window.setTimeout(done, 50))
      await call({ start: true, siege: get().raid?.id ?? 0, damage: 0 })
      set({ busy: false })
      if (!get().offline) get().enter()
    },

    enter: () => {
      const { raid, fighting } = get()
      if (fighting || !siegeOpen(raid) || useGame.getState().eventsPaused) return
      useGame.getState().setEventsPaused(true)
      useUi.getState().closePanel()
      activeAt = Date.now()
      nextCallAt = 0
      set({ fighting: true, won: false, news: null, stunnedUntil: 0, enteredAt: serverNow(), calmUntil: serverNow() + RAID.arrivalMs })
      step()
    },

    shoot: (weak) => {
      const { raid, fighting, won, stunnedUntil, damage, calmUntil } = get(), now = serverNow()
      if (!fighting || won || !siegeOpen(raid)) return null
      activeAt = Date.now()
      if (hpLeft(raid, damage) === 0 || now < stunnedUntil) return null
      if (gunsNow(raid, calmUntil, now) === 'firing') {
        set({ stunnedUntil: now + RAID.stunMs })
        return 'stunned'
      }
      set({ damage: damage + (weak ? weakDamage(friendsHere(raid)) : 1) })
      return 'hit'
    },

    leave: () => {
      const { fighting, won } = get()
      if (!fighting || (won && Date.now() - wonAt < CLICK_GRACE_MS)) return
      useGame.getState().setEventsPaused(false)
      set({ fighting: false, won: false, news: null })
      step()
    },

    rehearse: (number = 1) => {
      if (get().fighting || useGame.getState().eventsPaused) return
      // L'essai continue où on l'avait laissé.
      if (fake) {
        useUi.getState().closePanel()
        if (siegeOpen(get().raid)) get().enter()
        else void get().launch()
        return
      }
      const { name, skin = '', gear = '' } = toScore(useGame.getState().game)
      fake = rehearse({ name, skin, gear }, Date.now(), number)
      set({ rehearsing: true })
      step()
      // La réponse arrive au tour suivant.
      window.setTimeout(() => get().enter(), 0)
    },
    skipStage: () => {
      fake?.skip()
      nextCallAt = 0
    },
    endRehearsal: () => {
      get().leave()
      fake = null
      set({ rehearsing: false })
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
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onShow)
  }
}
