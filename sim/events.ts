/**
 * Événements, virevoltants et chefs de gang du joueur simulé (GDD §12.1).
 * Tirages à graine fixe : même profil, même partie. Effets et gains viennent du vrai code de `core/`.
 */
import { POWER } from '../src/content/mythicAllies'
import { EVENT_TIMING, EVENTS, EVENTS_BY_ID } from '../src/content/events'
import { catchEvent, resolveHeist, catchNugget, catchTumbleweed, pickEvent } from '../src/core/engine/events'
import { bossReactionMs, resolveBossDuel } from '../src/core/engine/duels'
import { pickBoss } from '../src/core/engine/wall'
import { resolveRaid } from '../src/core/engine/raids'
import { STAGES } from '../src/content/raid'
import { LAW } from '../src/content/laws'
import { hasLaw } from '../src/core/formulas/territory'
import { MYTHIC } from '../src/content/mythic'
import { eventDurationMultiplier, eventFrequencyMultiplier, hasPower, mythicValue, powerOf } from '../src/core/formulas/modifiers'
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
  private nuggetMs: number = POWER.nugget.everyMs
  private raidMs = RAID_EVERY_MS
  private raids = 0
  /** « Loi du duel » : un chef de gang à intervalle fixe, et rien d'autre. */
  private bossMs: number = LAW.duelLaw.everyMs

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
    return Math.max(1, Math.min(hasLaw(state, 'duelLaw') ? this.bossMs : this.eventMs / eventFrequencyMultiplier(state), this.tumbleweedMs))
  }

  /** Écoule `dtMs` (au plus nextMs) et joue ce qui apparaît. */
  advance(state: GameState, dtMs: number): GameState {
    let next = state
    const duels = hasLaw(state, 'duelLaw')
    if (duels) this.bossMs -= dtMs
    else this.eventMs -= dtMs * eventFrequencyMultiplier(state)
    this.tumbleweedMs -= dtMs
    this.raidMs -= dtMs
    if (this.raidMs <= 0) {
      this.raidMs += RAID_EVERY_MS
      // Trois heures de jeu par jour : au plus une malle.
      next = resolveRaid(next, [{ stage: this.raids % STAGES, damage: this.raidDamage, doneAt: ++this.raids }], Math.ceil(this.raids / 3))?.state ?? next
    }
    if (duels ? this.bossMs <= 0 : this.eventMs <= 0) {
      this.bossMs = LAW.duelLaw.everyMs
      let again = false
      const def = duels ? EVENTS_BY_ID.gangBoss : pickEvent(this.rng, EVENTS, hasPower(state, 'trains') ? powerOf(state, 'trains').weight : 1)
      const caught = this.rng() < Math.min(1, this.catchRate * eventDurationMultiplier(state))
      const reactionMs = between(this.rng, REACTION_MS)
      // Hank fait repasser la diligence ; Rosie rattrape le reste.
      if (caught && def.id === 'goldenCoach' && hasPower(state, 'encore')) next = catchEvent(next, def.id, true).state
      if (!caught && hasPower(state, 'lasso') && this.rng() < powerOf(state, 'lasso').chance && ['gain', 'buff'].includes(def.effect.type)) next = catchEvent(next, def.id).state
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
    if (hasPower(state, 'nugget')) {
      this.nuggetMs -= dtMs
      if (this.nuggetMs <= 0) {
        this.nuggetMs += POWER.nugget.everyMs
        if (this.rng() < this.catchRate) next = catchNugget(next).state
      }
    }
    if (this.tumbleweedMs <= 0) {
      if (this.rng() < this.catchRate) next = catchTumbleweed(next).state
      this.tumbleweedMs = between(this.rng, EVENT_TIMING.tumbleweedDelayMs)
    }
    return next
  }
}
