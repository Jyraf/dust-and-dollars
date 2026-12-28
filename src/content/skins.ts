import { BOSSES } from './bosses'
import { COMPANIONS } from './companions'

/**
 * Skins de Billy (GDD §9.9), purement cosmétiques. Débloqués par un exploit, calculé sur la partie : rien à sauvegarder.
 * Ajouter un skin = une ligne ici, son dessin (`COSTUMES` dans sprites/costumes.ts), son regard (`LOOKS` dans sprites/gazes.ts) et ses textes (`skins.<id>`).
 */
export type SkinId = 'redhead' | 'potato' | 'ronin' | 'undertaker' | 'cactus' | 'masked' | 'chicken' | 'banker' | 'ghost' | 'gold' | 'marshal' | 'steam' | 'giraffe' | 'drifter' | 'ember'
export type SkinCondition = 'bossWins' | 'duelsLost' | 'quickDraw' | 'kills' | 'nights' | 'posters' | 'events' | 'duelsWon' | 'companions' | 'ingots' | 'towns' | 'trinketsMaxed' | 'medals' | 'pacific'

export interface SkinDef {
  id: SkinId
  condition: SkinCondition
  value: number
}

/** Réaction à battre pour le ronin (ms). */
export const QUICK_DRAW_MS = 300

/** Accessoires à monter au maximum pour Billy en or : le compte de la première collection, pour que personne ne le reperde. */
const GOLD_TRINKETS = 12

/** Du plus facile au plus long. */
export const SKINS: readonly SkinDef[] = [
  { id: 'redhead', condition: 'bossWins', value: 1 },
  { id: 'potato', condition: 'duelsLost', value: 10 },
  { id: 'ronin', condition: 'quickDraw', value: 1 },
  { id: 'giraffe', condition: 'events', value: 100 },
  { id: 'drifter', condition: 'duelsWon', value: 50 },
  { id: 'undertaker', condition: 'kills', value: 10_000 },
  { id: 'cactus', condition: 'nights', value: 30 },
  { id: 'masked', condition: 'posters', value: BOSSES.length },
  { id: 'chicken', condition: 'companions', value: COMPANIONS.length },
  { id: 'banker', condition: 'ingots', value: 1_000 },
  { id: 'ghost', condition: 'towns', value: 10 },
  { id: 'gold', condition: 'trinketsMaxed', value: GOLD_TRINKETS },
  { id: 'ember', condition: 'pacific', value: 1 },
  // Échangés contre des médailles du siège en coop (GDD §9.12) : `value` est le prix.
  { id: 'marshal', condition: 'medals', value: 15 },
  { id: 'steam', condition: 'medals', value: 45 },
]
export const SKINS_BY_ID: Record<string, SkinDef | undefined> = Object.fromEntries(SKINS.map((d) => [d.id, d]))
