import { create } from 'zustand'
import { kidnapperSprite } from '../content/bosses'
import { DUEL } from '../content/events'
import { LEGEND, LEGENDS, shooterOf, type Gesture } from '../content/line'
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
  /** Le Trappeur blanc a disparu dans la neige. */
  hidden?: boolean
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
    set({ duel: { ...duel, phase: 'waiting', round: undefined, feint: undefined, gesture: undefined, hidden: false } })
    window.clearTimeout(feintTimer)
    const { target } = duel
    const times = target.kind === 'legend' ? LEGENDS[target.stationId].blink?.appearances : undefined
    if (target.kind === 'legend' && times) {
      blink(target.stationId, times[0] + Math.floor(Math.random() * (times[1] - times[0] + 1)))
      return
    }
    const delay = min + Math.random() * (max - min)
    timer = window.setTimeout(signal, delay)
    // Le faux signal laisse au moins une demi-seconde avant le vrai.
    const room = delay - GRACE_MS - DUEL.feintMs - 500
    if (target.kind === 'legend') fidget(startedAt + delay, target.stationId, duel.hits)
    if (target.kind === 'rescue' && target.targetLevel >= DUEL.feintFromLevel && room > 0 && Math.random() < DUEL.feintChance) {
      feintTimer = window.setTimeout(() => {
        show({ feint: anyFeint() })
        feintTimer = window.setTimeout(() => show({ feint: undefined }), DUEL.feintMs)
      }, GRACE_MS + Math.random() * room)
    }
  }

  /** La légende bouge ou crie pour rien, une ou plusieurs fois, puis reste calme juste avant de dégainer. */
  const fidget = (signalTime: number, id: string, hits: number) => {
    const { gestures } = LEGENDS[id], { feints } = shooterOf(id, hits)
    if (!gestures.length && !feints) return
    const [min, max] = LEGEND.calmMs
    const calm = min + Math.random() * (max - min)
    if (performance.now() + calm + LEGEND.gestureMs + LEGEND.settleMs > signalTime) return
    feintTimer = window.setTimeout(() => {
      show(feints ? { feint: anyFeint() } : { gesture: gestures[Math.floor(Math.random() * gestures.length)] })
      feintTimer = window.setTimeout(() => {
        show({ feint: undefined, gesture: undefined })
        fidget(signalTime, id, hits)
      }, LEGEND.gestureMs)
    }, calm)
  }
  const anyFeint = () => Math.floor(Math.random() * 1_000)
  /** Change ce qu'on voit pendant l'attente ; sans effet une fois la manche jouée. */
  const show = (patch: Pick<Partial<Duel>, 'feint' | 'gesture' | 'hidden'>) => {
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
    timer = window.setTimeout(() => wait({ ...next, opponentMs }, waitMs), DUEL.roundPauseMs)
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
    set({ duel: { ...duel, phase: 'draw', gesture: undefined, feint: undefined, hidden: false } })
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
