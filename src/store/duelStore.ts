import { create } from 'zustand'
import { kidnapperSprite } from '../content/bosses'
import { DUEL } from '../content/events'
import { LEGEND, type Gesture } from '../content/line'
import { bossReactionMs, canRescue, heatedReactionMs, rescueReactionMs, rescueRules, type DuelOutcome } from '../core/engine/duels'
import { canFaceLegend, legendReactionMs } from '../core/engine/line'
import { pickBoss } from '../core/engine/wall'
import { equipmentLevel } from '../core/formulas/modifiers'
import type { Decimal } from '../core/numbers/decimal'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Chronométrage des duels (GDD §9.4 et §9.5), en temps réel et hors de la sauvegarde.
 * Le résultat est appliqué par core/engine/duels.ts.
 */
export type DuelTarget = { sprite: string } & ({ kind: 'boss'; bossId: string } | { kind: 'rescue'; allyId: string; targetLevel: number } | { kind: 'legend'; stationId: string })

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
  /** Ce qui vient de se passer, pendant la pause. */
  round?: 'hit' | 'shot' | 'early'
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
  /** Clic ou Espace : dégaine (trop tôt = défaite). Sans effet une fois le duel fini. */
  draw: () => void
  /** Passe l'entrée en scène. */
  skipIntro: () => void
  close: () => void
}

let timer: number | undefined
let feintTimer: number | undefined
let signalAt = 0
let startedAt = 0
/** Meilleur temps du duel en cours, et vitesse de base de l'adversaire. */
let bestMs = Infinity
let baseMs = 0
let firstWaitMs: readonly [number, number] = DUEL.waitMs
/** Juste après le début, on ignore les clics : un double-clic sur « Accepter » ne doit pas faire perdre. */
const GRACE_MS = 500

export const useDuel = create<DuelStore>((set, get) => {
  const begin = (target: DuelTarget, opponentMs: number, rounds = 1, shields = 0, waitMs: readonly [number, number] = DUEL.waitMs, intro: Duel['intro'] = 'looks') => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    useGame.getState().setEventsPaused(true)
    useUi.getState().closePanel()
    bestMs = Infinity
    baseMs = opponentMs
    const duel: Duel = { target, opponentMs, phase: 'waiting', rounds, hits: 0, shields, intro }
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
    set({ duel: { ...duel, phase: 'waiting', round: undefined, feint: undefined, gesture: undefined } })
    const delay = min + Math.random() * (max - min)
    timer = window.setTimeout(signal, delay)
    window.clearTimeout(feintTimer)
    // Le faux signal laisse au moins une demi-seconde avant le vrai.
    const room = delay - GRACE_MS - DUEL.feintMs - 500
    const { target } = duel
    if (target.kind === 'legend') fidget(startedAt + delay)
    if (target.kind === 'rescue' && target.targetLevel >= DUEL.feintFromLevel && room > 0 && Math.random() < DUEL.feintChance) {
      feintTimer = window.setTimeout(() => {
        showFeint(Math.floor(Math.random() * 1_000))
        feintTimer = window.setTimeout(() => showFeint(undefined), DUEL.feintMs)
      }, GRACE_MS + Math.random() * room)
    }
  }

  /** La légende bouge pour rien, une ou plusieurs fois, puis reste calme juste avant de dégainer. */
  const fidget = (signalTime: number) => {
    const [min, max] = LEGEND.calmMs
    const calm = min + Math.random() * (max - min)
    if (performance.now() + calm + LEGEND.gestureMs + LEGEND.settleMs > signalTime) return
    feintTimer = window.setTimeout(() => {
      showGesture(LEGEND.gestures[Math.floor(Math.random() * LEGEND.gestures.length)])
      feintTimer = window.setTimeout(() => {
        showGesture(undefined)
        fidget(signalTime)
      }, LEGEND.gestureMs)
    }, calm)
  }
  const showGesture = (gesture: Gesture | undefined) => {
    const { duel } = get()
    if (duel?.phase === 'waiting') set({ duel: { ...duel, gesture } })
  }

  const showFeint = (feint: number | undefined) => {
    const { duel } = get()
    if (duel?.phase === 'waiting') set({ duel: { ...duel, feint } })
  }

  /** Manche jouée, duel pas fini : petite pause, puis on recommence. */
  const pause = (patch: Partial<Duel>) => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    const { duel } = get()
    if (!duel) return
    const next: Duel = { ...duel, ...patch, phase: 'round' }
    set({ duel: next })
    const legend = next.target.kind === 'legend'
    const opponentMs = legend ? baseMs - LEGEND.reactionPerHit * next.hits : heatedReactionMs(baseMs, next.hits)
    timer = window.setTimeout(() => wait({ ...next, opponentMs }, legend ? LEGEND.waitMs : DUEL.nextWaitMs), DUEL.roundPauseMs)
  }

  /** Billy prend une balle : la Veste l'encaisse, ou le duel est perdu. */
  const shot = (early: boolean) => {
    const { duel } = get()
    if (!duel) return
    if (duel.shields > 0) pause({ shields: duel.shields - 1, round: early ? 'early' : 'shot' })
    else finish({ type: early ? 'falseStart' : 'lose' })
  }

  const signal = () => {
    const { duel } = get()
    if (!duel) return
    signalAt = performance.now()
    window.clearTimeout(feintTimer)
    set({ duel: { ...duel, phase: 'draw', gesture: undefined } })
    timer = window.setTimeout(() => shot(false), duel.opponentMs)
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
    else game.resolveRescue(duel.target.allyId, outcome)
    set({ duel: { ...duel, phase: 'over', outcome, gain } })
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
      begin({ kind: 'legend', sprite: `legend.${stationId}`, stationId }, legendReactionMs(game, stationId), LEGEND.rounds, shields, LEGEND.waitMs, game.permanent.line[stationId].defeats > 0 ? 'short' : 'full')
    },

    draw: () => {
      const { duel } = get()
      if (!duel || duel.phase === 'over' || duel.phase === 'round') return
      if (duel.phase === 'intro') {
        if (performance.now() - startedAt >= GRACE_MS) skipIntro()
        return
      }
      if (duel.phase === 'waiting') {
        if (performance.now() - startedAt >= GRACE_MS) shot(true)
        return
      }
      const reactionMs = Math.max(1, Math.round(performance.now() - signalAt))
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
      finish({ type: 'win', reactionMs: bestMs })
    },

    skipIntro,

    close: () => {
      if (get().duel?.phase !== 'over') return
      useGame.getState().setEventsPaused(false)
      set({ duel: null })
    },
  }
})
