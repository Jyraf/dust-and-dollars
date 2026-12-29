import { create } from 'zustand'
import { EVENTS_BY_ID, type EventId } from '../content/events'
import { checkAchievements } from '../core/engine/achievements'
import {
  buyBuilding,
  buyEquipment,
  clickBandit,
  clickBilly,
  debugAddDollars,
  debugMaxEquipment,
  debugRevealAll,
  markDebugOpened,
  setBuyMode,
  unlockDebug,
  updateSettings,
  type ClickResult,
} from '../core/engine/actions'
import { advanceCompanion, checkCompanions, companionLevel, debugBonds, fallOff, selectCompanion, tameCompanion } from '../core/engine/companions'
import { COMPANION, COMPANIONS } from '../content/companions'
import { createShotLimiter } from '../core/formulas/combat'
import { checkKidnappings, kidnap, newlyReady, readyAllies } from '../core/engine/allies'
import { BACKUP, postponeBackup } from '../core/engine/backup'
import { resolveBossDuel, resolveRescue, type DuelOutcome } from '../core/engine/duels'
import {
  advanceEvents,
  catchEvent,
  catchTumbleweed,
  catchNugget,
  clearEvent,
  clearNugget,
  clearTumbleweed,
  encoreEvent,
  createEvents,
  resolveHeist,
  spawnEvent,
  spawnNugget,
  spawnTumbleweed,
  type EventsState,
} from '../core/engine/events'
import { applyOffline, catchUp, mergeReports, type OfflineReport } from '../core/engine/offline'
import { advanceContracts, dayNumber } from '../core/engine/contracts'
import { debugTripsBack, settleClock, startTrip, tripsBack, welcomeTrip, type TripReport } from '../core/engine/expeditions'
import { buySkin, resolveRaid, type RaidReward, type RaidStageDue } from '../core/engine/raids'
import { deposit, isLineOpen, resolveLegend, withStation, type Currency } from '../core/engine/line'
import { LINE, STATIONS } from '../content/line'
import { autoBuy } from '../core/engine/decrees'
import type { DecreeId } from '../content/laws'
import { ingotsForSignatures, leaveTerritory, signDecree, type Ballot } from '../core/engine/governor'
import { GOVERNOR } from '../content/laws'
import { hasLaw } from '../core/formulas/territory'
import { buyNode, foundTown } from '../core/engine/prestige'
import { addChests, cleanSlots, openChest, slotCount, startGlory, wearTrinket, type ChestContent } from '../core/engine/trinkets'
import { unlockedSkins } from '../core/engine/skins'
import { tick } from '../core/engine/tick'
import { advancePowers, debugGrandDuel, debugAllyStar, debugMythicAllies, freeAlly, mythicCalls, resolveGrandDuel, slipEscape, trackAlly, type PowerReport } from '../core/engine/mythicAllies'
import { debugForge, forgeMythic, payForge } from '../core/engine/forge'
import { companionMult, isDark, eventDurationMultiplier, eventFrequencyMultiplier, hasPower, hasTalent, mythicValue, powerOf, specialtyLevel } from '../core/formulas/modifiers'
import { Decimal } from '../core/numbers/decimal'
import { setDefaultNumberStyle } from '../core/numbers/format'
import { createRng } from '../core/rng'
import { exportSave } from '../core/save/codec'
import type { LoadedSave } from '../core/save/serialize'
import { claimSave, clearSave, ownsSave, dropShelved, listShelf, readSave, readShelved, shelve, writeSave, type KeyValueStore, type ShelfItem } from '../core/save/storage'
import { createInitialState } from '../core/state/initialState'
import { BUILDINGS_BY_ID } from '../content/buildings'
import type { BuyMode, GameState, Settings } from '../core/state/types'
import { readTutorialStep, replayTutorial, skipTutorial } from '../core/engine/tutorial'
import { currentStation } from '../core/engine/line'
import { useUi } from './uiStore'

/** Ce que l'interface a besoin de savoir après un tir, pour ses effets visuels. */
export interface ShotFeedback {
  crit: boolean
  bounty: Decimal
  /** Gros lot, si c'était un bandit en or. */
  golden: Decimal | null
  /** Il a laissé une malle. */
  chest: boolean
  /** Explosion du Bâton de dynamite. */
  /** La Balle en argent a fait mouche. */
  silver: boolean
  blast: Decimal | null
  /** Bandits abattus d'un coup par la rafale mythique ; 1 = tir ordinaire. */
  volley: number
  /** Coup de pouce d'un allié mythique. */
  power: ClickResult['power']
}

