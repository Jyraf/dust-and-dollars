import { affordableNodes } from '../../core/formulas/prestige'
import { canFaceLegend, currentStation, isLineOpen } from '../../core/engine/line'
import { governorOpen } from '../../core/engine/governor'
import { expeditionsOpen, tripsBack } from '../../core/engine/expeditions'
import type { GameState } from '../../core/state/types'
import { useGame } from '../../store/gameStore'
import type { PanelId } from '../../store/uiStore'
import { syncAvailable } from '../../sync/client'

/** Rangés dans le menu déroulant. Sans serveur, pas de classement. */
export const MORE = (['line', 'expeditions', 'governor', 'wardrobe', 'achievements', 'wall', 'league', 'stats', 'options'] as const).filter((id) => id !== 'league' || syncAvailable)

/** La Ligne appelle tant qu'on n'a rien versé, et quand la légende attend. */
function lineCalls(game: GameState): boolean {
  const id = currentStation(game)?.id
  if (!id || !isLineOpen(game)) return false
  const { dollars, ingots } = game.permanent.line[id]
  return dollars.add(ingots).lte(0) || canFaceLegend(game, id)
}

/** L'Union appelle tant qu'on n'est jamais passé la voir. */
const governorCalls = (game: GameState): boolean => governorOpen(game) && !game.permanent.governor.seen
export const useExpeditionsOpen = () => useGame((s) => expeditionsOpen(s.game))
/** Des voyageurs attendent d'être accueillis, ou personne n'est encore jamais parti. */
export const useExpeditionsCall = () => useGame((s) => expeditionsOpen(s.game) && (s.game.permanent.expeditions.left === 0 || tripsBack(s.game, Date.now()).length > 0))
export const useGovernorOpen = () => useGame((s) => governorOpen(s.game))
export const useGovernorCalls = () => useGame((s) => governorCalls(s.game))
export const useLineOpen = () => useGame((s) => isLineOpen(s.game))
export const useLineCalls = () => useGame((s) => lineCalls(s.game))
export const useCanSpend = () => useGame((s) => s.game.layer1.ingots.gte(1) && affordableNodes(s.game).length > 0)
export const useChests = () => useGame((s) => s.game.permanent.trinkets.chests)
/** Les malles sont absentes tant que le joueur n'en a jamais vu. */
export const useKnowsChests = () => useGame((s) => s.game.permanent.trinkets.chests + s.game.permanent.trinkets.opened > 0)

/** Dessin de chaque panneau, pour le menu du téléphone. */
export const PANEL_ICONS: Record<PanelId, string> = {
  prestige: 'event.giantNugget', chests: 'ui.chest', line: 'event.trainHeist', expeditions: 'ui.compass', governor: 'ui.decree', wardrobe: 'icon.hat.5', achievements: 'raid.medal', wall: 'event.wantedPoster', league: 'badge.duel', stats: 'badge.coins', options: 'fx.hammer',
}
