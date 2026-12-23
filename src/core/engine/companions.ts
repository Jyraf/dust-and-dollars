import { COMPANION, COMPANION_MAX_LEVEL, COMPANIONS, type CompanionDef } from '../../content/companions'
import { BALANCE } from '../../content/balance'
import { bountyFor, critChance, shotProduction, spawnBandit, banditLevel } from '../formulas/combat'
import { activeCompanion, companionSpeed } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { CompanionState, GameState } from '../state/types'
import { eventGain } from './events'
import { wallSeries } from './wall'

/** Compagnons (GDD §6.7) : déblocage, choix, expérience commune et tirs automatiques. */

const withCompanion = (state: GameState, patch: Partial<CompanionState>): GameState => ({
  ...state,
  permanent: { ...state.permanent, companion: { ...state.permanent.companion, ...patch } },
})

export const hasCompanion = (state: GameState, id: string): boolean => (state.permanent.companion.unlocked[id] ?? 0) > 0

/** Avancement vers le déblocage. */
export function companionProgress(state: GameState, { condition }: CompanionDef): { value: number; goal: number } {
  const { stats } = state.permanent
  const value = {
    towns: () => state.layer1.townsFounded,
    tumbleweeds: () => stats.tumbleweedsCaught,
    duelsLost: () => stats.duelsLost,
    events: () => stats.eventsCaught,
    crits: () => stats.crits,
    kills: () => stats.kills,
    bossWins: () => stats.bossDuelsWon,
    wall: () => wallSeries(state).flatMap((s) => s.posters).filter((p) => p.beaten > 0).length,
    owned: () => (condition.type === 'owned' ? (state.run.buildings[condition.buildingId] ?? 0) : 0),
  }[condition.type]()
  return { value: Math.min(value, condition.value), goal: condition.value }
}

/** Débloque les compagnons mérités ; le premier se met tout de suite au travail. État inchangé (même référence) sinon. */
export function checkCompanions(state: GameState, now: number): { state: GameState; joined: string[] } {
  if (state.layer1.townsFounded < COMPANION.fromTowns) return { state, joined: [] }
  const joined = COMPANIONS.filter((def) => {
    if (hasCompanion(state, def.id)) return false
    const { value, goal } = companionProgress(state, def)
    return value >= goal
  }).map((def) => def.id)
  if (joined.length === 0) return { state, joined }
  const { companion } = state.permanent
  const unlocked = { ...companion.unlocked }
  for (const id of joined) unlocked[id] = Math.max(1, now)
  return { state: withCompanion(state, { unlocked, active: companion.active || joined[0] }), joined }
}

/** Met un autre compagnon au travail, quand on veut. Son tir et sa trouvaille repartent de zéro. */
export function selectCompanion(state: GameState, id: string): GameState {
  if (!hasCompanion(state, id) || state.permanent.companion.active === id) return state
  return withCompanion(state, { active: id, chargeMs: 0, treasureMs: 0 })
}

/** Niveau tiré de l'expérience ; il ne redescend jamais. */
export const companionLevel = (state: GameState): number => 1 + COMPANION.xp.filter((need) => state.permanent.companion.xp >= need).length

/** Expérience gagnée depuis le dernier niveau, et à gagner jusqu'au suivant ; null au maximum. */
export function companionXp(state: GameState): { value: number; goal: number } | null {
  const level = companionLevel(state)
  if (level >= COMPANION_MAX_LEVEL) return null
  const from = COMPANION.xp[level - 2] ?? 0
  return { value: state.permanent.companion.xp - from, goal: COMPANION.xp[level - 1] - from }
}

/** Temps entre deux tirs du compagnon `def` (ms). `speed` : le Ranch (companionSpeed). */
export function companionInterval(def: CompanionDef, level: number, night: boolean, speed = 1): number {
  const base = COMPANION.intervalMs[level - 1] / speed
  if (def.talent.type === 'stampede') return base * def.talent.slow
  return def.talent.type === 'nightSpeed' && night ? base / def.talent.value : base
}

/** Temps restant avant le prochain tir (ms) ; infini sans compagnon. */
export function companionWait(state: GameState, night: boolean): number {
  const def = activeCompanion(state)
  return def ? companionInterval(def, companionLevel(state), night, companionSpeed(state)) - state.permanent.companion.chargeMs : Infinity
}

/** Ce que l'interface montre après un pas : le dernier tir (gains cumulés), et l'objet rapporté. */
export interface CompanionReport {
  shot: { gain: Decimal; crit: boolean } | null
  treasure: Decimal | null
  /** Niveau qu'il vient d'atteindre. */
  levelUp: number | null
}

function credit(state: GameState, amount: Decimal): GameState {
  const { stats } = state.run
  const perm = state.permanent.stats
  return {
    ...state,
    run: {
      ...state.run,
      dollars: state.run.dollars.add(amount),
      stats: { ...stats, earned: stats.earned.add(amount), earnedFromCompanion: stats.earnedFromCompanion.add(amount) },
    },
    permanent: { ...state.permanent, stats: { ...perm, totalEarned: perm.totalEarned.add(amount) } },
  }
}

/**
 * Écoule `dtMs` de jeu ouvert. Le compagnon tire avec la prime de Billy et la même part de production.
 * Ses bandits ne comptent ni pour le classement, ni pour l'Armurier, ni dans l'avis de recherche.
 */
export function advanceCompanion(state: GameState, dtMs: number, night: boolean, rng: Rng): { state: GameState; report: CompanionReport } {
  const report: CompanionReport = { shot: null, treasure: null, levelUp: null }
  const def = activeCompanion(state)
  if (!def) return { state, report }
  const { talent } = def
  const { companion } = state.permanent
  const interval = companionInterval(def, companionLevel(state), night, companionSpeed(state))
  const charge = companion.chargeMs + dtMs
  const count = Math.floor(charge / interval)
  let next = state
  let { treasureMs } = companion

  if (count > 0) {
    const calm = { ...state, run: { ...state.run, buffs: { ...state.run.buffs, wanted: 0 } } }
    const base = bountyFor(calm).add(shotProduction(calm)).mul(talent.type === 'stampede' ? talent.value : 1)
    const chance = critChance(state)
    let hits = 0
    let crit = false
    for (let i = 1; i <= count; i++) {
      crit = rng() < chance || (talent.type === 'critEvery' && (companion.shots + i) % talent.value === 0)
      hits += crit ? BALANCE.critMultiplier : 1
    }
    const gain = base.mul(hits)
    next = credit(next, gain)
    // Il laisse les bandits en or à Billy.
    if (!next.run.bandit.golden) next = { ...next, run: { ...next.run, bandit: spawnBandit(banditLevel(next), rng) } }
    report.shot = { gain, crit }
  }

  if (talent.type === 'treasure') {
    treasureMs += dtMs
    if (treasureMs >= talent.everyMs) {
      report.treasure = eventGain(state, talent).mul(Math.floor(treasureMs / talent.everyMs))
      treasureMs %= talent.everyMs
      next = credit(next, report.treasure)
    }
  }
  const xp = companion.xp + count * (talent.type === 'stampede' ? talent.value : 1)
  next = withCompanion(next, { chargeMs: charge - count * interval, shots: companion.shots + count, treasureMs, xp })
  if (companionLevel(next) > companionLevel(state)) report.levelUp = companionLevel(next)
  return { state: next, report }
}