/** Un allié mythique vient d'agir tout seul, pour le montrer dans la rue ; `key` change à chaque fois. */
export interface PowerNews {
  key: number
  kind: 'tune' | 'interest' | 'informer' | 'lasso'
  gain: Decimal | null
}
const newsOf = ({ tune, interest, informer }: PowerReport): Omit<PowerNews, 'key'> | null => (tune ? { kind: 'tune', gain: null } : informer ? { kind: 'informer', gain: null } : interest ? { kind: 'interest', gain: interest } : null)

/** Fait-il nuit ? Suit l'horloge du jeu, même si le joueur a figé le ciel en plein jour. */
export const isNight = (game: GameState): boolean => isDark(game, useUi.getState().timeShiftMs)

/** Dernière action du compagnon, pour l'animer ; `key` change à chaque fois. */
export interface CompanionNews {
  key: number
  kind: 'shot' | 'treasure' | 'forge' | 'tumbleweed' | 'level' | 'star'
  gain: Decimal | null
  crit: boolean
  /** Plusieurs bandits renversés d'un coup. */
  crowd: boolean
}

interface GameStore {
  game: GameState
  companionShot: CompanionNews | null
  companionFind: CompanionNews | null
  powerNews: PowerNews | null
  selectCompanion: (id: string) => void
  debugCompanions: () => void
  debugCompanionLevel: () => void
  /** Multiplicateur de vitesse (debug). */
  speed: number
  /** Événements à l'écran et délais (non sauvegardés). */
  events: EventsState
  /** Pendant un duel, le planificateur d'événements est en pause. */
  eventsPaused: boolean
  setEventsPaused: (paused: boolean) => void
  advance: (dtMs: number, visible: boolean) => void
  /** Rattrape un trou anormal (veille, onglet figé) alors que le jeu était ouvert. */
  catchUp: (gapMs: number) => void
  /** Gains d'une absence, affichés jusqu'à ce que le joueur ferme la fenêtre de retour. */
  offlineReport: OfflineReport | null
  dismissOfflineReport: () => void
  debugOffline: (hours: number) => void
  /** Attrape l'événement à l'écran ; renvoie le gain en dollars, s'il y en a un. */
  catchEvent: () => { id: EventId; gain: Decimal | null } | null
  dismissEvent: () => void
  catchTumbleweed: () => Decimal | null
  resolveBossDuel: (outcome: DuelOutcome, bossId: string) => Decimal
  resolveRescue: (allyId: string, outcome: DuelOutcome) => void
  catchNugget: () => Decimal | null
  /** Choisit l'allié à rendre mythique (GDD §6.8). */
  trackAlly: (id: string) => void
  resolveGrandDuel: (outcome: DuelOutcome) => void
  fallOff: (id: string) => void
  tameCompanion: (id: string) => void
  debugBonds: (action: 'fill' | 'all' | 'reset') => void
  slipEscape: (id: string) => void
  freeAlly: (id: string) => void
  debugGrandDuel: (id: string) => void
  debugAllyStar: (id: string) => void
  debugMythicAllies: (all: boolean) => void
  debugNugget: () => void
  /** Encaisse le butin de l'attaque du train. */
  resolveHeist: (bags: number) => { gain: Decimal; record: boolean }
  /** Récompenses du siège en coop, une fois par étape ; une répétition (debug) les montre sans les verser. */
  resolveRaid: (dues: readonly RaidStageDue[], rehearsal?: boolean) => RaidReward | null
  buySkin: (id: string) => void
  debugMedals: () => void
  /** Expéditions (GDD §10.10) : le départ, puis l'accueil, qui dit ce que le groupe rapporte. */
  startTrip: (place: string, guide: string, animals: readonly string[]) => void
  welcomeTrip: (startedAt: number) => TripReport | null
  debugTripsBack: () => void
  /** Verse une part de la bourse à la gare en chantier (GDD §10.8). */
  deposit: (stationId: string, currency: Currency, share: number) => void
  resolveLegend: (stationId: string, outcome: DuelOutcome) => void
  /** Ouvre la Ligne et paie le chantier en cours ; s'il est déjà payé, tout est remis à zéro. */
  /** Debug de la Ligne : paie le chantier (reste la légende), ouvre la gare d'office, ou remet tout à zéro. */
  debugLine: (action: 'pay' | 'open' | 'reset') => void
  debugSpawnEvent: (id: EventId) => void
  debugGolden: () => void
  debugChests: (count: number) => void
  openChest: () => ChestContent | null
  /** Porte un accessoire (vide = libérer la place). Refusé pendant un duel. */
  wearTrinket: (slot: number, id: string) => void
  startGlory: () => void
  debugSpawnTumbleweed: () => void
  debugKidnap: (allyId: string) => void
  shoot: () => ShotFeedback
  buy: (buildingId: string) => void
  buyEquipment: (slotId: string) => void
  payForge: (share: number) => void
  forgeMythic: (id: string) => void
  debugForge: (action: 'pay' | 'all' | 'reset') => void
  foundTown: () => void
  /** Quitte le territoire avec ces lois (GDD §10.7) ; faux si c'est impossible. */
  leaveTerritory: (ballot: Ballot) => boolean
  seeGovernor: () => void
  signDecree: (id: DecreeId) => void
  debugGovernor: (action: 'open' | 'signatures') => void
  buyNode: (nodeId: string) => void
  clickBilly: () => void
  markDebugOpened: () => void
  setBuyMode: (mode: BuyMode) => void
  save: () => void
  /** Le jeu a été ouvert dans un autre onglet : celui-ci s'arrête et n'écrit plus. */
  takenOver: boolean
  checkOwnership: () => boolean
  debugMultiplyDollars: (factor: number) => void
  exportSave: () => string
  /** Remplace la partie par une partie importée (déjà validée) ; l'ancienne est mise de côté. */
  /** `auto` : suite de cette partie jouée sur un autre appareil. La partie remplacée est mise de côté. */
  importSave: (loaded: LoadedSave, auto?: boolean) => boolean
  /** Parties mises de côté (GDD §15.5). */
  shelf: () => ShelfItem[]
  shelve: (loaded: LoadedSave) => void
  /** Reprend une partie mise de côté ; celle en cours prend sa place. */
  restore: (id: number) => boolean
  updateSettings: (patch: Partial<Settings>) => void
  /** La partie vient d'être copiée ou téléchargée. */
  backupDone: () => void
  backupLater: () => void
  setLeague: (league: GameState['permanent']['league']) => void
  readTutorialStep: (id: string) => void
  skipTutorial: () => void
  replayTutorial: () => void
  debugRevealAll: () => void
  debugMaxEquipment: () => void
  debugAddDollars: (amount: Decimal | number) => void
  debugAddIngots: (amount: number) => void
  setSpeed: (speed: number) => void
  unlockDebug: () => void
  resetAll: () => void
}

