/**
 * Événements, virevoltants et chefs de gang du joueur simulé (GDD §12.1).
 * Tirages à graine fixe : même profil, même partie. Effets et gains viennent du vrai code de `core/`.
 */
import { EVENT_TIMING, EVENTS_BY_ID } from '../src/content/events'
import { catchEvent, resolveHeist, catchTumbleweed, pickEvent } from '../src/core/engine/events'
import { bossReactionMs, resolveBossDuel } from '../src/core/engine/duels'
import { pickBoss } from '../src/core/engine/wall'
import { resolveRaid } from '../src/core/engine/raids'
import { RAID } from '../src/content/raid'
import { eventDurationMultiplier, eventFrequencyMultiplier } from '../src/core/formulas/modifiers'
import { createRng, type Rng } from '../src/core/rng'
import type { GameState } from '../src/core/state/types'

/** Temps de réaction d'un joueur ordinaire face à un chef de gang (ms). */
const REACTION_MS = [250, 400] as const
/** Sacs ramassés en 15 s dans le train : de 4,5 à 7,5 clics par seconde. */
const HEIST_BAGS = [68, 112] as const

const between = (rng: Rng, [min, max]: readonly [number, number]) => min + rng() * (max - min)

export class SimEvents {
  private rng: Rng
  /** Délais restants, en ms de jeu à fréquence ×1. */
  private eventMs: number
  private tumbleweedMs: number
  private raidMs = RAID.everyMs
  private raids = 0

  /** `catchRate` : part des événements que le joueur voit et attrape à temps. */
  constructor(
    private catchRate: number,
    seed: number,
    /** Amis présents à un combat en coop gagné chaque heure de jeu ; absent = aucun combat. */
    private raidFriends?: number,
  ) {
    this.rng = createRng(seed)
    this.eventMs = between(this.rng, EVENT_TIMING.delayMs)
    this.tumbleweedMs = between(this.rng, EVENT_TIMING.tumbleweedDelayMs)
  }

  /** Temps avant la prochaine apparition : la simulation ne doit pas sauter par-dessus. */
  nextMs(state: GameState): number {
    return Math.max(1, Math.min(this.eventMs / eventFrequencyMultiplier(state), this.tumbleweedMs))
  }

  /** Écoule `dtMs` (au plus nextMs) et joue ce qui apparaît. */
  advance(state: GameState, dtMs: number): GameState {
    let next = state
    this.eventMs -= dtMs * eventFrequencyMultiplier(state)
    this.tumbleweedMs -= dtMs
    this.raidMs -= dtMs
    if (this.raidMs <= 0) {
      this.raidMs += RAID.everyMs
      // Trois heures de jeu par jour : une malle tous les trois combats.
      if (this.raidFriends !== undefined) next = resolveRaid(next, { startedAt: ++this.raids * RAID.everyMs, won: true, damage: 1, friends: this.raidFriends }, Math.ceil(this.raids / 3))?.state ?? next
    }
    if (this.eventMs <= 0) {
      const def = pickEvent(this.rng)
      const caught = this.rng() < Math.min(1, this.catchRate * eventDurationMultiplier(state))
      const reactionMs = between(this.rng, REACTION_MS)
      if (caught) {
        next = catchEvent(next, def.id).state
        if (EVENTS_BY_ID[def.id].effect.type === 'heist') next = resolveHeist(next, Math.round(between(this.rng, HEIST_BAGS))).state
        if (EVENTS_BY_ID[def.id].effect.type === 'duel') {
          next = resolveBossDuel(next, reactionMs < bossReactionMs(next) ? { type: 'win', reactionMs } : { type: 'lose' }, pickBoss(this.rng(), next.permanent.bosses).id).state
        }
      }
      this.eventMs = between(this.rng, EVENT_TIMING.delayMs)
    }
    if (this.tumbleweedMs <= 0) {
      if (this.rng() < this.catchRate) next = catchTumbleweed(next).state
      this.tumbleweedMs = between(this.rng, EVENT_TIMING.tumbleweedDelayMs)
    }
    return next
  }
}
