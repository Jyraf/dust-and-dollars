import { BUILDINGS } from '../../content/buildings'
import { BUFFS } from '../../content/events'
import { BALANCE } from '../../content/balance'
import { totalProduction } from '../formulas/buildings'
import { untilNightChange } from '../../content/daylight'
import { streakGrace, trinketValue } from '../formulas/modifiers'
import type { GameState } from '../state/types'

/**
 * Avance le jeu de `dtMs` millisecondes. Fonction pure : même état + même dt → même résultat.
 * La production est constante entre deux achats, deux fins de bonus et deux crans de série : on découpe à chacun,
 * donc un grand dt est exact (utile pour rattraper un onglet masqué).
 */
export function tick(state: GameState, dtMs: number): GameState {
  let current = state
  let left = dtMs
  while (left > 0) {
    let segment = left
    for (const buff of BUFFS) {
      const remaining = current.run.buffs[buff.id]
      if (buff.unit === 'time' && remaining > 0) segment = Math.min(segment, remaining)
    }
    if (current.run.gloryWaitMs > 0) segment = Math.min(segment, current.run.gloryWaitMs)
    if (trinketValue(current, 'nightProduction') + trinketValue(current, 'dayProduction') > 0) segment = Math.min(segment, untilNightChange(current.permanent.stats.playTimeMs))
    // La série tient un moment sans tir, puis perd ses crans un à un.
    const { streak, stats } = current.run
    const calm = streakGrace(current) - stats.msSinceLastClick
    const fading = streak > 0 && calm <= 0
    if (streak > 0) segment = Math.min(segment, fading ? BALANCE.streakDecayMs * Math.min(1, streak) : calm)
    current = advanceSegment(current, segment)
    if (fading) current = { ...current, run: { ...current.run, streak: Math.max(0, streak - segment / BALANCE.streakDecayMs) } }
    left -= segment
  }
  return current
}

function decayBuffs(buffs: GameState['run']['buffs'], dtMs: number): GameState['run']['buffs'] {
  if (!BUFFS.some((b) => b.unit === 'time' && buffs[b.id] > 0)) return buffs
  const next = { ...buffs }
  for (const b of BUFFS) if (b.unit === 'time') next[b.id] = Math.max(0, next[b.id] - dtMs)
  return next
}

/** Avance d'une durée pendant laquelle aucun bonus n'expire (sauf à la toute fin). */
function advanceSegment(state: GameState, dtMs: number): GameState {
  const gained = totalProduction(state).mul(dtMs / 1000)
  const earned = state.run.stats.earned.add(gained)

  let revealed = state.permanent.revealedBuildings
  for (const def of BUILDINGS) {
    if (!revealed.includes(def.id) && earned.gte(def.baseCost)) revealed = [...revealed, def.id]
  }

  return {
    ...state,
    run: {
      ...state.run,
      dollars: state.run.dollars.add(gained),
      buffs: decayBuffs(state.run.buffs, dtMs),
      gloryWaitMs: Math.max(0, state.run.gloryWaitMs - dtMs),
      stats: {
        ...state.run.stats,
        earned,
        earnedFromProduction: state.run.stats.earnedFromProduction.add(gained),
        playTimeMs: state.run.stats.playTimeMs + dtMs,
        msSinceLastClick: state.run.stats.msSinceLastClick + dtMs,
      },
    },
    layer1: { ...state.layer1, earned: state.layer1.earned.add(gained) },
    permanent: {
      ...state.permanent,
      revealedBuildings: revealed,
      stats: {
        ...state.permanent.stats,
        totalEarned: state.permanent.stats.totalEarned.add(gained),
        playTimeMs: state.permanent.stats.playTimeMs + dtMs,
      },
    },
  }
}