/** Au-delà de 10 tirs par seconde, un tir ne rapporte plus que la prime. */
const countsForProduction = createShotLimiter()
let newsKey = 0
const rng = createRng((Date.now() ^ (Math.random() * 2 ** 32)) >>> 0)

/**
 * En développement, `?slot=nom` dans l'URL utilise un emplacement de sauvegarde séparé
 * (pour tester sans toucher à la vraie partie).
 */
function devSlot(): string | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  const slot = new URLSearchParams(window.location.search).get('slot')
  return slot && /^[\w-]{1,32}$/.test(slot) ? slot : null
}

/** Emplacement de sauvegarde de cette page (celui de `?slot=` en développement). */
export const gameStorage = () => storage()

function storage(): KeyValueStore | null {
  try {
    if (typeof window === 'undefined') return null
    const local = window.localStorage
    const slot = devSlot()
    if (!slot) return local
    const prefixed = (key: string) => `${key}:slot-${slot}`
    return {
      getItem: (key) => local.getItem(prefixed(key)),
      setItem: (key, value) => local.setItem(prefixed(key), value),
      removeItem: (key) => local.removeItem(prefixed(key)),
    }
  } catch {
    return null
  }
}

/** Alliés sauvables au dernier passage ; null au chargement, où l'onglet Alliés suffit à le dire. */
let ready: string[] | null = null
/** Allié mythique pour lequel il y a quelque chose à faire ; null au chargement. */
let calling: string | null = null

/**
 * Toute modification de l'état passe par ici : on vérifie enlèvements et succès, et on notifie l'interface.
 * Les notifications sont différées, pour ne pas modifier un autre store pendant un `set`.
 */
/** Skins déjà débloqués ; `null` au chargement, pour ne pas tout annoncer d'un coup. */
let skins: string[] | null = null
function announceSkins(game: GameState) {
  const now = unlockedSkins(game), before = skins
  skins = now
  const fresh = before ? now.filter((id) => !before.includes(id)) : []
  if (fresh.length > 0) queueMicrotask(() => useUi.getState().pushSkins(fresh))
}

/** Voyages dont le retour est déjà annoncé. */
const announced = new Set<number>()
function announceTrips(game: GameState, now: number) {
  const back = tripsBack(game, now).filter((trip) => !announced.has(trip.startedAt))
  if (back.length === 0) return
  for (const trip of back) announced.add(trip.startedAt)
  queueMicrotask(() => useUi.getState().pushTrips(back.map((trip) => trip.guide)))
}

