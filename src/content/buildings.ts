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
}

export const BUILDINGS: readonly BuildingDef[] = [
  { id: 'prospector', baseCost: 15, baseProduction: 0.1, i18nKey: 'buildings.prospector', sprite: 'building.prospector' },
  { id: 'ranch', baseCost: 110, baseProduction: 1, i18nKey: 'buildings.ranch', sprite: 'building.ranch' },
  { id: 'saloon', baseCost: 1200, baseProduction: 8, i18nKey: 'buildings.saloon', sprite: 'building.saloon' },
  { id: 'undertaker', baseCost: 13_000, baseProduction: 45, i18nKey: 'buildings.undertaker', sprite: 'building.undertaker' },
  { id: 'goldMine', baseCost: 140_000, baseProduction: 250, i18nKey: 'buildings.goldMine', sprite: 'building.goldMine' },
  { id: 'generalStore', baseCost: 1.5e6, baseProduction: 1_400, i18nKey: 'buildings.generalStore', sprite: 'building.generalStore' },
  { id: 'stagecoach', baseCost: 20e6, baseProduction: 7_500, i18nKey: 'buildings.stagecoach', sprite: 'building.stagecoach' },
  { id: 'bank', baseCost: 300e6, baseProduction: 42_000, i18nKey: 'buildings.bank', sprite: 'building.bank' },
  { id: 'sheriff', baseCost: 4.5e9, baseProduction: 240_000, i18nKey: 'buildings.sheriff', sprite: 'building.sheriff' },
  { id: 'railroad', baseCost: 70e9, baseProduction: 1.5e6, i18nKey: 'buildings.railroad', sprite: 'building.railroad' },
]

export const BUILDINGS_BY_ID: Record<string, BuildingDef> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]))
