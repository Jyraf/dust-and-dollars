import {
  BUFFS,
  EVENTS,
  EVENTS_BY_ID,
  EVENT_TIMING,
  HEIST,
  TUMBLEWEED_GAIN,
  type BuffId,
  type EventDef,
  type EventId,
  type GainDef,
} from '../../content/events'
import { LAW } from '../../content/laws'
import { MYTHIC } from '../../content/mythic'
import { POWER } from '../../content/mythicAllies'
import { totalProduction } from '../formulas/buildings'
import { bountyFor } from '../formulas/combat'
import { buffDurationMultiplier, heistGainMultiplier, powerOf } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { GameState } from '../state/types'

/**
 * Événements aléatoires et virevoltants (GDD §9.1 à 9.3).
 * Le planificateur est volontairement hors de la sauvegarde : au rechargement, les délais repartent.
 */
export interface ActiveEvent {
  key: number
  id: EventId
  leftMs: number
  /** Durée totale à l'écran (vitesse de la diligence). */
  totalMs: number
  /** Position dans la scène, de 0 à 1. */
  x: number
  y: number
  /** Second passage de la diligence de Hank : il n'y en aura pas de troisième. */
  encore?: boolean
}

export interface EventsState {
  nextKey: number
  nextEventMs: number
  active: ActiveEvent | null
  nextTumbleweedMs: number
  tumbleweed: { key: number; leftMs: number; y: number } | null
  /** Pépite de Papy, allié mythique : elle ne compte le temps que s'il l'est. */
  nextNuggetMs: number
  nugget: { key: number; leftMs: number; x: number } | null
  /** « Loi du duel » : prochain chef de gang. */
  nextBossMs: number
}

const between = (rng: Rng, [min, max]: readonly [number, number]) => min + rng() * (max - min)

export function createEvents(rng: Rng): EventsState {
  return {
    nextKey: 1,
    nextEventMs: between(rng, EVENT_TIMING.delayMs),
    active: null,
    nextTumbleweedMs: between(rng, EVENT_TIMING.tumbleweedDelayMs),
    tumbleweed: null,
    nextNuggetMs: POWER.nugget.everyMs,
    nugget: null,
    nextBossMs: LAW.duelLaw.everyMs,
  }
}

/** `trains` : combien de fois l'attaque du train est plus fréquente (Baron Vapeur mythique). */
export function pickEvent(rng: Rng, events: readonly EventDef[] = EVENTS, trains = 1): EventDef {
  const weight = (e: EventDef) => e.weight * (e.effect.type === 'heist' ? trains : 1)
  let roll = rng() * events.reduce((sum, e) => sum + weight(e), 0)
  for (const event of events) {
    roll -= weight(event)
    if (roll < 0) return event
  }
  return events[events.length - 1]
}

export function spawnEvent(events: EventsState, id: EventId, rng: Rng, duration = 1): EventsState {
  const totalMs = EVENT_TIMING.visibleMs * duration
  return {
    ...events,
    nextKey: events.nextKey + 1,
    active: { key: events.nextKey, id, leftMs: totalMs, totalMs, x: rng(), y: rng() },
  }
}

export function spawnTumbleweed(events: EventsState, rng: Rng): EventsState {
  return {
    ...events,
    nextKey: events.nextKey + 1,
    tumbleweed: { key: events.nextKey, leftMs: EVENT_TIMING.tumbleweedVisibleMs, y: rng() },
  }
}

/** Retire l'événement à l'écran et programme le suivant. `again` : chance qu'il arrive tout de suite (Ceinture mythique, événement attrapé). */
export function clearEvent(events: EventsState, rng: Rng, again = 0): EventsState {
  return { ...events, active: null, nextEventMs: again > 0 && rng() < again ? MYTHIC.againMs : between(rng, EVENT_TIMING.delayMs) }
}

