/**
 * Événements, virevoltants et chefs de gang du joueur simulé (GDD §12.1).
 * Tirages à graine fixe : même profil, même partie. Effets et gains viennent du vrai code de `core/`.
 */
import { EVENT_TIMING, EVENTS_BY_ID } from '../src/content/events'
import { catchEvent, resolveHeist, catchTumbleweed, pickEvent } from '../src/core/engine/events'
import { bossReactionMs, resolveBossDuel } from '../src/core/engine/duels'
import { pickBoss } from '../src/core/engine/wall'
import { resolveRaid } from '../src/core/engine/raids'
import { STAGES } from '../src/content/raid'
import { MYTHIC } from '../src/content/mythic'
import { eventDurationMultiplier, eventFrequencyMultiplier, mythicValue } from '../src/core/formulas/modifiers'
import { createRng, type Rng } from '../src/core/rng'
import type { GameState } from '../src/core/state/types'

/** Temps de réaction d'un joueur ordinaire face à un chef de gang (ms). */
const REACTION_MS = [250, 400] as const
/** Le siège est payé une fois par heure de jeu, une étape à la fois. */
const RAID_EVERY_MS = 3_600_000
/** Sacs ramassés en 15 s dans le train : de 4,5 à 7,5 clics par seconde. */
const HEIST_BAGS = [68, 112] as const

const between = (rng: Rng, [min, max]: readonly [number, number]) => min + rng() * (max - min)

export class SimEvents {
  private rng: Rng
  /** Délais restants, en ms de jeu à fréquence ×1. */
  private eventMs: number
  private tumbleweedMs: number
  private raidMs = RAID_EVERY_MS
  private raids = 0

  /** `catchRate` : part des événements que le joueur voit et attrape à temps. */
  constructor(
    private catchRate: number,
    seed: number,
    /** Dégâts infligés au siège en coop par heure de jeu ; un quart d'heure de tir en fait environ 22 500. */
    private raidDamage = 0,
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
      this.raidMs += RAID_EVERY_MS
      // Trois heures de jeu par jour : au plus une malle.
      next = resolveRaid(next, [{ stage: this.raids % STAGES, damage: this.raidDamage, doneAt: ++this.raids }], Math.ceil(this.raids / 3))?.state ?? next
    }
    if (this.eventMs <= 0) {
      let again = false
      const def = pickEvent(this.rng)
      const caught = this.rng() < Math.min(1, this.catchRate * eventDurationMultiplier(state))
      const reactionMs = between(this.rng, REACTION_MS)
      if (caught) {
        again = mythicValue(state, 'eventAgain') > 0 && this.rng() < mythicValue(state, 'eventAgain')
        next = catchEvent(next, def.id).state
        if (EVENTS_BY_ID[def.id].effect.type === 'heist') next = resolveHeist(next, Math.round(between(this.rng, HEIST_BAGS))).state
        if (EVENTS_BY_ID[def.id].effect.type === 'duel') {
          next = resolveBossDuel(next, reactionMs < bossReactionMs(next) ? { type: 'win', reactionMs } : { type: 'lose' }, pickBoss(this.rng(), next.permanent.bosses).id).state
        }
      }
      this.eventMs = again ? MYTHIC.againMs : between(this.rng, EVENT_TIMING.delayMs)
    }
    if (this.tumbleweedMs <= 0) {
      if (this.rng() < this.catchRate) next = catchTumbleweed(next).state
      this.tumbleweedMs = between(this.rng, EVENT_TIMING.tumbleweedDelayMs)
    }
    return next
  }
}
