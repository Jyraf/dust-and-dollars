import { ALLIES } from '../../content/allies'
import { BUILDINGS } from '../../content/buildings'
import { EQUIPMENT } from '../../content/equipment'
import { MYTHICS } from '../../content/mythic'
import { STATIONS } from '../../content/line'
import { PRESTIGE_NODES } from '../../content/prestigeNodes'
import { FIRST_TOWN_NAME } from '../../content/towns'
import { TRINKET_SLOTS, TRINKETS } from '../../content/trinkets'
import { BACKUP } from '../engine/backup'
import { banditLevelForFame, spawnBandit } from '../formulas/combat'
import { Decimal } from '../numbers/decimal'
import type { Rng } from '../rng'
import type { GameState, Layer1State, PermanentState, RunState } from './types'

export function createRunState(now: number, rng: Rng): RunState {
  return {
    dollars: new Decimal(0),
    buildings: Object.fromEntries(BUILDINGS.map((b) => [b.id, 0])),
    equipment: Object.fromEntries(EQUIPMENT.map((e) => [e.id, 0])),
    tailored: 0,
    buffs: { goldRush: 0, coffee: 0, elixir: 0, triggerHappy: 0, wanted: 0, glory: 0, tune: 0 },
    streak: 0,
    gloryWaitMs: 0,
    rescued: {},
    mythicAlly: '',
    bandit: spawnBandit(banditLevelForFame(1), rng),
    stats: {
      earned: new Decimal(0),
      earnedFromClicks: new Decimal(0),
      earnedFromProduction: new Decimal(0),
      earnedFromEvents: new Decimal(0),
      earnedOffline: new Decimal(0),
      earnedFromCompanion: new Decimal(0),
      clicks: 0,
      kills: 0,
      crits: 0,
      playTimeMs: 0,
      spent: new Decimal(0),
      buildingsBought: 0,
      msSinceLastClick: 0,
    },
    startedAt: now,
  }
}

export function createLayer1State(): Layer1State {
  return {
    ingots: new Decimal(0),
    ingotsEarned: new Decimal(0),
    ingotsSpent: new Decimal(0),
    townsFounded: 0,
    townName: FIRST_TOWN_NAME,
    nodes: Object.fromEntries(PRESTIGE_NODES.map((n) => [n.id, 0])),
    history: [],
    earned: new Decimal(0),
    laws: [],
    monopoly: '',
    startedPlayMs: 0,
  }
}

export function createPermanentState(now: number): PermanentState {
  return {
    stats: {
      totalEarned: new Decimal(0),
      clicks: 0,
      kills: 0,
      crits: 0,
      playTimeMs: 0,
      bestBounty: new Decimal(0),
      maxBanditLevel: 1,
      totalSpent: new Decimal(0),
      offlineMs: 0,
      buildingsBought: 0,
      billyClicks: 0,
      debugOpened: 0,
      eventsCaught: 0,
      tumbleweedsCaught: 0,
      trainsRobbed: 0,
      bestHeist: 0,
      duelsWon: 0,
      bossDuelsWon: 0,
      bestReactionMs: 0,
      duelsLost: 0,
      duelsFalseStarts: 0,
      rescues: 0,
      rescueDefeats: 0,
      flawlessRescues: 0,
    },
    allies: Object.fromEntries(ALLIES.map((a) => [a.id, { level: 0, notice: 0, defeats: 0, retryAt: 0, base: 0, mythic: 0, slips: 0, stars: 0 }])),
    trackedAlly: '',
    powers: {},
    companion: { unlocked: {}, active: '', xp: 0, chargeMs: 0, treasureMs: 0, shots: 0, second: { id: '', chargeMs: 0, treasureMs: 0, shots: 0 }, bonds: {}, mythic: {}, falls: {} },
    trinkets: { chests: 0, opened: 0, dry: 0, levels: Object.fromEntries(TRINKETS.map((d) => [d.id, 0])), slots: Array.from({ length: TRINKET_SLOTS }, () => '') },
    mythics: Object.fromEntries(MYTHICS.map((m) => [m.id, 0])),
    forge: new Decimal(0),
    line: Object.fromEntries(STATIONS.map((s) => [s.id, { dollars: new Decimal(0), ingots: new Decimal(0), defeats: 0, builtAt: 0 }])),
    governor: { signatures: 0, unlocked: {}, towns: 0, ingots: new Decimal(0), archive: [], seen: 0, autoBuilt: 0 },
    contracts: { day: 0, base: {}, done: {}, total: 0 },
    expeditions: { trips: [], left: 0, done: 0, lastGuide: '' },
    raids: { last: 0, chestDay: 0, medals: 0, won: 0, damage: 0, skins: {} },
    bosses: {},
    achievements: {},
    tutorial: {},
    nextBackupAt: BACKUP.firstMs,
    league: { group: '', player: '' },
    revealedBuildings: [],
    settings: { buyMode: 1, debugUnlocked: false, numberStyle: 'long', reduceMotion: false, quality: 'auto', theme: 'light', style: 'planches', floatingProduction: true, muted: false, volume: 0.6, dayNight: true, outlawName: '', skin: '', scenery: '', foreman: true, tailor: true, reserve: 0, foremanSkips: [] },
    createdAt: now,
  }
}

export function createInitialState(now: number, rng: Rng): GameState {
  return {
    run: createRunState(now, rng),
    layer1: createLayer1State(),
    permanent: createPermanentState(now),
  }
}
