/** Les cinq allures de chefs (GDD §9.4) : chefs de gang et ravisseurs. */
export const BOSS_LOOKS = ['outlaw', 'trapper', 'widow', 'colonel', 'preacher'] as const
export type BossLook = (typeof BOSS_LOOKS)[number]

/** Les treize chefs de gang. Noms, crimes et primes : `bosses.*` dans i18n/fr.ts. */
export interface BossDef { id: string; look: BossLook }
export const BOSSES: readonly BossDef[] = [
  { id: 'blackBart', look: 'outlaw' }, { id: 'cole', look: 'outlaw' }, { id: 'sancho', look: 'outlaw' },
  { id: 'vern', look: 'trapper' }, { id: 'grosJim', look: 'trapper' },
  { id: 'madMaggie', look: 'widow' }, { id: 'bigBertha', look: 'widow' }, { id: 'dirtyDora', look: 'widow' }, { id: 'calicoKate', look: 'widow' },
  { id: 'colonelNick', look: 'colonel' }, { id: 'colonelCustard', look: 'colonel' },
  { id: 'frereJoe', look: 'preacher' }, { id: 'paleSam', look: 'preacher' },
]
export const BOSSES_BY_ID: Record<string, BossDef> = Object.fromEntries(BOSSES.map((b) => [b.id, b]))

/** Allure du premier ravisseur de chaque allié. */
export const KIDNAPPER_LOOKS: Record<string, BossLook> = {
  papyPepite: 'trapper', rosieLasso: 'outlaw', luckyLou: 'outlaw', mortimerLapelle: 'preacher', dynamiteDan: 'widow',
  mabelBricABrac: 'colonel', hankSansFrein: 'trapper', ebenezerGrosSous: 'widow', gedeonBourde: 'outlaw', baronVapeur: 'trapper',
  gunsmith: 'colonel', sharpshooter: 'preacher', mayor: 'colonel', bountyHunter: 'widow',
  dollyPointBarre: 'colonel', eusebeBoum: 'preacher', gretaGravier: 'outlaw',
}

/** Dessin du ravisseur : le premier a ses couleurs, puis vient sa famille (cousin, tante, grand-père, mère : `allies.relatives`). */
export function kidnapperSprite(allyId: string, targetLevel: number): string {
  const cousin: BossLook = KIDNAPPER_LOOKS[allyId] === 'preacher' ? 'trapper' : 'preacher'
  return `boss.${([allyId, cousin, 'widow', 'colonel', 'widow'] as const)[targetLevel - 1] ?? allyId}`
}

/** Mur des primes (GDD §9.6) : bonus de prime par série complète, et bonus de production pour le mur entier. */
export const WALL = { seriesBounty: 0.1, fullProduction: 1.25, newBossShare: 0.5 } as const
