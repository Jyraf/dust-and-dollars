import { create } from 'zustand'
import { kidnapperSprite } from '../content/bosses'
import { DUEL } from '../content/events'
import { bossReactionMs, canRescue, heatedReactionMs, rescueReactionMs, rescueRules, type DuelOutcome } from '../core/engine/duels'
import { pickBoss } from '../core/engine/wall'
import type { Decimal } from '../core/numbers/decimal'
import { useGame } from './gameStore'
import { useUi } from './uiStore'

/**
 * Chronométrage des duels (GDD §9.4 et §9.5), en temps réel et hors de la sauvegarde.
 * Le résultat est appliqué par core/engine/duels.ts.
 */
export type DuelTarget = { sprite: string } & ({ kind: 'boss'; bossId: string } | { kind: 'rescue'; allyId: string; targetLevel: number })

export interface Duel {
  target: DuelTarget
  /** Temps de réaction de l'adversaire à cette manche (ms). */
  opponentMs: number
  /** `round` : pause entre deux manches. */
  phase: 'waiting' | 'draw' | 'round' | 'over'
  /** Touches à placer, touches placées, et balles que Billy peut encore encaisser. */
  rounds: number
  hits: number
  shields: number
  /** Faux signal affiché en ce moment (rang dans `duel.feints`). */
  feint?: number
  /** Ce qui vient de se passer, pendant la pause. */
  round?: 'hit' | 'shot' | 'early'
  outcome?: DuelOutcome
  gain?: Decimal
}

interface DuelStore {
  duel: Duel | null
  /** `bossId` : le chef qui a lancé le défi ; au hasard sinon. */
  startBossDuel: (bossId?: string) => void
  startRescue: (allyId: string) => void
  /** Clic ou Espace : dégaine (trop tôt = défaite). Sans effet une fois le duel fini. */
  draw: () => void
  close: () => void
}

let timer: number | undefined
let feintTimer: number | undefined
let signalAt = 0
let startedAt = 0
/** Meilleur temps du duel en cours, et vitesse de base de l'adversaire. */
let bestMs = Infinity
let baseMs = 0
/** Juste après le début, on ignore les clics : un double-clic sur « Accepter » ne doit pas faire perdre. */
const GRACE_MS = 500

export const useDuel = create<DuelStore>((set, get) => {
  const begin = (target: DuelTarget, opponentMs: number, rounds = 1, shields = 0) => {
    window.clearTimeout(timer)
    window.clearTimeout(feintTimer)
    useGame.getState().setEventsPaused(true)
    useUi.getState().closePanel()
    bestMs = Infinity
    baseMs = opponentMs
    wait({ target, opponentMs, phase: 'waiting', rounds, hits: 0, shields }, DUEL.waitMs)
  }

  const wait = (duel: Duel, [min, max]: readonly [number, number]) => {
    startedAt = performance.now()
    set({ duel: { ...duel, phase: 'waiting', round: undefined, feint: undefined } })
    const delay = min + Math.random() * (max - min)
    timer = window.setTimeout(signal, delay)
    window.clearTimeout(feintTimer)
    // Le faux signal laisse au moins une demi-seconde avant le vrai.
    const room = delay - GRACE_MS - DUEL.feintMs - 500
    const { target } = duel
    if (target.kind === 'rescue' && target.targetLevel >= DUEL.feintFromLevel && room > 0 && Math.random() < DUEL.feintChance) {
      feintTimer = window.setTimeout(() => {
        showFeint(Math.floor(Math.random() * 1_000))
        feintTimer = window.setTimeout(() => showFeint(undefined), DUEL.feintMs)
      }, GRACE_MS + Math.random() * room)
    }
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
    timer = window.setTimeout(() => wait({ ...next, opponentMs: heatedReactionMs(baseMs, next.hits) }, DUEL.nextWaitMs), DUEL.roundPauseMs)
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
    set({ duel: { ...duel, phase: 'draw' } })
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

    draw: () => {
      const { duel } = get()
      if (!duel || duel.phase === 'over' || duel.phase === 'round') return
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

    close: () => {
      if (get().duel?.phase !== 'over') return
      useGame.getState().setEventsPaused(false)
      set({ duel: null })
    },
  }
})