/** La diligence attrapée fait demi-tour et repasse, une seule fois. */
export function encoreEvent(events: EventsState, rng: Rng, duration = 1): EventsState {
  const next = spawnEvent(events, 'goldenCoach', rng, duration)
  return { ...next, active: { ...next.active!, encore: true } }
}

export const clearNugget = (events: EventsState): EventsState => ({ ...events, nugget: null, nextNuggetMs: POWER.nugget.everyMs })
export const spawnNugget = (events: EventsState, rng: Rng): EventsState => ({ ...events, nextKey: events.nextKey + 1, nugget: { key: events.nextKey, leftMs: POWER.nugget.visibleMs, x: rng() } })

export function clearTumbleweed(events: EventsState, rng: Rng): EventsState {
  return { ...events, tumbleweed: null, nextTumbleweedMs: between(rng, EVENT_TIMING.tumbleweedDelayMs) }
}

export interface EventsClock {
  /** Temps de jeu écoulé (accéléré en debug) : délais avant apparition. */
  gameMs: number
  /** Temps réel écoulé : durée à l'écran. */
  realMs: number
  /** Fréquence des événements (Ceinture). N'agit pas sur les virevoltants. */
  frequency: number
  /** Multiplicateur de la durée à l'écran (nœud Q5). N'agit pas sur les virevoltants. */
  duration?: number
  /** Papy Pépite est mythique : des pépites apparaissent. */
  nuggets?: boolean
  trains?: number
  /** « Loi du duel » : que des chefs de gang, à intervalle fixe. */
  onlyBosses?: boolean
  /** Onglet affiché. Masqué : les délais courent, mais rien n'apparaît ni n'expire. */
  visible: boolean
}

export function advanceEvents(events: EventsState, clock: EventsClock, rng: Rng): EventsState {
  let next = events
  if (next.active) {
    if (clock.visible) {
      const leftMs = next.active.leftMs - clock.realMs
      next = leftMs > 0 ? { ...next, active: { ...next.active, leftMs } } : clearEvent(next, rng)
    }
  } else if (clock.onlyBosses) {
    next = { ...next, nextBossMs: Math.max(0, next.nextBossMs - clock.gameMs) }
    if (next.nextBossMs === 0 && clock.visible) next = { ...spawnEvent(next, 'gangBoss', rng, clock.duration), nextBossMs: LAW.duelLaw.everyMs }
  } else {
    next = { ...next, nextEventMs: Math.max(0, next.nextEventMs - clock.gameMs * clock.frequency) }
    if (next.nextEventMs === 0 && clock.visible) next = spawnEvent(next, pickEvent(rng, EVENTS, clock.trains).id, rng, clock.duration)
  }
  if (next.tumbleweed) {
    if (clock.visible) {
      const leftMs = next.tumbleweed.leftMs - clock.realMs
      next = leftMs > 0 ? { ...next, tumbleweed: { ...next.tumbleweed, leftMs } } : clearTumbleweed(next, rng)
    }
  } else {
    next = { ...next, nextTumbleweedMs: Math.max(0, next.nextTumbleweedMs - clock.gameMs) }
    if (next.nextTumbleweedMs === 0 && clock.visible) next = spawnTumbleweed(next, rng)
  }
  if (next.nugget) {
    if (clock.visible) {
      const leftMs = next.nugget.leftMs - clock.realMs
      next = leftMs > 0 ? { ...next, nugget: { ...next.nugget, leftMs } } : clearNugget(next)
    }
  } else if (clock.nuggets) {
    next = { ...next, nextNuggetMs: Math.max(0, next.nextNuggetMs - clock.gameMs) }
    if (next.nextNuggetMs === 0 && clock.visible) next = spawnNugget(next, rng)
  }
  return next
}

/** Le même état, sans aucun bonus temporaire ni série. */
export function withoutBuffs(state: GameState): GameState {
  const buffs = Object.fromEntries(BUFFS.map((b) => [b.id, 0])) as Record<BuffId, number>
  return { ...state, run: { ...state.run, buffs, streak: 0 } }
}

