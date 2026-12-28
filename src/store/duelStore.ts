import { create } from 'zustand'
import { kidnapperSprite } from '../content/bosses'
import { DUEL } from '../content/events'
import { LEGEND, LEGENDS, shooterOf, type Gesture } from '../content/line'
import { GRAND_DUEL } from '../content/mythicAllies'
import { bossReactionMs, canRescue, heatedReactionMs, rescueReactionMs, rescueRules, type DuelOutcome } from '../core/engine/duels'
import { canFaceLegend, legendReactionMs } from '../core/engine/line'
import { pickBoss } from '../core/engine/wall'
import { canGrandDuel, grandDuelMs, grandDuelRules } from '../core/engine/mythicAllies'
import { allyStars, equipmentLevel, hasPower, isMythicAlly } from '../core/formulas/modifiers'
import type { Decimal } from '../core/numbers/decimal'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Chronométrage des duels (GDD §9.4 et §9.5), en temps réel et hors de la sauvegarde.
 * Le résultat est appliqué par core/engine/duels.ts.
 */
export type DuelTarget = { sprite: string } & ({ kind: 'boss'; bossId: string } | { kind: 'rescue'; allyId: string; targetLevel: number } | { kind: 'legend'; stationId: string } | { kind: 'mythic'; allyId: string; /** Étoile en jeu ; 0 : il devient mythique. */ star: number })

export interface Duel {
  target: DuelTarget
  /** Temps de réaction de l'adversaire à cette manche (ms). */
  opponentMs: number
  /** `intro` : regards, ou entrée en scène d'une légende ; `round` : pause entre deux manches. */
  phase: 'intro' | 'waiting' | 'draw' | 'round' | 'over'
  /** Touches à placer, touches placées, et balles que Billy peut encore encaisser. */
  rounds: number
  hits: number
  shields: number
  /** Faux signal affiché en ce moment (rang dans `duel.feints`). */
  feint?: number
  /** Fausse piste d'une légende : le geste qu'elle fait en ce moment. */
  gesture?: Gesture
  /** Le Trappeur blanc a disparu dans la neige, le Mirage dans la brume. */
  hidden?: boolean
  /** Le Mirage : la place du vrai, et celle de l'image qui dégaine pour rien. */
  real?: number
  decoy?: number
  /** La Dynamiteuse : chemin de l'étincelle, en [ms depuis le début de l'attente, part de la mèche brûlée]. */
  fuse?: readonly (readonly [ms: number, burnt: number])[]
  /** Ce qui vient de se passer, pendant la pause. */
  round?: 'hit' | 'shot' | 'early' | 'forgiven'
  /** Gédéon, allié mythique : le premier faux départ de ce duel ne comptera pas. */
  pardon: boolean
  outcome?: DuelOutcome
  gain?: Decimal
  /** Regards seuls (duel ordinaire), grande scène d'une légende, ou son nom seul pour une revanche. */
  intro: 'looks' | 'full' | 'short'
}

interface DuelStore {
  duel: Duel | null
  /** `bossId` : le chef qui a lancé le défi ; au hasard sinon. */
  startBossDuel: (bossId?: string) => void
  startRescue: (allyId: string) => void
  startLegend: (stationId: string) => void
  /** Le premier ravisseur de l'allié suivi revient (GDD §6.8). */
  startGrandDuel: () => void
  /**
   * Clic, doigt posé ou Espace : dégaine (trop tôt = défaite). Sans effet une fois le duel fini.
   * `at` : l'instant du geste (`event.timeStamp`), que l'appareil le transmette tout de suite ou avec du retard.
   */
  draw: (at?: number) => void
  /** Passe l'entrée en scène. */
  skipIntro: () => void
  close: () => void
}

let timer: number | undefined
let feintTimer: number | undefined
/** Signal décidé, puis signal réellement affiché : la réaction se compte depuis l'affichage. */
let calledAt = 0
let signalAt = 0
let startedAt = 0
/** Meilleur temps du duel en cours, et vitesse de base de l'adversaire. */
let bestMs = Infinity
let baseMs = 0
let firstWaitMs: readonly [number, number] = DUEL.waitMs
/** Juste après le début, on ignore les clics : un double-clic sur « Accepter » ne doit pas faire perdre. */
const GRACE_MS = 500
/** Sur un appareil lent, un geste fait à temps peut arriver un peu après l'heure : on l'attend avant de conclure. */
const LATE_MS = 60
/** Une dalle tactile et son écran ont un retard qu'une souris n'a pas : l'adversaire le laisse au joueur. */
const TOUCH_MS = 60
const touchDelay = (): number => (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? TOUCH_MS : 0)
/** Appelle `done` une fois l'image suivante affichée. */
const afterPaint = (done: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(done))
}

