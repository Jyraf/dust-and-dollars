import { townsEver } from '../formulas/territory'
import { BOND, COMPANION, COMPANION_MAX_LEVEL, COMPANIONS, type CompanionDef } from '../../content/companions'
import { bountyFor, critChance, shotProduction, spawnBandit, banditLevel } from '../formulas/combat'
import { companionSlots, companionSpeed, companionStage, critMultiplier, isAway, isBuilt, workingCompanions } from '../formulas/modifiers'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { CompanionState, GameState } from '../state/types'
import { MYTHICS } from '../../content/mythic'
import { totalProduction } from '../formulas/buildings'
import { mythicLevel } from '../formulas/modifiers'
import { eventGain, withoutBuffs } from './events'
import { feedForge } from './forge'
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
    towns: () => townsEver(state),
    tumbleweeds: () => stats.tumbleweedsCaught,
    duelsLost: () => stats.duelsLost,
    events: () => stats.eventsCaught,
    crits: () => stats.crits,
    kills: () => stats.kills,
    bossWins: () => stats.bossDuelsWon,
    wall: () => wallSeries(state).filter((s) => !s.extra).flatMap((s) => s.posters).filter((p) => p.beaten > 0).length,
    rescues: () => stats.rescues,
    bought: () => stats.buildingsBought,
    offlineHours: () => Math.floor(stats.offlineMs / 3_600_000),
    mythicGear: () => MYTHICS.filter((m) => mythicLevel(state, m.id) > 0).length,
    station: () => (condition.type === 'station' && isBuilt(state, condition.stationId) ? 1 : 0),
    owned: () => (condition.type === 'owned' ? (state.run.buildings[condition.buildingId] ?? 0) : 0),
  }[condition.type]()
  return { value: Math.min(value, condition.value), goal: condition.value }
}