function commit(from: GameState): GameState {
  const game = settleClock(from, Date.now())
  announceSkins(game)
  announceTrips(game, Date.now())
  const before = ready
  const { state: checked, kidnapped } = checkKidnappings(game)
  if (kidnapped.length > 0) queueMicrotask(() => useUi.getState().pushKidnappings(kidnapped))
  const back = before ? newlyReady(before, checked, kidnapped) : []
  if (back.length > 0) queueMicrotask(() => useUi.getState().pushReady(back))
  ready = readyAllies(checked)
  // Le ravisseur de l'allié suivi vient d'arriver en ville.
  const calls = mythicCalls(checked) ? checked.permanent.trackedAlly : ''
  if (calling !== null && calls && calls !== calling) queueMicrotask(() => useUi.getState().pushGrandDuel(calls))
  calling = calls
  const { state: escorted, joined } = checkCompanions(checked, Date.now())
  if (joined.length > 0) queueMicrotask(() => useUi.getState().pushCompanions(joined))
  const work = advanceContracts(escorted, dayNumber(Date.now()))
  if (work.done.length > 0) queueMicrotask(() => useUi.getState().pushContracts(work.done))
  if (work.chest) queueMicrotask(() => useUi.getState().pushChest())
  const { state, unlocked } = checkAchievements(work.state, Date.now())
  if (unlocked.length > 0) queueMicrotask(() => useUi.getState().pushAchievements(unlocked))
  return state
}


/** Succès, enlèvements, contrats… : pendant que le temps passe tout seul, deux fois par seconde suffisent. */
const CHECK_EVERY_MS = 500
let uncheckedMs = 0
function commitTime(game: GameState, dtMs: number): GameState {
  uncheckedMs += dtMs
  if (uncheckedMs < CHECK_EVERY_MS) return game
  uncheckedMs = 0
  return commit(autoBuy(game))
}

/** Propre à chaque chargement de page. */
const instanceId = `${Date.now()}-${Math.random()}`

function loadOrCreate(): { game: GameState; offlineReport: OfflineReport | null } {
  const now = Date.now()
  const store = storage()
  if (store) claimSave(store, instanceId)
  const loaded = store ? readSave(store, now, rng) : null
  if (!loaded) return { game: commit(createInitialState(now, rng)), offlineReport: null }
  const { state, report } = applyOffline(loaded.state, now - loaded.savedAt)
  // Une ancienne sauvegarde obtient d'emblée les succès déjà mérités.
  return { game: commit(state), offlineReport: report }
}

