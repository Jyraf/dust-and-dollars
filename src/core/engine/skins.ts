import { ingotsEver, townsEver } from '../formulas/territory'
import { DAY_MS } from '../../content/daylight'
import { QUICK_DRAW_MS, SKINS, SKINS_BY_ID, type SkinCondition, type SkinDef, type SkinId } from '../../content/skins'
import { TRINKET_MAX_LEVEL } from '../../content/trinkets'
import { isBuilt } from '../formulas/modifiers'
import type { GameState } from '../state/types'

/** Compteurs qui ne redescendent jamais : un skin débloqué le reste. */
const COUNTERS: Record<SkinCondition, (state: GameState) => number> = {
  bossWins: (s) => s.permanent.stats.bossDuelsWon,
  duelsWon: (s) => s.permanent.stats.duelsWon,
  events: (s) => s.permanent.stats.eventsCaught,
  duelsLost: (s) => s.permanent.stats.duelsLost,
  quickDraw: ({ permanent: { stats } }) => (stats.bestReactionMs > 0 && stats.bestReactionMs <= QUICK_DRAW_MS ? 1 : 0),
  nights: (s) => Math.floor(s.permanent.stats.playTimeMs / DAY_MS),
  posters: (s) => Object.values(s.permanent.bosses).filter((wins) => wins > 0).length,
  ingots: (s) => Math.floor(ingotsEver(s).toNumber()),
  towns: (s) => townsEver(s),
  kills: (s) => s.permanent.stats.kills,
  companions: (s) => Object.keys(s.permanent.companion.unlocked).length,
  pacific: (s) => (isBuilt(s, 'pacific') ? 1 : 0),
  medals: (s) => s.permanent.raids.medals,
  trinketsMaxed: (s) => Object.values(s.permanent.trinkets.levels).filter((level) => level >= TRINKET_MAX_LEVEL).length,
}

/** Avancée vers un skin, bornée à son objectif. */
export const skinProgress = (state: GameState, def: SkinDef): number => Math.min(def.value, COUNTERS[def.condition](state))
/** Un skin à médailles s'achète ; les autres se débloquent tout seuls. */
export const skinUnlocked = (state: GameState, def: SkinDef): boolean => (def.condition === 'medals' ? !!state.permanent.raids.skins[def.id] : skinProgress(state, def) >= def.value)
export const unlockedSkins = (state: GameState): SkinId[] => SKINS.filter((def) => skinUnlocked(state, def)).map((def) => def.id)

/** Skin porté ; vide = la tenue normale. `all` : tout est essayable (debug). */
export function wornSkin(state: GameState, all = false): SkinId | '' {
  const def = SKINS_BY_ID[state.permanent.settings.skin]
  return def && (all || skinUnlocked(state, def)) ? def.id : ''
}