export const useDuel = create<DuelStore>((set, get) => {
  const begin = (target: DuelTarget, opponentMs: number, rounds = 1, shields = 0, waitMs: readonly [number, number] = DUEL.waitMs, intro: Duel['intro'] = 'looks') => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    useGame.getState().setEventsPaused(true)
    useUi.getState().closePanel()
    bestMs = Infinity
    baseMs = opponentMs
    const duel: Duel = { target, opponentMs: opponentMs + touchDelay(), phase: 'waiting', rounds, hits: 0, shields, intro, pardon: hasPower(useGame.getState().game, 'forgiven') }
    startedAt = performance.now()
    set({ duel: { ...duel, phase: 'intro' } })
    firstWaitMs = waitMs
    timer = window.setTimeout(skipIntro, { looks: DUEL.intro.fullMs, full: LEGEND.intro.fullMs, short: LEGEND.intro.shortMs }[intro])
  }

  const skipIntro = () => {
    const { duel } = get()
    if (duel?.phase !== 'intro') return
    window.clearTimeout(timer)
    wait(duel, firstWaitMs)
  }

  const wait = (duel: Duel, [min, max]: readonly [number, number]) => {
    startedAt = performance.now()
    set({ duel: { ...duel, phase: 'waiting', round: undefined, feint: undefined, gesture: undefined, hidden: false, decoy: undefined, fuse: undefined } })
    window.clearTimeout(feintTimer)
    const { target } = duel
    const times = target.kind === 'legend' ? LEGENDS[target.stationId].blink?.appearances : undefined
    if (target.kind === 'legend' && times) {
      blink(target.stationId, times[0] + Math.floor(Math.random() * (times[1] - times[0] + 1)))
      return
    }
    const delay = min + Math.random() * (max - min)
    if (target.kind === 'legend') {
      const { images, fuse } = LEGENDS[target.stationId]
      if (images) set((s) => ({ duel: s.duel && { ...s.duel, real: anywhere(images.count) } }))
      if (fuse) set((s) => ({ duel: s.duel && { ...s.duel, fuse: burn(delay, duel.opponentMs) } }))
    }
    timer = window.setTimeout(signal, delay)
    // Le faux signal laisse au moins une demi-seconde avant le vrai.
    const room = delay - GRACE_MS - DUEL.feintMs - 500
    if (target.kind === 'legend') fidget(startedAt + delay, target.stationId, duel.hits)
    if ((target.kind === 'mythic' || (target.kind === 'rescue' && target.targetLevel >= DUEL.feintFromLevel)) && room > 0 && Math.random() < DUEL.feintChance) {
      feintTimer = window.setTimeout(() => {
        show({ feint: anyFeint() })
        feintTimer = window.setTimeout(() => show({ feint: undefined }), DUEL.feintMs)
      }, GRACE_MS + Math.random() * room)
    }
  }

  /** La légende bouge ou crie pour rien, une ou plusieurs fois, puis reste calme juste avant de dégainer. */
  const fidget = (signalTime: number, id: string, hits: number) => {
    const { images, signal: loud, gestures: all, fuse } = LEGENDS[id], { feints, silent } = shooterOf(id, hits)
    const gestures = fuse ? [] : silent ?? (loud ? [] : all)
    if (!gestures.length && !feints && !images) return
    const after = images ? images.hazeMs + images.settleMs : LEGEND.settleMs
    const [min, max] = LEGEND.calmMs
    const calm = min + Math.random() * (max - min)
    if (performance.now() + calm + LEGEND.gestureMs + after > signalTime) return
    feintTimer = window.setTimeout(() => {
      show(images ? { decoy: elsewhere(images.count) } : feints ? { feint: anyFeint() } : { gesture: gestures[Math.floor(Math.random() * gestures.length)] })
      feintTimer = window.setTimeout(() => {
        show({ feint: undefined, gesture: undefined, decoy: undefined, hidden: !!images })
        if (!images) return fidget(signalTime, id, hits)
        // La brume les avale tous ; quand elle se lève, le vrai a changé de place.
        feintTimer = window.setTimeout(() => {
          show({ hidden: false, real: elsewhere(images.count) })
          fidget(signalTime, id, hits)
        }, images.hazeMs)
      }, LEGEND.gestureMs)
    }, calm)
  }
  const anywhere = (count: number) => Math.floor(Math.random() * count)
  /** Une place autre que celle du vrai Mirage. */
  const elsewhere = (count: number) => ((get().duel?.real ?? 0) + 1 + anywhere(count - 1)) % count
  /** La mèche brûle par à-coups, impossible de compter dans sa tête ; elle finit à allure régulière, celle de la zone rouge. */
  const burn = (delay: number, windowMs: number): Duel['fuse'] => {
    const { zone, steadyMs } = LEGEND.fuse, steadyFrom = zone - ((1 - zone) * steadyMs) / windowMs, free = delay - steadyMs
    const stops: [number, number][] = [[0, 0]]
    for (const share of [0.33, 0.66]) stops.push([free * (share + (Math.random() - 0.5) * 0.2), Math.max(0, steadyFrom) * (share + (Math.random() - 0.5) * 0.3)])
    return [...stops, [free, Math.max(0, steadyFrom)], [delay, zone], [delay + windowMs, 1]]
  }
  const anyFeint = () => Math.floor(Math.random() * 1_000)
  /** Change ce qu'on voit pendant l'attente ; sans effet une fois la manche jouée. */
  const show = (patch: Pick<Partial<Duel>, 'feint' | 'gesture' | 'hidden' | 'real' | 'decoy'>) => {
    const { duel } = get()
    if (duel?.phase === 'waiting') set({ duel: { ...duel, ...patch } })
  }

  /** Le Trappeur blanc : vu, caché, vu… Il ne dégaine qu'en réapparaissant, et montre parfois autre chose que son fusil. */
  const blink = (id: string, left: number) => {
    const { gestures, blink: rhythm } = LEGENDS[id]
    if (!rhythm) return
    timer = window.setTimeout(() => {
      show({ gesture: undefined, hidden: true })
      const [min, max] = rhythm.hiddenMs
      timer = window.setTimeout(() => {
        if (left <= 1) return signal()
        show({ hidden: false, gesture: Math.random() < rhythm.gestureChance ? gestures[Math.floor(Math.random() * gestures.length)] : undefined })
        blink(id, left - 1)
      }, min + Math.random() * (max - min))
    }, rhythm.seenMs)
  }

  /** Manche jouée, duel pas fini : petite pause, puis on recommence. */
  const pause = (patch: Partial<Duel>) => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    const { duel } = get()
    if (!duel) return
    const next: Duel = { ...duel, ...patch, hidden: false, phase: 'round' }
    set({ duel: next })
    const { target, hits } = next
    const [opponentMs, waitMs] = target.kind === 'legend'
      ? [legendReactionMs(useGame.getState().game, target.stationId, hits), shooterOf(target.stationId, hits).waitMs]
      : [heatedReactionMs(baseMs, hits), DUEL.nextWaitMs]
    timer = window.setTimeout(() => wait({ ...next, opponentMs: opponentMs + touchDelay() }, waitMs), DUEL.roundPauseMs)
  }

  /** Billy prend une balle : la Veste l'encaisse, ou le duel est perdu. */
  const shot = (early: boolean) => {
    const { duel } = get()
    if (!duel) return
    if (early && duel.pardon) pause({ pardon: false, round: 'forgiven' })
    else if (duel.shields > 0) pause({ shields: duel.shields - 1, round: early ? 'early' : 'shot' })
    else finish({ type: early ? 'falseStart' : 'lose' })
  }

  const signal = () => {
    const { duel } = get()
    if (!duel) return
    const called = calledAt = signalAt = performance.now()
    window.clearTimeout(feintTimer)
    set({ duel: { ...duel, phase: 'draw', gesture: undefined, feint: undefined, decoy: undefined, hidden: false } })
    const answer = () => { timer = window.setTimeout(() => shot(false), duel.opponentMs + LATE_MS) }
    answer()
    afterPaint(() => {
      if (calledAt !== called || get().duel?.phase !== 'draw') return
      window.clearTimeout(timer)
      signalAt = performance.now()
      answer()
    })
  }

  const finish = (outcome: DuelOutcome) => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    const { duel } = get()
    if (!duel || duel.phase === 'over') return
    const game = useGame.getState()
    let gain: Decimal | undefined
    if (duel.target.kind === 'boss') gain = game.resolveBossDuel(outcome, duel.target.bossId)
    else if (duel.target.kind === 'legend') game.resolveLegend(duel.target.stationId, outcome)
    else if (duel.target.kind === 'mythic') game.resolveGrandDuel(outcome)
    else game.resolveRescue(duel.target.allyId, outcome)
    set({ duel: { ...duel, phase: 'over', hidden: false, outcome, gain } })
  }

  return {
    duel: null,

    startBossDuel: (bossId = pickBoss(Math.random(), useGame.getState().game.permanent.bosses).id) => {
      if (get().duel || useGame.getState().eventsPaused) return
      begin({ kind: 'boss', bossId, sprite: `boss.${bossId}` }, bossReactionMs(useGame.getState().game))
    },

    startRescue: (allyId) => {
      const { game } = useGame.getState()
      if (get().duel || useGame.getState().eventsPaused || !canRescue(game, allyId)) return
      const targetLevel = game.permanent.allies[allyId].notice
      const { rounds, shields } = rescueRules(game, allyId)
      begin({ kind: 'rescue', sprite: kidnapperSprite(allyId, targetLevel), allyId, targetLevel }, rescueReactionMs(game, allyId), rounds, shields)
    },

    startLegend: (stationId) => {
      const { game, eventsPaused } = useGame.getState()
      if (get().duel || eventsPaused || !canFaceLegend(game, stationId)) return
      // La Veste encaisse une balle, comme lors d'un sauvetage.
      const shields = equipmentLevel(game, 'vest') >= DUEL.vestShieldLevel ? 1 : 0
      begin({ kind: 'legend', sprite: `legend.${stationId}`, stationId }, legendReactionMs(game, stationId), LEGEND.rounds, shields, shooterOf(stationId, 0).waitMs, game.permanent.line[stationId].defeats > 0 ? 'short' : 'full')
    },

    startGrandDuel: () => {
      const { game, eventsPaused } = useGame.getState()
      if (get().duel || eventsPaused || !canGrandDuel(game)) return
      const allyId = game.permanent.trackedAlly, { rounds, shields } = grandDuelRules(game)
      begin({ kind: 'mythic', sprite: `boss.${allyId}.grand`, allyId, star: isMythicAlly(game, allyId) ? allyStars(game, allyId) + 1 : 0 }, grandDuelMs(game, allyId), rounds, shields, GRAND_DUEL.waitMs, game.permanent.allies[allyId].defeats > 0 ? 'short' : 'full')
    },

    draw: (at = performance.now()) => {
      const { duel } = get()
      if (!duel || duel.phase === 'over' || duel.phase === 'round') return
      if (duel.phase === 'intro') {
        if (at - startedAt >= GRACE_MS) skipIntro()
        return
      }
      if (duel.phase === 'waiting') {
        if (at - startedAt >= GRACE_MS) shot(true)
        return
      }
      // Un geste d'avant le signal, transmis en retard, reste un faux départ.
      if (at < calledAt) {
        if (at - startedAt >= GRACE_MS) shot(true)
        return
      }
      const reactionMs = Math.max(1, Math.round(at - signalAt))
      if (reactionMs >= duel.opponentMs) {
        shot(false)
        return
      }
      bestMs = Math.min(bestMs, reactionMs)
      const hits = duel.hits + 1
      if (hits < duel.rounds) {
        pause({ hits, round: 'hit' })
        return
      }
      set({ duel: { ...duel, hits } })
      // Une mèche se voit venir : ce n'est pas un temps de réaction, il ne compte pas comme record.
      finish({ type: 'win', reactionMs: duel.fuse ? 0 : bestMs })
    },

    skipIntro,

    close: () => {
      if (get().duel?.phase !== 'over') return
      useGame.getState().setEventsPaused(false)
      set({ duel: null })
    },
  }
})
