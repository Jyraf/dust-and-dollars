/**
 * Équipement de Dusty Billy (GDD §5) : 8 emplacements, 5 niveaux achetés dans l'ordre.
 * Les valeurs sont des totaux au niveau atteint (pas des incréments). Le niveau 0 n'a aucun effet.
 */
export type EquipmentEffect =
  | { type: 'fameMult'; values: readonly number[] }
  | { type: 'critAdd'; values: readonly number[] }
  | { type: 'prodMult'; values: readonly number[] }
  | { type: 'eventFreqMult'; values: readonly number[] }
  | { type: 'offline'; capHours: readonly number[]; rate: readonly number[] }

export interface EquipmentSlotDef {
  id: string
  /** Coûts des niveaux 1 à 5. */
  costs: readonly number[]
  /** Valeurs indexées par niveau (index 0 = niveau 0, sans équipement). */
  effect: EquipmentEffect
  /** Préfixe des textes : `${i18nKey}.name`, `.levels[n]`. */
  i18nKey: string
}

export const EQUIPMENT_MAX_LEVEL = 5

export const EQUIPMENT: readonly EquipmentSlotDef[] = [
  {
    id: 'hat',
    costs: [50, 1_500, 50_000, 2e6, 100e6],
    effect: { type: 'fameMult', values: [1, 2.8, 5, 11, 21, 40] },
    i18nKey: 'equipment.hat',
  },
  {
    id: 'scarf',
    costs: [200, 20_000, 2e6, 200e6, 20e9],
    effect: { type: 'critAdd', values: [0, 0.01, 0.02, 0.03, 0.05, 0.07] },
    i18nKey: 'equipment.scarf',
  },
  {
    id: 'vest',
    costs: [1_000, 100_000, 10e6, 1e9, 100e9],
    effect: { type: 'prodMult', values: [1, 1.1, 1.25, 1.5, 2, 3] },
    i18nKey: 'equipment.vest',
  },
  {
    id: 'belt',
    costs: [5_000, 1e6, 200e6, 50e9, 10e12],
    effect: { type: 'eventFreqMult', values: [1, 1.15, 1.3, 1.5, 1.75, 2] },
    i18nKey: 'equipment.belt',
  },
  {
    id: 'revolver',
    costs: [2_000, 500_000, 30e6, 2.5e9, 300e9],
    effect: { type: 'fameMult', values: [1, 8, 55, 420, 3_400, 27_000] },
    i18nKey: 'equipment.revolver',
  },
  {
    id: 'pants',
    costs: [1e6, 1e9, 300e9, 30e12, 3e15],
    effect: { type: 'prodMult', values: [1, 2, 4, 8, 16, 32] },
    i18nKey: 'equipment.pants',
  },
  {
    id: 'boots',
    costs: [50_000, 10e6, 2e9, 500e9, 100e12],
    effect: { type: 'critAdd', values: [0, 0.03, 0.06, 0.1, 0.15, 0.2] },
    i18nKey: 'equipment.boots',
  },
  {
    id: 'horse',
    costs: [10_000, 5e6, 2e9, 1e12, 500e12],
    effect: { type: 'offline', capHours: [8, 10, 12, 14, 18, 24], rate: [0.5, 0.6, 0.7, 0.8, 0.9, 1] },
    i18nKey: 'equipment.horse',
  },
]

export const EQUIPMENT_BY_ID: Record<string, EquipmentSlotDef> = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e]))