/** Débloque les compagnons mérités ; le premier se met tout de suite au travail. État inchangé (même référence) sinon. */
export function checkCompanions(state: GameState, now: number): { state: GameState; joined: string[] } {
  if (townsEver(state) < COMPANION.fromTowns) return { state, joined: [] }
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

/**
 * Met un compagnon au travail, quand on veut ; son tir et sa trouvaille repartent de zéro.
 * À deux places : le nouveau prend la place libre, sinon celle du plus ancien ; choisir un compagnon au travail l'envoie se reposer.
 */
export function selectCompanion(state: GameState, id: string): GameState {
  if (!hasCompanion(state, id) || isAway(state, id)) return state
  const { active, second } = state.permanent.companion
  const rest = { ...second, id: '', chargeMs: 0, treasureMs: 0 }
  if (companionSlots(state) === 1 || !active) return active === id ? state : withCompanion(state, { active: id, chargeMs: 0, treasureMs: 0 })
  if (second.id === id) return withCompanion(state, { second: rest })
  if (!second.id) return active === id ? state : withCompanion(state, { second: { ...rest, id } })
  const promoted = { active: second.id, chargeMs: second.chargeMs, treasureMs: second.treasureMs }
  return withCompanion(state, { ...promoted, second: active === id ? rest : { ...rest, id } })
}

/** La deuxième place vient de s'ouvrir : le premier compagnon au repos s'y met. */
export function hireSecond(state: GameState): GameState {
  const { active, second } = state.permanent.companion
  if (companionSlots(state) === 1 || !active || second.id) return state
  const idle = COMPANIONS.find((def) => def.id !== active && hasCompanion(state, def.id) && !isAway(state, def.id))
  return idle ? selectCompanion(state, idle.id) : state
}

/** Complicité avec un animal, et ce qu'il en faut pour l'étape suivante : le rodéo, puis chaque étoile. */
export function companionBond(state: GameState, id: string): { value: number; goal: number } {
  const stage = companionStage(state, id)
  const goal = stage > 0 ? BOND.star * stage : BOND.goal
  return { value: Math.min(goal, Math.floor(state.permanent.companion.bonds[id] ?? 0)), goal }
}
export function canRide(state: GameState, id: string): boolean {
  const { value, goal } = companionBond(state, id)
  return hasCompanion(state, id) && !isAway(state, id) && companionStage(state, id) === 0 && value >= goal
}
/** Combien de compagnons attendent leur rodéo : la pastille de l'onglet. */
export const ridesReady = (state: GameState): number => COMPANIONS.filter((def) => canRide(state, def.id)).length
/** Tombé : la bête s'en amuse, et sera un peu plus douce. */
export function fallOff(state: GameState, id: string): GameState {
  const { falls } = state.permanent.companion
  return withCompanion(state, { falls: { ...falls, [id]: (falls[id] ?? 0) + 1 } })
}
/** Huit secondes en selle : le compagnon devient mythique. La complicité en trop compte déjà pour sa première étoile. */
export function tameCompanion(state: GameState, id: string): GameState {
  if (!canRide(state, id)) return state
  const { bonds, mythic } = state.permanent.companion
  return withCompanion(state, { mythic: { ...mythic, [id]: 1 }, bonds: { ...bonds, [id]: bonds[id]! - companionBond(state, id).goal } })
}
/** `kills` bandits de plus avec lui ; un mythique y gagne ses étoiles tout seul. */
export function growBond(state: GameState, id: string, kills: number): { state: GameState; star: boolean } {
  const { bonds, mythic } = state.permanent.companion, stage = companionStage(state, id), total = (bonds[id] ?? 0) + kills
  const star = stage > 0 && total >= BOND.star * stage
  return { state: withCompanion(state, { bonds: { ...bonds, [id]: star ? total - BOND.star * stage : total }, ...(star && { mythic: { ...mythic, [id]: stage + 1 } }) }), star }
}
/** Debug : complicité au maximum, tous mythiques, ou plus rien. */
export function debugBonds(state: GameState, action: 'fill' | 'all' | 'reset'): GameState {
  const { companion } = state.permanent
  if (action === 'reset') return withCompanion(state, { bonds: {}, mythic: {}, falls: {} })
  if (action === 'all') return withCompanion(state, { mythic: Object.fromEntries(COMPANIONS.map((def) => [def.id, Math.max(1, companionStage(state, def.id))])) })
  return withCompanion(state, { bonds: { ...companion.bonds, ...Object.fromEntries(workingCompanions(state).map((def) => [def.id, companionBond(state, def.id).goal])) } })
}

/** Compteurs d'une place : 0 pour le premier compagnon, 1 pour le second. */
export const companionSlot = ({ permanent: { companion } }: GameState, slot: number) => (slot ? companion.second : companion)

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
  if (def.talent.type === 'stampede' || def.talent.type === 'heavy') return base * def.talent.slow
  return def.talent.type === 'nightSpeed' && night ? base / def.talent.value : base
}

/** Temps restant avant le prochain tir du compagnon de cette place (ms) ; infini sans compagnon. */
export function companionWait(state: GameState, night: boolean, slot = 0): number {
  const def = workingCompanions(state)[slot]
  return def ? companionInterval(def, companionLevel(state), night, companionSpeed(state)) - companionSlot(state, slot).chargeMs : Infinity
}

/** Ce que l'interface montre après un pas : le dernier tir (gains cumulés), et l'objet rapporté. */
export interface CompanionReport {
  /** `crowd` : plusieurs bandits renversés d'un coup. */
  shot: { gain: Decimal; crit: boolean; crowd: boolean } | null
  treasure: Decimal | null
  /** Versé à la Forge par la mule. */
  forged: Decimal | null
  /** Niveau qu'il vient d'atteindre. */
  levelUp: number | null
  /** Compagnon mythique qui vient de gagner une étoile. */
  star: string | null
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
    layer1: { ...state.layer1, earned: state.layer1.earned.add(amount) },
    permanent: { ...state.permanent, stats: { ...perm, totalEarned: perm.totalEarned.add(amount) } },
  }
}

