import { create } from 'zustand'

/** État d'interface (non sauvegardé) : notifications, onglet de la boutique et panneau ouvert. */
export type ShopTab = 'buildings' | 'equipment' | 'allies' | 'companions'
export type PanelId = 'prestige' | 'achievements' | 'wall' | 'league' | 'chests' | 'wardrobe' | 'line' | 'expeditions' | 'governor' | 'stats' | 'options'

/** Notification de succès ou d'enlèvement ; `more` regroupe le reste quand beaucoup arrivent d'un coup. */
export interface Toast {
  id: number
  kind: 'territory' | 'union' | 'achievement' | 'kidnapping' | 'ready' | 'grandDuel' | 'town' | 'poster' | 'companion' | 'synced' | 'specialty' | 'chest' | 'skin' | 'line' | 'contract' | 'siege' | 'trip'
  /** Identifiant du succès, de l'allié, du chef ou du bâtiment, ou nom de la ville. */
  refId?: string
  more?: number
}

/** Au-delà, les notifications arrivées d'un coup sont regroupées en une seule. */
const MAX_TOASTS_AT_ONCE = 3

interface UiStore {
  toasts: Toast[]
  pushAchievements: (ids: readonly string[]) => void
  pushKidnappings: (allyIds: readonly string[]) => void
  /** Alliés déjà enlevés qu'on peut de nouveau aller sauver. */
  pushReady: (allyIds: readonly string[]) => void
  /** La partie vient d'un autre appareil. */
  pushSynced: () => void
  pushTown: (name: string) => void
  pushTerritory: (town: string) => void
  /** La porte de l'Union vient de s'ouvrir. */
  pushUnion: () => void
  pushGrandDuel: (id: string) => void
  pushPoster: (bossId: string) => void
  pushCompanions: (ids: readonly string[]) => void
  /** Un bâtiment vient de gagner un niveau de spécialité. */
  pushSpecialty: (buildingId: string) => void
  /** Une malle de plus à ouvrir. */
  pushChest: () => void
  pushSkins: (ids: readonly string[]) => void
  /** Le chantier de la Ligne du Pacifique vient d'ouvrir. */
  pushLine: () => void
  pushContracts: (ids: readonly string[]) => void
  /** Expéditions rentrées, désignées par leur guide. */
  pushTrips: (guides: readonly string[]) => void
  /** Étapes du siège passées sans le joueur : ce qu'il y gagne. */
  pushSiege: (text: string) => void
  /** Tous les skins essayables (debug), jusqu'au prochain chargement. */
  allSkins: boolean
  toggleAllSkins: () => void
  dismissToast: (id: number) => void
  /** Décalage de l'heure du jour (debug). */
  timeShiftMs: number
  shiftTime: (ms: number) => void
  tab: ShopTab
  panel: PanelId | null
  /** Sur téléphone, ce qui est ouvert au-dessus de la barre du bas (GDD §14.3). Sans effet sur grand écran. */
  drawer: 'shop' | 'menu' | null
  /** Choisit un onglet, et ouvre le tiroir sur téléphone. */
  openTab: (tab: ShopTab) => void
  toggleMenu: () => void
  closeDrawer: () => void
  /** Ouvre le panneau, ou le ferme s'il est déjà ouvert. */
  togglePanel: (panel: PanelId) => void
  closePanel: () => void
  /** Fenêtre des consignes du Contremaître. */
  foreman: boolean
  openForeman: () => void
  closeForeman: () => void
}

let nextToastId = 1

function withToasts(current: Toast[], kind: Toast['kind'], ids: readonly string[]): Toast[] {
  if (ids.length === 0) return current
  const shown = ids.length > MAX_TOASTS_AT_ONCE ? ids.slice(0, MAX_TOASTS_AT_ONCE - 1) : ids
  const added: Toast[] = shown.map((refId) => ({ id: nextToastId++, kind, refId }))
  if (shown.length < ids.length) added.push({ id: nextToastId++, kind, more: ids.length - shown.length })
  return [...current, ...added].slice(-6)
}

export const useUi = create<UiStore>((set) => ({
  foreman: false,
  openForeman: () => set({ foreman: true }),
  closeForeman: () => set({ foreman: false }),
  toasts: [],
  pushAchievements: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'achievement', ids) })),
  pushKidnappings: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'kidnapping', ids) })),
  pushReady: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'ready', ids) })),
  pushSynced: () => set((s) => ({ toasts: withToasts(s.toasts, 'synced', ['']) })),
  pushGrandDuel: (id) => set((s) => ({ toasts: withToasts(s.toasts, 'grandDuel', [id]) })),
  pushTown: (name) => set((s) => ({ toasts: withToasts(s.toasts, 'town', [name]) })),
  pushUnion: () => set((s) => ({ toasts: withToasts(s.toasts, 'union', ['']) })),
  pushTerritory: (name) => set((s) => ({ toasts: withToasts(s.toasts, 'territory', [name]) })),
  pushPoster: (id) => set((s) => ({ toasts: withToasts(s.toasts, 'poster', [id]) })),
  pushCompanions: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'companion', ids) })),
  // Un seul avis par bâtiment : le dernier remplace le précédent.
  pushSpecialty: (id) => set((s) => ({ toasts: withToasts(s.toasts.filter((x) => x.kind !== 'specialty' || x.refId !== id), 'specialty', [id]) })),
  pushChest: () => set((s) => ({ toasts: withToasts(s.toasts.filter((x) => x.kind !== 'chest'), 'chest', ['']) })),
  pushSkins: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'skin', ids.slice(0, 3)) })),
  pushLine: () => set((s) => ({ toasts: withToasts(s.toasts, 'line', ['']) })),
  pushContracts: (ids) => set((s) => ({ toasts: withToasts(s.toasts, 'contract', ids) })),
  pushTrips: (guides) => set((s) => ({ toasts: withToasts(s.toasts, 'trip', guides) })),
  pushSiege: (text) => set((s) => ({ toasts: withToasts(s.toasts, 'siege', [text]) })),
  allSkins: false,
  toggleAllSkins: () => set((s) => ({ allSkins: !s.allSkins })),
  timeShiftMs: 0,
  shiftTime: (ms) => set((s) => ({ timeShiftMs: s.timeShiftMs + ms })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  tab: 'buildings',
  panel: null,
  drawer: null,
  openTab: (tab) => set({ tab, drawer: 'shop', panel: null }),
  toggleMenu: () => set((s) => ({ drawer: s.drawer === 'menu' ? null : 'menu', panel: null })),
  closeDrawer: () => set({ drawer: null }),
  togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),
  closePanel: () => set({ panel: null }),
}))
