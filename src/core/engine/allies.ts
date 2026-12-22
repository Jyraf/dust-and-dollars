import { ALLIES, ALLIES_BY_ID, ALLY_MAX_LEVEL, type AllyDef } from '../../content/allies'
import { allyLevel, equipmentLevel } from '../formulas/modifiers'
import type { AllyState, GameState } from '../state/types'

/** Enlèvements des alliés (GDD §6.2 et §6.3). Les sauvetages eux-mêmes sont dans duels.ts. */

/** Compteur cumulé depuis le début de la partie, ou null si la condition se mesure sur la ville actuelle. */
function lifetimeCounter(state: GameState, def: AllyDef): number | null {
  const { stats } = state.permanent
  switch (def.condition.type) {
    case 'kills':
      return stats.kills
    case 'crits':
      return stats.crits
    case 'bossDuels':
      return stats.bossDuelsWon
    default:
      return null
  }
}

export function conditionValue(state: GameState, def: AllyDef): number {
  switch (def.condition.type) {
    case 'owned':
      return state.run.buildings[def.condition.buildingId] ?? 0
    case 'totalBuildings':
      return Object.values(state.run.buildings).reduce((a, b) => a + b, 0)
    default:
      return Math.max(0, (lifetimeCounter(state, def) ?? 0) - (state.permanent.allies[def.id]?.base ?? 0))
  }
}

/** Après un sauvetage, les compteurs cumulés repartent de zéro : l'enlèvement suivant n'est jamais immédiat. */
export function counterBase(state: GameState, allyId: string): number {
  return lifetimeCounter(state, ALLIES_BY_ID[allyId]) ?? 0
}

/** Avancement vers le prochain enlèvement, ou null si l'allié est au niveau maximum. */
export function kidnappingProgress(state: GameState, def: AllyDef): { value: number; threshold: number } | null {
  const level = allyLevel(state, def.id)
  if (level >= ALLY_MAX_LEVEL) return null
  return { value: conditionValue(state, def), threshold: def.thresholds[level] }
}

/**
 * Allié de bâtiment déjà sauvé dans cette ville : il n'y risque plus rien (un seul sauvetage par ville).
 * Les alliés globaux peuvent être enlevés plusieurs fois dans la même ville.
 */
export function safeInThisTown(state: GameState, allyId: string): boolean {
  return ALLIES_BY_ID[allyId]?.condition.type === 'owned' && (state.run.rescued[allyId] ?? 0) > 0
}

/** L'avis est affiché et le sauvetage possible (hors délai après une défaite). */
export function noticeVisible(state: GameState, allyId: string): boolean {
  return (state.permanent.allies[allyId]?.notice ?? 0) > 0 && !safeInThisTown(state, allyId)
}

/**
 * Affronter le ravisseur du niveau n demande un Revolver de niveau n. Sans lui, pas d'enlèvement ;
 * et un avis apporté d'une ville précédente attend que Billy soit réarmé.
 */
export function armedFor(state: GameState, targetLevel: number): boolean {
  return equipmentLevel(state, 'revolver') >= targetLevel
}

/** Avis dont on peut s'occuper tout de suite, hors délai après une défaite. */
export function rescueReady(state: GameState, allyId: string): boolean {
  return noticeVisible(state, allyId) && armedFor(state, state.permanent.allies[allyId].notice)
}

/** Alliés qu'on peut aller sauver maintenant. */
export const readyAllies = (state: GameState): string[] => ALLIES.filter((a) => rescueReady(state, a.id)).map((a) => a.id)

/** Avis déjà connus qui redeviennent faisables (Revolver racheté dans une nouvelle ville) ; `kidnapped` a déjà son alerte. */
export const newlyReady = (before: readonly string[], state: GameState, kidnapped: readonly string[]): string[] =>
  readyAllies(state).filter((id) => !before.includes(id) && !kidnapped.includes(id))

/** Attente avant de pouvoir retenter un sauvetage raté (ms de jeu). */
export function rescueRetryMs(state: GameState, allyId: string): number {
  return Math.max(0, (state.permanent.allies[allyId]?.retryAt ?? 0) - state.permanent.stats.playTimeMs)
}

export function withAlly(state: GameState, allyId: string, patch: Partial<AllyState>): GameState {
  const allies = { ...state.permanent.allies, [allyId]: { ...state.permanent.allies[allyId], ...patch } }
  return { ...state, permanent: { ...state.permanent, allies } }
}

/** Épingle l'avis d'enlèvement du niveau suivant, sans condition (debug, et checkKidnappings). */
export function kidnap(state: GameState, allyId: string): GameState {
  const def = ALLIES_BY_ID[allyId]
  const level = allyLevel(state, allyId)
  if (!def || level >= ALLY_MAX_LEVEL || state.permanent.allies[allyId].notice > level) return state
  return withAlly(state, allyId, { notice: level + 1, defeats: 0, retryAt: 0 })
}

/**
 * Déclenche les enlèvements dont le seuil est atteint. État inchangé (même référence) sinon.
 * Un allié de bâtiment déjà sauvé dans cette ville n'y risque plus rien : il faudra atteindre le seuil suivant dans la prochaine.
 */
export function checkKidnappings(state: GameState): { state: GameState; kidnapped: string[] } {
  let next = state
  const kidnapped: string[] = []
  for (const def of ALLIES) {
    if (safeInThisTown(next, def.id)) continue
    const progress = kidnappingProgress(next, def)
    if (!progress || progress.value < progress.threshold || !armedFor(next, allyLevel(next, def.id) + 1)) continue
    const after = kidnap(next, def.id)
    if (after !== next) kidnapped.push(def.id)
    next = after
  }
  return { state: next, kidnapped }
}