/** Gain d'un événement, calculé sans les bonus temporaires (sinon une Ruée vers l'or multiplierait tout par 7). */
export function eventGain(state: GameState, gain: GainDef): Decimal {
  const base = withoutBuffs(state)
  return Decimal.max(
    totalProduction(base).mul(gain.productionSeconds),
    bountyFor(base).mul(gain.bounties),
  )
}

export function creditEventGain(state: GameState, amount: Decimal): GameState {
  const { stats } = state.run
  return {
    ...state,
    run: {
      ...state.run,
      dollars: state.run.dollars.add(amount),
      stats: { ...stats, earned: stats.earned.add(amount), earnedFromEvents: stats.earnedFromEvents.add(amount) },
    },
    layer1: { ...state.layer1, earned: state.layer1.earned.add(amount) },
    permanent: {
      ...state.permanent,
      stats: { ...state.permanent.stats, totalEarned: state.permanent.stats.totalEarned.add(amount) },
    },
  }
}

export interface CatchResult {
  state: GameState
  /** Dollars gagnés, ou null si l'événement donne un bonus, un duel ou un train. */
  gain: Decimal | null
}

/** Le joueur attrape un événement (pour le chef de gang : il accepte le duel). `encore` : second passage de la diligence. */
export function catchEvent(state: GameState, id: EventId, encore = false): CatchResult {
  const { effect } = EVENTS_BY_ID[id]
  const { stats } = state.permanent
  const counted: GameState = {
    ...state,
    permanent: { ...state.permanent, stats: { ...stats, eventsCaught: stats.eventsCaught + 1 } },
  }
  if (effect.type === 'gain') {
    const gain = eventGain(state, effect).mul(encore ? powerOf(state, 'encore').mult : 1)
    return { state: creditEventGain(counted, gain), gain }
  }
  if (effect.type === 'buff') {
    // Deux bonus identiques ne se cumulent pas : le second rallonge le premier.
    const amount = effect.amount * buffDurationMultiplier(state)
    const buffs = { ...counted.run.buffs, [effect.buff]: counted.run.buffs[effect.buff] + amount }
    return { state: { ...counted, run: { ...counted.run, buffs } }, gain: null }
  }
  return { state: counted, gain: null }
}

/** Butin de l'attaque du train pour ce nombre de sacs. */
export function heistGain(state: GameState, bags: number): Decimal {
  return eventGain(state, HEIST.bag).mul(bags * heistGainMultiplier(state))
}

/** Fin de l'attaque du train (GDD §9.10) : le butin est encaissé, et le record mis à jour. */
export function resolveHeist(state: GameState, bags: number): { state: GameState; gain: Decimal; record: boolean } {
  const gain = heistGain(state, bags)
  const { stats } = state.permanent
  const counted: GameState = {
    ...state,
    permanent: { ...state.permanent, stats: { ...stats, trainsRobbed: stats.trainsRobbed + 1, bestHeist: Math.max(stats.bestHeist, bags) } },
  }
  return { state: creditEventGain(counted, gain), gain, record: bags > stats.bestHeist }
}

/** Pépite de Papy ramassée dans la rue. */
export function catchNugget(state: GameState): { state: GameState; gain: Decimal } {
  const gain = eventGain(state, powerOf(state, 'nugget').gain)
  return { state: creditEventGain(state, gain), gain }
}

/** `mult` : le raton laveur mythique en tire davantage. */
export function catchTumbleweed(state: GameState, mult = 1): { state: GameState; gain: Decimal } {
  const gain = eventGain(state, TUMBLEWEED_GAIN).mul(mult)
  const { stats } = state.permanent
  const counted: GameState = {
    ...state,
    permanent: { ...state.permanent, stats: { ...stats, tumbleweedsCaught: stats.tumbleweedsCaught + 1 } },
  }
  return { state: creditEventGain(counted, gain), gain }
}
