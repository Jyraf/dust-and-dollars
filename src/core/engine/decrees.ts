import { BUILDINGS, type BuildingDef } from '../../content/buildings'
import { EQUIPMENT } from '../../content/equipment'
import { DECREE } from '../../content/laws'
import { buildingLimit, buildingOutput, buildingVisibility, quotePurchase, totalProduction } from '../formulas/buildings'
import { equipmentVisibility, quoteEquipment } from '../formulas/equipment'
import { hasDecree } from '../formulas/territory'
import { Decimal } from '../numbers/decimal'
import type { GameState } from '../state/types'
import { buyBuilding, buyEquipment } from './actions'

/** Le Contremaître et le Tailleur (GDD §10.7) : ils achètent tout seuls, tant que le jeu est ouvert. */

/** Ce qu'ils laissent dans la bourse. */
const reserve = (state: GameState): Decimal => totalProduction(state).mul(state.permanent.settings.reserve * 60)

/**
 * Le bâtiment du Contremaître : celui qui se rembourse le plus vite, attente comprise. Il économise donc pour un gros achat
 * au lieu de tout dépenser en petits. Il ne regarde que les bâtiments acceptés. Null s'il faut encore attendre.
 */
export function foremanPick(state: GameState): BuildingDef | null {
  const production = totalProduction(state), purse = state.run.dollars.sub(reserve(state)), limit = buildingLimit(state)
  let best: BuildingDef | null = null, bestScore = Infinity
  BUILDINGS.forEach((def, index) => {
    const owned = state.run.buildings[def.id] ?? 0
    if (state.permanent.settings.foremanSkips.includes(def.id) || owned >= limit || buildingVisibility(state, def, index) !== 'revealed') return
    const { cost } = quotePurchase(state, def, 1)
    const wait = Decimal.max(0, cost.sub(purse))
    if (wait.gt(0) && production.lte(0)) return
    const gain = buildingOutput(state, def, owned + 1).sub(buildingOutput(state, def, owned))
    const score = (wait.gt(0) ? wait.div(production).toNumber() : 0) + cost.div(gain).toNumber()
    if (score < bestScore) [best, bestScore] = [def, score]
  })
  return best && quotePurchase(state, best, 1).cost.lte(purse) ? best : null
}

/** Le passage du Tailleur, puis du Contremaître. Même référence s'ils n'ont rien acheté. */
export function autoBuy(state: GameState): GameState {
  const { foreman, tailor } = state.permanent.settings
  let next = state
  if (tailor && hasDecree(state, 'tailor')) {
    for (const def of EQUIPMENT) {
      const { cost } = quoteEquipment(next, def)
      if (cost === null || equipmentVisibility(next, def) !== 'revealed' || cost.gt(next.run.dollars.sub(reserve(next)))) continue
      const dressed = buyEquipment(next, def.id)
      if (dressed !== next) next = { ...dressed, run: { ...dressed.run, tailored: dressed.run.tailored + 1 } }
    }
  }
  if (foreman && hasDecree(state, 'foreman')) {
    for (let i = 0; i < DECREE.perVisit; i++) {
      const pick = foremanPick(next)
      if (!pick) break
      const built = buyBuilding(next, pick.id, 1)
      if (built === next) break
      const { governor } = built.permanent
      next = { ...built, permanent: { ...built.permanent, governor: { ...governor, autoBuilt: governor.autoBuilt + 1 } } }
    }
  }
  return next
}
