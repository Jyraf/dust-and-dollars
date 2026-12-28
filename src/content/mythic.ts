/**
 * Équipement mythique (GDD §5.10) : une pièce permanente par emplacement. Les dollars se versent dans la Forge, ville après ville ;
 * une fois pleine, le joueur choisit la pièce à forger (il faut l'avoir au niveau 5). Une fois les huit réunies, chacune gagne des étoiles, sans limite.
 */
export type MythicEffect = 'shotMult' | 'critPay' | 'prodMult' | 'eventAgain' | 'volley' | 'duelSlow' | 'duelGain' | 'offlineCap'

export interface MythicDef {
  /** Emplacement d'équipement. */
  id: string
  effect: MythicEffect
  /** Effet de la pièce, puis ajout de chaque étoile. Parts en plus (1 = ×2), bandits, ms ou heures. */
  value: number
  star: number
  /** Effet que les étoiles font grandir à la place : elles ne donnent pas toujours plus de temps en duel. */
  starEffect?: MythicEffect
}

export const MYTHICS: readonly MythicDef[] = [
  { id: 'hat', effect: 'shotMult', value: 0.3, star: 0.03 },
  { id: 'scarf', effect: 'critPay', value: 0.3, star: 0.03 },
  { id: 'vest', effect: 'prodMult', value: 0.25, star: 0.03 },
  // Chaque étoile comble une part de ce qui manque : on s'approche de 100 % sans jamais y arriver.
  { id: 'belt', effect: 'eventAgain', value: 0.25, star: 0.04 },
  { id: 'revolver', effect: 'volley', value: 5, star: 1 },
  { id: 'pants', effect: 'prodMult', value: 0.5, star: 0.05 },
  { id: 'boots', effect: 'duelSlow', value: 30, star: 0.1, starEffect: 'duelGain' },
  { id: 'horse', effect: 'offlineCap', value: 12, star: 1 },
]

export const MYTHICS_BY_ID: Record<string, MythicDef> = Object.fromEntries(MYTHICS.map((m) => [m.id, m]))

export const MYTHIC = {
  /** Villes fondées avant l'ouverture de la Forge : à partir de la 7ᵉ ville. */
  towns: 6,
  /** Prix de la première pièce, puis × `growth` à chaque pièce. */
  cost: 3e18,
  growth: 30,
  /** Les étoiles partent du prix de la dernière pièce, puis × `starGrowth` à chaque étoile. */
  starGrowth: 5,
  /** Un tir sur `volleyEvery` est une rafale (Arme). */
  volleyEvery: 20,
  /** Délai avant l'événement que la Ceinture rappelle. */
  againMs: 1_500,
} as const
