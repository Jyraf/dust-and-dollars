/**
 * Types de bandits (GDD §3.3) : des tranches de niveaux. Au-delà du dernier, le Pilleur de banques
 * gagne des étoiles « Wanted ★n ».
 */
export interface BanditTypeDef {
  id: string
  /** Premier niveau de la tranche. */
  fromLevel: number
  i18nKey: string
  sprite: string
}

export const BANDIT_TYPES: readonly BanditTypeDef[] = [
  { id: 'chickenThief', fromLevel: 1, i18nKey: 'bandits.chickenThief', sprite: 'bandit.chickenThief' },
  { id: 'stagecoachRobber', fromLevel: 7, i18nKey: 'bandits.stagecoachRobber', sprite: 'bandit.stagecoachRobber' },
  { id: 'cattleRustler', fromLevel: 13, i18nKey: 'bandits.cattleRustler', sprite: 'bandit.cattleRustler' },
  { id: 'trainRobber', fromLevel: 19, i18nKey: 'bandits.trainRobber', sprite: 'bandit.trainRobber' },
  { id: 'bankRobber', fromLevel: 25, i18nKey: 'bandits.bankRobber', sprite: 'bandit.bankRobber' },
]

/** Prénoms et surnoms pour générer les noms de bandits (communs à tous les types pour le MVP). */
export const BANDIT_FIRST_NAMES = [
  'Pete', 'Jimmy', 'Hank', 'Billy-Bob', 'Jesse', 'Slim', 'Cletus', 'Ma', 'Lou', 'Earl',
  'Zeke', 'Rusty', 'Dolores', 'Jebediah', 'Bonnie', 'Tex', 'Mortimer', 'Cassidy', 'Wade', 'Gus',
] as const

export const BANDIT_NICKNAMES = [
  'la Fouine', 'Deux-Doigts', 'Mauvais-Œil', 'le Pas-Frais', 'Sans-Chapeau', 'la Gâchette Molle',
  'le Morveux', 'Trois-Dents', 'la Moustache', 'le Mal-Rasé', 'Pied-Plat', 'la Belette',
  'Dalton-Pas-Dalton', 'le Bigleux', 'Plume-de-Poulet', 'Sac-à-Puces', 'le Hoquet', 'la Sardine',
] as const

export function banditTypeForLevel(level: number): BanditTypeDef {
  let current = BANDIT_TYPES[0]
  for (const type of BANDIT_TYPES) if (level >= type.fromLevel) current = type
  return current
}

/** Nombre d'étoiles « Wanted » : 0 au premier niveau du dernier type, puis +1 par niveau. */
export function banditStars(level: number): number {
  const last = BANDIT_TYPES[BANDIT_TYPES.length - 1]
  return Math.max(0, level - last.fromLevel)
}
