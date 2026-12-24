/** Ce que le serveur dit du siège en coop (GDD §9.12). */
export interface RaidFighter {
  /** Empreinte courte : garde chacun à sa place dans la rue. */
  id: string
  name: string
  skin: string
  gear: string
  /** Dégâts depuis le début du siège. */
  damage: number
  /** Il se bat en ce moment. */
  here: boolean
  me: boolean
}
export interface Raid {
  /** Heure du lancement (serveur) ; identifie le siège. */
  id: number
  /** Combien le groupe en a lancé, celui-ci compris. */
  number: number
  starter: string
  /** Étapes passées ; toutes = l'ennemi est tombé. */
  stage: number
  /** Vie de l'étape en cours, et ce qu'il en reste. */
  hp: number
  left: number
  fighters: RaidFighter[]
}
/** Une étape passée où le joueur a tiré : à payer, une seule fois. */
export interface RaidDue {
  stage: number
  damage: number
  /** Heure (serveur) où elle a cédé. */
  doneAt: number
}
/** `siege` : celui que l'appareil a sous les yeux. `since` : dernière étape déjà payée. */
export interface RaidBody {
  start?: true
  siege: number
  damage: number
  since: number
}
/** `member` : ce joueur n'a pas encore de ligne dans le classement. */
export type RaidReply = { type: 'raid'; now: number; raid: Raid | null; dues: RaidDue[] } | { type: 'offline' | 'member' }
