/** Spécialités (GDD §4.6). Remises : (1 − valeur)^niveau ; le reste s'ajoute : valeur × niveau. */
export type SpecialtyType =
  | 'goldenChance'
  | 'companionSpeed'
  | 'buffDuration'
  | 'shotShare'
  | 'streak'
  | 'equipmentCost'
  | 'eventFreq'
  | 'offlineCap'
  | 'heistGain'
  | 'duelGain'
  | 'buildingCost'
  | 'production'
  | 'ingotGain'

export interface Specialty {
  type: SpecialtyType
  /** Effet d'un niveau (part, ou heures pour `offlineCap`). */
  value: number
  /** Un niveau tous les `every` exemplaires. */
  every: number
}

/** Bâtiments (GDD §4.1), dans l'ordre de déblocage. Ajouter un bâtiment = ajouter une ligne ici, ses textes et son sprite. */
export interface BuildingDef {
  id: string
  /** Coût de base en dollars. */
  baseCost: number
  /** Production de base d'une unité, en $/s. */
  baseProduction: number
  /** Préfixe des clés de traduction (`${i18nKey}.name`, `.description`). */
  i18nKey: string
  /** Identifiant du sprite dans le registre (suffixé par le palier visuel). */
  sprite: string
  /** Ce qu'il apporte à toute la ville, en plus de sa production. */
  specialty: Specialty
  /** Gare de la Ligne du Pacifique qui l'ouvre ; en vente partout sinon. */
  station?: string
}

export const BUILDINGS: readonly BuildingDef[] = [
  { id: 'prospector', baseCost: 15, baseProduction: 0.1, i18nKey: 'buildings.prospector', sprite: 'building.prospector', specialty: { type: 'goldenChance', value: 0.1, every: 50 } },
  { id: 'ranch', baseCost: 110, baseProduction: 1, i18nKey: 'buildings.ranch', sprite: 'building.ranch', specialty: { type: 'companionSpeed', value: 0.05, every: 50 } },
  { id: 'saloon', baseCost: 1200, baseProduction: 8, i18nKey: 'buildings.saloon', sprite: 'building.saloon', specialty: { type: 'buffDuration', value: 0.03, every: 50 } },
  { id: 'undertaker', baseCost: 13_000, baseProduction: 45, i18nKey: 'buildings.undertaker', sprite: 'building.undertaker', specialty: { type: 'shotShare', value: 0.001, every: 50 } },
  { id: 'goldMine', baseCost: 140_000, baseProduction: 250, i18nKey: 'buildings.goldMine', sprite: 'building.goldMine', specialty: { type: 'streak', value: 0.02, every: 50 } },
  { id: 'generalStore', baseCost: 1.5e6, baseProduction: 1_400, i18nKey: 'buildings.generalStore', sprite: 'building.generalStore', specialty: { type: 'equipmentCost', value: 0.03, every: 50 } },
  { id: 'stagecoach', baseCost: 20e6, baseProduction: 7_500, i18nKey: 'buildings.stagecoach', sprite: 'building.stagecoach', specialty: { type: 'eventFreq', value: 0.02, every: 50 } },
  { id: 'bank', baseCost: 300e6, baseProduction: 42_000, i18nKey: 'buildings.bank', sprite: 'building.bank', specialty: { type: 'offlineCap', value: 0.5, every: 20 } },
  { id: 'sheriff', baseCost: 4.5e9, baseProduction: 240_000, i18nKey: 'buildings.sheriff', sprite: 'building.sheriff', specialty: { type: 'duelGain', value: 0.1, every: 20 } },
  { id: 'railroad', baseCost: 70e9, baseProduction: 1.5e6, i18nKey: 'buildings.railroad', sprite: 'building.railroad', specialty: { type: 'buildingCost', value: 0.015, every: 20 } },
  // Bâtiments de la Ligne : leur production tient déjà compte d'une bonne part de ce qu'un allié apporterait.
  { id: 'telegraph', baseCost: 1.1e12, baseProduction: 1e8, i18nKey: 'buildings.telegraph', sprite: 'building.telegraph', specialty: { type: 'production', value: 0.01, every: 20 }, station: 'rockies' },
  { id: 'dynamite', baseCost: 3e13, baseProduction: 4e8, i18nKey: 'buildings.dynamite', sprite: 'building.dynamite', specialty: { type: 'heistGain', value: 0.1, every: 20 }, station: 'sierra' },
  // Pas de bâtiment : c'est le sol de la rue qui change (assets/street/road.ts).
  { id: 'roads', baseCost: 8e14, baseProduction: 1.6e9, i18nKey: 'buildings.roads', sprite: 'building.roads', specialty: { type: 'ingotGain', value: 0.02, every: 20 }, station: 'pacific' },
]

export const BUILDINGS_BY_ID: Record<string, BuildingDef> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]))