/**
 * Écoule `dtMs` de jeu ouvert. Chaque compagnon au travail tire avec la prime de Billy et la même part de production.
 * Ses bandits ne comptent ni pour le classement, ni pour l'Armurier, ni dans l'avis de recherche.
 */
export function advanceCompanion(state: GameState, dtMs: number, night: boolean, rng: Rng): { state: GameState; report: CompanionReport } {
  const report: CompanionReport = { shot: null, treasure: null, forged: null, levelUp: null, star: null }
  let next = state
  workingCompanions(state).forEach((def, slot) => { next = work(next, def, slot, dtMs, night, rng, report) })
  if (companionLevel(next) > companionLevel(state)) report.levelUp = companionLevel(next)
  return { state: next, report }
}

function work(state: GameState, def: CompanionDef, slot: number, dtMs: number, night: boolean, rng: Rng, report: CompanionReport): GameState {
  const { talent } = def
  /** Bandits que vaut un de ses coups. */
  const weight = talent.type === 'stampede' || talent.type === 'heavy' ? talent.value : 1
  const pay = talent.type === 'critEvery' ? (talent.pay ?? 1) : 1
  const counters = companionSlot(state, slot)
  const interval = companionInterval(def, companionLevel(state), night, companionSpeed(state))
  const charge = counters.chargeMs + dtMs
  const count = Math.floor(charge / interval)
  let next = state
  let { treasureMs } = counters

  if (count > 0) {
    const calm = { ...state, run: { ...state.run, buffs: { ...state.run.buffs, wanted: 0 } } }
    const base = bountyFor(calm).add(shotProduction(calm)).mul(weight)
    const chance = critChance(state)
    let hits = 0
    let crit = false
    for (let i = 1; i <= count; i++) {
      const nth = counters.shots + i
      crit = rng() < chance || (talent.type === 'critEvery' && Math.floor(nth / talent.value) > Math.floor((nth - 1) / talent.value))
      hits += crit ? critMultiplier(state) * pay : 1
    }
    const gain = base.mul(hits)
    next = credit(next, gain)
    // Il laisse les bandits en or à Billy.
    if (!next.run.bandit.golden) next = { ...next, run: { ...next.run, bandit: spawnBandit(banditLevel(next), rng) } }
    report.shot = { gain: gain.add(report.shot?.gain ?? 0), crit: crit || !!report.shot?.crit, crowd: talent.type === 'stampede' || !!report.shot?.crowd }
  }

  if (count > 0 && talent.type === 'paralyze' && Math.floor((counters.shots + count) / talent.every) > Math.floor(counters.shots / talent.every)) {
    next = { ...next, permanent: { ...next.permanent, powers: { ...next.permanent.powers, venom: talent.value } } }
  }

  if (talent.type === 'forge') {
    treasureMs += dtMs
    if (treasureMs >= talent.everyMs) {
      const fed = feedForge(next, totalProduction(withoutBuffs(state)).mul(talent.productionSeconds * Math.floor(treasureMs / talent.everyMs)))
      if (fed.paid.gt(0)) report.forged = fed.paid
      treasureMs %= talent.everyMs
      next = fed.state
    }
  }

  if (talent.type === 'treasure') {
    treasureMs += dtMs
    if (treasureMs >= talent.everyMs) {
      const find = eventGain(state, talent).mul(Math.floor(treasureMs / talent.everyMs))
      report.treasure = find
      treasureMs %= talent.everyMs
      next = credit(next, find)
    }
  }
  if (count > 0) {
    const grown = growBond(next, def.id, count * weight)
    if (grown.star) report.star = def.id
    next = grown.state
  }
  const { companion } = next.permanent
  const xp = companion.xp + count * weight
  const after = { chargeMs: charge - count * interval, shots: counters.shots + count, treasureMs }
  return withCompanion(next, slot ? { xp, second: { ...companion.second, ...after } } : { xp, ...after })
}