export const useGame = create<GameStore>((set, get) => ({
  ...loadOrCreate(),
  speed: 1,
  events: createEvents(rng),
  eventsPaused: false,
  setEventsPaused: (eventsPaused) => set({ eventsPaused }),

  companionShot: null,
  companionFind: null,
  powerNews: null,

  advance: (dtMs, visible) =>
    set((s) => {
      let game = tick(s.game, dtMs)
      // Pendant un duel, événements, compagnon et série attendent.
      if (s.eventsPaused) {
        const { streak, stats } = s.game.run
        return { game: commitTime({ ...game, run: { ...game.run, streak, stats: { ...game.run.stats, msSinceLastClick: stats.msSinceLastClick } } }, dtMs) }
      }
      const clock = { gameMs: dtMs, realMs: dtMs / s.speed, frequency: eventFrequencyMultiplier(s.game), duration: eventDurationMultiplier(s.game), visible, onlyBosses: hasLaw(s.game, 'duelLaw'), nuggets: hasPower(s.game, 'nugget'), trains: hasPower(s.game, 'trains') ? powerOf(s.game, 'trains').weight : 1 }
      const events = advanceEvents(s.events, clock, rng)
      const news = (kind: CompanionNews['kind'], gain: Decimal | null, crit = false, crowd = false): CompanionNews => ({ key: ++newsKey, kind, gain, crit, crowd })
      let { companionShot, companionFind, powerNews } = s
      const powers = advancePowers(game, dtMs)
      game = powers.state
      const done = newsOf(powers.report)
      if (done) powerNews = { key: ++newsKey, ...done }
      // Rosie rattrape au lasso ce que le joueur a laissé filer ; ni duel ni train, il faut y être.
      const missed = s.events.active && !events.active ? s.events.active.id : null
      if (missed && hasPower(game, 'lasso') && rng() < powerOf(game, 'lasso').chance && ['gain', 'buff'].includes(EVENTS_BY_ID[missed].effect.type)) {
        const caught = catchEvent(game, missed)
        game = caught.state
        powerNews = { key: ++newsKey, kind: 'lasso', gain: caught.gain }
      }
      const step = advanceCompanion(game, dtMs, isNight(game), rng)
      game = step.state
      if (step.report.shot) companionShot = news('shot', step.report.shot.gain, step.report.shot.crit, step.report.shot.crowd)
      if (step.report.treasure) companionFind = news('treasure', step.report.treasure)
      if (step.report.forged) companionFind = news('forge', step.report.forged)
      if (s.events.tumbleweed && !events.tumbleweed && hasTalent(game, 'catchTumbleweeds')) {
        const caught = catchTumbleweed(game, companionMult(game, 'catchTumbleweeds'))
        game = caught.state
        companionFind = news('tumbleweed', caught.gain)
      }
      if (step.report.levelUp) companionFind = news('level', null)
      if (step.report.star) companionFind = news('star', null)
      return { game: commitTime(game, dtMs), events, companionShot, companionFind, powerNews }
    }),

  // Il ne manque plus qu'un bandit pour le niveau suivant.
  debugCompanionLevel: () =>
    set((s) => {
      const { companion } = s.game.permanent
      const xp = Math.max(companion.xp, (COMPANION.xp[companionLevel(s.game) - 1] ?? 0) - 1)
      return { game: { ...s.game, permanent: { ...s.game.permanent, companion: { ...companion, xp } } } }
    }),

  selectCompanion: (id) => {
    set((s) => ({ game: commit(selectCompanion(s.game, id)) }))
    get().save()
  },
  debugCompanions: () =>
    set((s) => {
      const { companion } = s.game.permanent
      const unlocked = { ...Object.fromEntries(COMPANIONS.map((c) => [c.id, 1])), ...companion.unlocked }
      return { game: { ...s.game, permanent: { ...s.game.permanent, companion: { ...companion, unlocked, active: companion.active || COMPANIONS[0].id } } } }
    }),

  catchUp: (gapMs) =>
    set((s) => {
      const { state, report } = catchUp(s.game, gapMs)
      return { game: commit(state), offlineReport: mergeReports(s.offlineReport, report) }
    }),

  dismissOfflineReport: () => set({ offlineReport: null }),

  debugOffline: (hours) =>
    set((s) => {
      const { state, report } = applyOffline(s.game, hours * 3_600_000)
      return { game: commit(state), offlineReport: mergeReports(s.offlineReport, report) }
    }),

  catchEvent: () => {
    const { active } = get().events
    if (!active) return null
    const result = catchEvent(get().game, active.id, active.encore)
    set((s) => ({ game: commit(result.state), events: active.id === 'goldenCoach' && !active.encore && hasPower(s.game, 'encore') ? encoreEvent(s.events, rng, eventDurationMultiplier(s.game)) : clearEvent(s.events, rng, mythicValue(s.game, 'eventAgain')) }))
    return { id: active.id, gain: result.gain }
  },

  dismissEvent: () => set((s) => ({ events: clearEvent(s.events, rng) })),

  catchTumbleweed: () => {
    if (!get().events.tumbleweed) return null
    const result = catchTumbleweed(get().game)
    set((s) => ({ game: commit(result.state), events: clearTumbleweed(s.events, rng) }))
    return result.gain
  },

  resolveBossDuel: (outcome, bossId) => {
    const before = get().game
    const result = resolveBossDuel(before, outcome, bossId)
    set({ game: commit(result.state) })
    if (outcome.type === 'win' && !before.permanent.bosses[bossId]) useUi.getState().pushPoster(bossId)
    if (outcome.type === 'win') useUi.getState().pushChest()
    return result.gain
  },

  resolveRescue: (allyId, outcome) => set((s) => ({ game: commit(resolveRescue(s.game, allyId, outcome)) })),

  catchNugget: () => {
    if (!get().events.nugget) return null
    const { state, gain } = catchNugget(get().game)
    set((s) => ({ game: commit(state), events: clearNugget(s.events) }))
    return gain
  },
  trackAlly: (id) => {
    set((s) => ({ game: commit(trackAlly(s.game, id)) }))
    get().save()
  },
  resolveGrandDuel: (outcome) => {
    set((s) => ({ game: commit(resolveGrandDuel(s.game, outcome)) }))
    get().save()
  },
  fallOff: (id) => set((s) => ({ game: fallOff(s.game, id) })),
  tameCompanion: (id) => {
    set((s) => ({ game: commit(tameCompanion(s.game, id)) }))
    get().save()
  },
  debugBonds: (action) => set((s) => ({ game: commit(debugBonds(s.game, action)) })),
  slipEscape: (id) => set((s) => ({ game: slipEscape(s.game, id) })),
  freeAlly: (id) => {
    set((s) => ({ game: commit(freeAlly(s.game, id)) }))
    get().save()
  },
  debugAllyStar: (id) => set((s) => ({ game: commit(debugAllyStar(s.game, id)) })),
  debugGrandDuel: (id) => set((s) => ({ game: commit(debugGrandDuel(s.game, id)) })),
  debugMythicAllies: (all) => set((s) => ({ game: commit(debugMythicAllies(s.game, all)) })),
  debugNugget: () => set((s) => ({ events: spawnNugget(s.events, rng) })),

  resolveHeist: (bags) => {
    const { state, gain, record } = resolveHeist(get().game, bags)
    set({ game: commit(state) })
    get().save()
    return { gain, record }
  },

  resolveRaid: (dues, rehearsal = false) => {
    const { game } = get()
    const from = rehearsal ? { ...game, permanent: { ...game.permanent, raids: { ...game.permanent.raids, last: 0 } } } : game
    const paid = resolveRaid(from, dues, dayNumber(Date.now()))
    if (paid && !rehearsal) {
      set({ game: commit(paid.state) })
      get().save()
    }
    return paid?.reward ?? null
  },
  buySkin: (id) => {
    set((s) => ({ game: commit(buySkin(s.game, id)) }))
    get().save()
  },
  startTrip: (place, guide, animals) => {
    set((s) => ({ game: commit(startTrip(s.game, place, guide, animals, Date.now())) }))
    get().save()
  },
  welcomeTrip: (startedAt) => {
    const back = welcomeTrip(get().game, startedAt, Date.now(), rng)
    if (!back) return null
    set({ game: commit(back.state) })
    get().save()
    return back.report
  },
  debugTripsBack: () => set((s) => ({ game: commit(debugTripsBack(s.game)) })),
  debugMedals: () => set((s) => ({ game: { ...s.game, permanent: { ...s.game.permanent, raids: { ...s.game.permanent.raids, medals: s.game.permanent.raids.medals + 15 } } } })),

  deposit: (stationId, currency, share) => {
    set((s) => ({ game: commit(deposit(s.game, stationId, currency, share)) }))
    get().save()
  },

  resolveLegend: (stationId, outcome) => {
    set((s) => ({ game: commit(resolveLegend(s.game, stationId, outcome, Date.now())) }))
    if (outcome.type === 'win') useUi.getState().pushChest()
    if (outcome.type === 'win' && stationId === GOVERNOR.station) useUi.getState().pushUnion()
    get().save()
  },

  debugLine: (action) =>
    set((s) => {
      let game: GameState = { ...s.game, layer1: { ...s.game.layer1, townsFounded: isLineOpen(s.game) ? s.game.layer1.townsFounded : LINE.unlockTowns } }
      const current = currentStation(game)
      if (action === 'reset') {
        for (const { id } of STATIONS) game = withStation(game, id, { dollars: new Decimal(0), ingots: new Decimal(0), defeats: 0, builtAt: 0 })
        const { companion, settings } = game.permanent
        game = { ...game, permanent: { ...game.permanent, settings: { ...settings, scenery: '' }, companion: { ...companion, second: { ...companion.second, id: '' } } }, run: { ...game.run, buildings: { ...game.run.buildings, telegraph: 0, dynamite: 0, roads: 0 } } }
        const { trinkets } = game.permanent
        game = { ...game, permanent: { ...game.permanent, trinkets: { ...trinkets, slots: cleanSlots(trinkets.slots, trinkets.levels, slotCount(game)) } } }
      } else if (current) {
        game = withStation(game, current.id, { ...current.cost })
        if (action === 'open') game = resolveLegend(game, current.id, { type: 'win', reactionMs: 400 }, Date.now())
      }
      return { game: commit(game) }
    }),

  debugSpawnEvent: (id) => set((s) => ({ events: spawnEvent(s.events, id, rng) })),
  debugGolden: () => set((s) => ({ game: { ...s.game, run: { ...s.game.run, bandit: { ...s.game.run.bandit, golden: true } } } })),
  debugChests: (count) => set((s) => ({ game: addChests(s.game, count) })),

  openChest: () => {
    const { state, content } = openChest(get().game, rng)
    set({ game: commit(state) })
    get().save()
    return content
  },
  wearTrinket: (slot, id) => {
    if (get().eventsPaused) return
    set((s) => ({ game: commit(wearTrinket(s.game, slot, id)) }))
    get().save()
  },
  startGlory: () => set((s) => ({ game: startGlory(s.game) })),
  debugSpawnTumbleweed: () => set((s) => ({ events: spawnTumbleweed(s.events, rng) })),
  // Le debug lève aussi la limite d'un sauvetage par ville, pour pouvoir enchaîner les niveaux.
  debugKidnap: (allyId) =>
    set((s) => {
      const run = { ...s.game.run, rescued: { ...s.game.run.rescued, [allyId]: 0 } }
      const game = kidnap({ ...s.game, run }, allyId)
      queueMicrotask(() => useUi.getState().pushKidnappings([allyId]))
      return { game: commit(game) }
    }),

  shoot: () => {
    const result = clickBandit(get().game, rng, countsForProduction(performance.now()))
    set({ game: commit(result.state) })
    if (result.chest) useUi.getState().pushChest()
    return { crit: result.crit, bounty: result.bounty, golden: result.golden, chest: result.chest, blast: result.blast, silver: result.silver, volley: result.volley, power: result.power }
  },

  buy: (buildingId) =>
    set((s) => {
      const game = commit(buyBuilding(s.game, buildingId, s.game.permanent.settings.buyMode))
      const level = (g: GameState) => specialtyLevel(BUILDINGS_BY_ID[buildingId], g.run.buildings[buildingId] ?? 0)
      if (level(game) > level(s.game)) queueMicrotask(() => useUi.getState().pushSpecialty(buildingId))
      return { game }
    }),

  payForge: (share) => {
    set((s) => ({ game: commit(payForge(s.game, share)) }))
    get().save()
  },
  forgeMythic: (id) => {
    set((s) => ({ game: commit(forgeMythic(s.game, id)) }))
    get().save()
  },
  debugForge: (action) => set((s) => ({ game: commit(debugForge(s.game, action)) })),
  buyEquipment: (slotId) => set((s) => ({ game: commit(buyEquipment(s.game, slotId)) })),

  foundTown: () => {
    const before = get().game
    // Pas de déménagement au milieu d'un duel.
    if (get().eventsPaused) return
    const next = foundTown(before, Date.now(), rng)
    if (next === before) return
    set({ game: commit(next), events: createEvents(rng) })
    useUi.getState().pushTown(next.layer1.townName)
    if (isLineOpen(next) && !isLineOpen(before)) useUi.getState().pushLine()
    useUi.getState().pushChest()
    get().save()
  },

  seeGovernor: () => set((s) => (s.game.permanent.governor.seen ? s : { game: { ...s.game, permanent: { ...s.game.permanent, governor: { ...s.game.permanent.governor, seen: 1 } } } })),
  // Toute la Ligne ouverte, et de quoi partir avec cinq signatures.
  debugGovernor: (action) => {
    set((s) => {
      const { layer1, permanent } = action === 'open' ? STATIONS.reduce((g, { id }) => withStation(g, id, { ...g.permanent.line[id], builtAt: g.permanent.line[id].builtAt || Date.now() }), s.game) : s.game
      return { game: commit(action === 'open'
        ? { ...s.game, permanent, layer1: { ...layer1, townsFounded: Math.max(LINE.unlockTowns, layer1.townsFounded), ingotsEarned: Decimal.max(layer1.ingotsEarned, ingotsForSignatures(5)) } }
        : { ...s.game, permanent: { ...permanent, governor: { ...permanent.governor, signatures: permanent.governor.signatures + 5 } } }) }
    })
  },
  signDecree: (id) => {
    set((s) => ({ game: commit(signDecree(s.game, id)) }))
    get().save()
  },
  leaveTerritory: (ballot) => {
    if (get().eventsPaused) return false
    const before = get().game
    const next = leaveTerritory(before, ballot, Date.now(), rng)
    if (next === before) return false
    set({ game: commit(next), events: createEvents(rng) })
    useUi.getState().pushTerritory(next.layer1.townName)
    get().save()
    return true
  },

  buyNode: (nodeId) => {
    set((s) => ({ game: commit(buyNode(s.game, nodeId)) }))
    get().save()
  },

  clickBilly: () => set((s) => ({ game: commit(clickBilly(s.game)) })),

  markDebugOpened: () => set((s) => ({ game: commit(markDebugOpened(s.game)) })),

  setBuyMode: (mode) => set((s) => ({ game: setBuyMode(s.game, mode) })),

  takenOver: false,

  checkOwnership: () => {
    const store = storage()
    const owned = !store || ownsSave(store, instanceId)
    if (owned === get().takenOver) set({ takenOver: !owned })
    return owned
  },

  save: () => {
    const store = storage()
    if (store && get().checkOwnership()) writeSave(store, get().game, Date.now())
  },

  exportSave: () => exportSave(get().game, Date.now()),

  importSave: (loaded, auto = false) => {
    const store = storage()
    // Ni pendant un duel, ni si un autre onglet a la main.
    if (get().eventsPaused || !get().checkOwnership()) return false
    get().save()
    if (store) shelve(store, get().game, Date.now(), auto)
    const { state, report } = applyOffline(loaded.state, Date.now() - loaded.savedAt)
    set({ game: commit(state), speed: 1, events: createEvents(rng), offlineReport: report })
    get().save()
    return true
  },

  shelf: () => {
    const store = storage()
    return store ? listShelf(store) : []
  },

  shelve: (loaded) => {
    const store = storage()
    if (store && get().checkOwnership()) shelve(store, loaded.state, loaded.savedAt)
  },

  restore: (id) => {
    const store = storage()
    if (!store || get().eventsPaused || !get().checkOwnership()) return false
    const loaded = readShelved(store, id, Date.now(), rng)
    if (!loaded) return false
    // Retirée d'abord : celle en cours prend sa place sans en chasser une autre.
    dropShelved(store, id)
    shelve(store, get().game, Date.now())
    set({ game: commit(loaded.state), speed: 1, events: createEvents(rng), offlineReport: null })
    get().save()
    return true
  },

  updateSettings: (patch) => {
    set((s) => ({ game: updateSettings(s.game, patch) }))
    get().save()
  },

  backupDone: () => {
    set((s) => ({ game: postponeBackup(s.game, BACKUP.afterSaveMs) }))
    get().save()
  },

  backupLater: () => {
    set((s) => ({ game: postponeBackup(s.game, BACKUP.laterMs) }))
    get().save()
  },

  setLeague: (league) => {
    set((s) => ({ game: { ...s.game, permanent: { ...s.game.permanent, league } } }))
    get().save()
  },

  readTutorialStep: (id) => {
    set((s) => ({ game: readTutorialStep(s.game, id) }))
    get().save()
  },

  skipTutorial: () => {
    set((s) => ({ game: skipTutorial(s.game) }))
    get().save()
  },

  replayTutorial: () => set((s) => ({ game: replayTutorial(s.game) })),

  debugRevealAll: () => set((s) => ({ game: commit(debugRevealAll(s.game)) })),
  debugMaxEquipment: () => set((s) => ({ game: commit(debugMaxEquipment(s.game)) })),

  debugMultiplyDollars: (factor) =>
    set((s) => {
      const current = s.game.run.dollars
      const amount = Decimal.max(1000, current.mul(factor - 1))
      return { game: commit(debugAddDollars(s.game, amount)) }
    }),

  debugAddDollars: (amount) => set((s) => ({ game: commit(debugAddDollars(s.game, new Decimal(amount))) })),

  // Ajoutés à la bourse seulement : le calcul du prochain gain n'est pas faussé.
  debugAddIngots: (amount) =>
    set((s) => ({ game: { ...s.game, layer1: { ...s.game.layer1, ingots: s.game.layer1.ingots.add(amount) } } })),

  setSpeed: (speed) => set({ speed }),

  unlockDebug: () => set((s) => ({ game: unlockDebug(s.game) })),

  resetAll: () => {
    const store = storage()
    if (store && !get().checkOwnership()) return
    if (store) clearSave(store)
    // Les préférences d'affichage ne font pas partie de la progression.
    const { numberStyle, reduceMotion, floatingProduction, muted, volume, dayNight, theme, style, outlawName, quality } = get().game.permanent.settings
    // Le joueur garde sa place dans son groupe : son score repart de zéro.
    const { league } = get().game.permanent
    const fresh = updateSettings(createInitialState(Date.now(), rng), { numberStyle, reduceMotion, floatingProduction, muted, volume, dayNight, theme, style, outlawName, quality })
    const game = { ...fresh, permanent: { ...fresh.permanent, league } }
    set({ game, speed: 1, events: createEvents(rng), offlineReport: null })
  },
}))

// Abonné avant tout composant : le style des nombres est à jour quand l'interface se redessine.
setDefaultNumberStyle(useGame.getState().game.permanent.settings.numberStyle)
useGame.subscribe((s) => setDefaultNumberStyle(s.game.permanent.settings.numberStyle))

export const isDebugEnabled = (game: GameState): boolean => import.meta.env.DEV || game.permanent.settings.debugUnlocked
