/** Ce que le serveur dit du combat en coop (GDD §9.12). */
export interface RaidFighter {
  /** Empreinte courte : garde chacun à sa place dans la rue. */
  id: string
  name: string
  skin: string
  gear: string
  damage: number
  me: boolean
}
export interface Raid {
  /** Heure de l'alerte (serveur) ; identifie le combat. */
  startedAt: number
  /** 0 tant qu'il tient debout. */
  wonAt: number
  hp: number
  starter: string
  fighters: RaidFighter[]
}
/** `member` : ce joueur n'a pas encore de ligne dans le classement. */
export type RaidReply = { type: 'raid'; now: number; raid: Raid | null } | { type: 'offline' | 'member' }
