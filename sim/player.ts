/**
 * Joueur simulé (GDD §12.1). Il réutilise le vrai code de `core/` : aucune formule n'est dupliquée.
 * Il avance par sauts (« temps jusqu'au prochain achat ») pour simuler des heures en quelques millisecondes.
 *
 * Stratégie : acheter l'option au meilleur retour, score = temps d'attente + coût / gain de revenu.
 * À 5 exemplaires ou moins du prochain niveau d'une spécialité, il évalue aussi le lot qui l'atteint, puis l'achète un par un.
 * Il va chercher un allié enlevé dès que l'avis apparaît et finit toujours par gagner (une défaite ne coûte qu'une minute).
 * Avec `events`, il attrape cette part des événements et des virevoltants (sim/events.ts) ; avec `session`, il s'absente.
 * Avec `towns`, il fonde une ville dès qu'il double ses lingots (au moins 10), puis les dépense tous (sim/spend.ts).
 * Il ouvre ses malles aussitôt et porte les trois accessoires qui rapportent le plus (GDD §5.9).
 * Les clics sont comptés en moyenne (cps × revenu moyen d'un clic), sans tirage aléatoire.
 */
import { ALLIES } from '../src/content/allies'
import { BUILDINGS } from '../src/content/buildings'
import { EQUIPMENT } from '../src/content/equipment'
import { CHESTS, TRINKET_SLOTS, TRINKETS } from '../src/content/trinkets'
import { addChests, gloryReady, openChest, startGlory, wearTrinket } from '../src/core/engine/trinkets'
import { MYTHIC, MYTHICS } from '../src/content/mythic'
import { forgeLock, forgeMissing, forgeOpen, forgeReady } from '../src/core/formulas/mythic'
import { advancePowers, canGrandDuel, canTrack, freeAlly, mythicDoneHere, mythicProgress, resolveGrandDuel, trackAlly, trackedAlly } from '../src/core/engine/mythicAllies'
import { POWER } from '../src/content/mythicAllies'
import { forgeMythic, payForge } from '../src/core/engine/forge'
import { buyBuilding, buyEquipment, dynamiteGain, goldenGain } from '../src/core/engine/actions'
import { equipmentVisibility, quoteEquipment } from '../src/core/formulas/equipment'
import { tick } from '../src/core/engine/tick'
import type { CompanionDef } from '../src/content/companions'
import { buildingLimit, buildingCost, buildingVisibility, totalProduction } from '../src/core/formulas/buildings'
import { checkKidnappings } from '../src/core/engine/allies'
import { startTrip, suggestGroup, welcomeTrip } from '../src/core/engine/expeditions'
import { PLACES_BY_ID } from '../src/content/expeditions'
import { canFaceLegend, currentStation, deposit, isLineOpen, missing, resolveLegend } from '../src/core/engine/line'
import { foundTown } from '../src/core/engine/prestige'
import { canLeave, leaveTerritory, signaturesFor, territoryIngots, type Ballot } from '../src/core/engine/governor'
import { hasLaw, shotsPay } from '../src/core/formulas/territory'
import { ingotGain } from '../src/core/formulas/prestige'
import { applyOffline } from '../src/core/engine/offline'
import { withoutBuffs } from '../src/core/engine/events'
import { checkCompanions, companionInterval, companionLevel, growBond, tameCompanion } from '../src/core/engine/companions'
import { buffDurationMultiplier, companionSpeed, costModifier, critMultiplier, duelGainMultiplier, hasPower, isMythicAlly, mythicValue, powerOf, equipmentCostModifier, eventFrequencyMultiplier, lanternMultiplier, trinketValue, workingCompanions } from '../src/core/formulas/modifiers'
import { BALANCE } from '../src/content/balance'
import { BUFFS } from '../src/content/events'
import { SimEvents } from './events'
import { DUEL_SHARE, spendIngots } from './spend'
import { canRescue, resolveRescue } from '../src/core/engine/duels'
import { checkAchievements } from '../src/core/engine/achievements'
import { banditLevel, critChance, expectedIncomePerClick, goldenChance } from '../src/core/formulas/combat'
import { Decimal } from '../src/core/numbers/decimal'
import { createRng } from '../src/core/rng'
import { createInitialState } from '../src/core/state/initialState'
import type { GameState } from '../src/core/state/types'

/** Les trois profils de référence (GDD §12.1). */
export const PROFILES = {
  idle: { cps: 0.3, events: 0.3 },
  type: { cps: 1.5, events: 0.6 },
  actif: { cps: 4, events: 0.9 },
} as const

export interface SimOptions {
  /** Clics par seconde en moyenne (0,3 idle · 1,5 type · 4 actif). */
  cps: number
  /** Durée simulée (ms). */
  durationMs: number
  /** Pas maximal d'attente, pour réévaluer les options (déblocages). */
  maxStepMs?: number
  /** Compter les succès (et leur bonus de +1 % chacun). Par défaut : oui. */
  achievements?: boolean
  /** Sauver les alliés enlevés. Par défaut : oui. */
  allies?: boolean
  /** Part des événements attrapés (0 à 1). Par défaut : 0, aucun événement. */
  events?: number
  /** Dégâts infligés au siège en coop par heure de jeu (22 500 = un quart d'heure de tir). Par défaut : aucun. */
  raidDamage?: number
  /** Graine du tirage des événements. */
  seed?: number
  /** Construit la gare du Grand Canyon : lingots dès qu'il en a, dollars quand 20 min de revenu suffisent à finir. */
  line?: boolean
  /** Envoie sans arrêt des expéditions vers cette destination (GDD §10.10). */
  expedition?: string
  /** Joue par sessions de `playMs`, séparées par des absences de `awayMs`. Par défaut : jeu ouvert en continu. */
  session?: { playMs: number; awayMs: number }
  /** S'arrêter après ce nombre de villes fondées. Par défaut : 0, il reste dans la première ville. */
  towns?: number
  /** Ouvrir les malles et porter des accessoires. Par défaut : oui. */
  trinkets?: boolean
  /** Partie de départ, au lieu d'une partie neuve. */
  start?: GameState
  /** Lois des territoires suivants : il part dès qu'il a `signatures` (GDD §10.7). */
  ballots?: Ballot[]
  signatures?: number
}

export interface TownResult {
  /** Date de la fondation qui termine cette ville, et temps passé dedans (ms). */
  endedAtMs: number
  durationMs: number
  /** Date réelle de la fondation, absences comprises. */
  realEndMs: number
  ingots: number
  /** Niveaux de l'arbre après les achats qui suivent. */
  nodes: Record<string, number>
  /** Niveau du compagnon au départ de cette ville. */
  companionLevel: number
}

export interface Purchase {
  atMs: number
  kind: 'building' | 'equipment'
  id: string
}

export interface SimResult {
  state: GameState
  purchases: Purchase[]
  /** Premier achat de chaque bâtiment (ms) et de chaque niveau d'équipement (« hat.3 »), absent si jamais acheté. */
  firstPurchaseMs: Record<string, number>
  /** Plus longue attente entre deux achats (ms), avec sa date de fin. */
  longestWait: { ms: number; endedAtMs: number }
  /** Premier sauvetage de chaque allié (ms). */
  rescuesMs: Record<string, number>
  rescueCount: number
  /** Tous les sauvetages, dans l'ordre. */
  rescues: { id: string; atMs: number }[]
  /** Villes terminées, dans l'ordre. */
  towns: TownResult[]
  /** Instantanés toutes les 10 minutes. */
  snapshots: { atMs: number; earned: Decimal; production: Decimal; clickIncome: Decimal }[]
  /** Date de libération de chaque allié mythique, et rang de la ville. */
  mythicAlliesMs: Record<string, { atMs: number; town: number }>
  /** Date de chaque signature, territoire par territoire, avec le rang de la ville. */
  signatures: { atMs: number; count: number; town: number }[][]
  leftMs: number[]
  /** Ouverture de chaque gare de la Ligne. */
  stationsMs: Record<string, number>
}

/** Série moyenne : il tire par rafales d'environ 3 tirs par seconde, et la laisse retomber entre deux. */
export const withStreak = (state: GameState, cps: number): GameState => ({ ...state, run: { ...state.run, streak: BALANCE.streakShots * (hasLaw(state, 'quickTrigger') ? 1 : Math.min(1, cps / 3)) } })

/** Bandits en or par tir : avec les Dés pipés, l'un en amène parfois un autre. */
const goldenPerShot = (state: GameState): number => {
  const chance = goldenChance(state)
  return chance / (1 - Math.max(0, trinketValue(state, 'goldenAgain') - chance))
}
/** Ce que chaque tir rapporte en plus en moyenne : bandits en or et dynamite. */
const extraPerShot = (state: GameState): Decimal => goldenGain(state).mul(goldenPerShot(state)).add(hasPower(state, 'chain') ? expectedIncomePerClick(state).mul(goldenPerShot(state) * powerOf(state, 'chain').bandits) : 0).add(dynamiteGain(state).div(CHESTS.dynamiteShots))

/** Un tir sur vingt vaut plusieurs bandits avec l'Arme mythique. */
const volleys = (state: GameState): number => 1 + Math.max(0, mythicValue(state, 'volley') - 1) / MYTHIC.volleyEvery

/** Coups de pouce des alliés mythiques : tir payé deux fois, super critiques, balle de l'Armurier. */
const powersPerShot = (state: GameState, cps: number): number => {
  const c = critChance(state) * critMultiplier(state), critShare = c / (c + 1 - critChance(state))
  return (1 + (hasPower(state, 'twice') ? powerOf(state, 'twice').chance : 0)) *
    (1 + (hasPower(state, 'superCrit') ? (critShare * (powerOf(state, 'superCrit').mult - 1)) / powerOf(state, 'superCrit').every : 0)) *
    (1 + (hasPower(state, 'bullet') ? (powerOf(state, 'bullet').mult - 1) / Math.max(1, (cps * powerOf(state, 'bullet').everyMs) / 1000) : 0))
}

/** Revenu moyen des tirs, bandits en or et dynamite compris. */
export function clickIncomePerSecond(state: GameState, cps: number): Decimal {
  if (!shotsPay(state)) return new Decimal(0)
  return expectedIncomePerClick(state).mul(cps * volleys(state) * powersPerShot(state, cps)).add(extraPerShot(state).mul(cps))
}

/**
 * Crédite les effets moyens de `clicks` tirs (équivalent de N appels à clickBandit) :
 * gains, et compteurs utiles aux succès (tirs, bandits abattus, critiques, niveau max).
 */
function creditClicks(state: GameState, clicks: number, dtMs: number, cps: number): GameState {
  if (clicks <= 0) return state
  const level = banditLevel(state)
  // L'avis de recherche ne vaut que pour quelques bandits : compté à part, bandit par bandit.
  const wanted = state.run.buffs.wanted
  const plain = wanted > 0 ? { ...state, run: { ...state.run, buffs: { ...state.run.buffs, wanted: 0 } } } : state
  const boosted = Math.min(clicks, wanted)
  const amount = expectedIncomePerClick(plain).mul(clicks - boosted).add(expectedIncomePerClick(state).mul(boosted)).mul(volleys(state) * powersPerShot(state, cps)).add(extraPerShot(state).mul(clicks)).mul(shotsPay(state) ? 1 : 0)
  const crits = clicks * critChance(state)
  const perm = state.permanent.stats
  return {
    ...state,
    run: {
      ...state.run,
      dollars: state.run.dollars.add(amount),
      bandit: { ...state.run.bandit, level },
      buffs: { ...state.run.buffs, wanted: wanted - boosted },
      stats: {
        ...state.run.stats,
        earned: state.run.stats.earned.add(amount),
        earnedFromClicks: state.run.stats.earnedFromClicks.add(amount),
        clicks: state.run.stats.clicks + clicks,
        kills: state.run.stats.kills + clicks,
        crits: state.run.stats.crits + crits,
        // Tirs répartis sur tout le pas : la série ne retombe pas pendant ce temps.
        msSinceLastClick: -dtMs,
      },
    },
    layer1: { ...state.layer1, earned: state.layer1.earned.add(amount) },
    permanent: {
      ...state.permanent,
      stats: {
        ...perm,
        totalEarned: perm.totalEarned.add(amount),
        clicks: perm.clicks + clicks,
        kills: perm.kills + clicks,
        crits: perm.crits + crits,
        maxBanditLevel: Math.max(perm.maxBanditLevel, level),
      },
    },
  }
}

/** Revenu moyen des compagnons ($/s) : le tatou, premier arrivé, qu'il garde toute la partie, puis un second avec la gare 2. */
export function companionIncome(state: GameState): Decimal {
  return workingCompanions(state).reduce((sum, def) => sum.add(incomeOf(state, def)), new Decimal(0))
}
function incomeOf(state: GameState, def: CompanionDef): Decimal {
  const chance = critChance(state)
  const sure = def.talent.type === 'critEvery' ? chance + (1 - chance) / def.talent.value : chance
  const pay = def.talent.type === 'critEvery' ? (def.talent.pay ?? 1) : 1
  const boost = (1 + sure * (critMultiplier(state) * pay - 1)) / (1 + chance * (critMultiplier(state) - 1))
  const calm = { ...state, run: { ...state.run, buffs: { ...state.run.buffs, wanted: 0 } } }
  const weight = def.talent.type === 'heavy' || def.talent.type === 'stampede' ? def.talent.value : 1
  return expectedIncomePerClick(calm).mul((weight * boost * 1000) / companionInterval(def, companionLevel(state), false, companionSpeed(state)))
}

function creditCompanion(state: GameState, dtMs: number): GameState {
  const amount = companionIncome(state).mul(dtMs / 1000)
  if (amount.lte(0)) return state
  // La complicité monte aussi, et le rodéo finit toujours par passer.
  for (const def of workingCompanions(state)) {
    const weight = def.talent.type === 'heavy' || def.talent.type === 'stampede' ? def.talent.value : 1
    state = tameCompanion(growBond(state, def.id, (weight * dtMs) / companionInterval(def, companionLevel(state), false, companionSpeed(state))).state, def.id)
  }
  const { run, permanent } = state
  const { companion } = permanent
  const xp = companion.xp + workingCompanions(state).reduce((sum, def) => sum + dtMs / companionInterval(def, companionLevel(state), false, companionSpeed(state)), 0)
  return {
    ...state,
    run: { ...run, dollars: run.dollars.add(amount), stats: { ...run.stats, earned: run.stats.earned.add(amount), earnedFromCompanion: run.stats.earnedFromCompanion.add(amount) } },
    layer1: { ...state.layer1, earned: state.layer1.earned.add(amount) },
    permanent: { ...permanent, companion: { ...companion, xp }, stats: { ...permanent.stats, totalEarned: permanent.stats.totalEarned.add(amount) } },
  }
}

function advance(state: GameState, dtMs: number, cps: number, withAchievements: boolean, events: SimEvents | null): GameState {
  // Les clics d'abord : les bonus temporaires actifs pendant ce pas comptent, puis `tick` les fait expirer.
  const played = tick(creditCompanion(creditClicks(withStreak(state, cps), (cps * dtMs) / 1000, dtMs, cps), dtMs), dtMs)
  const powered = advancePowers(played, dtMs).state
  const next = events ? events.advance(powered, dtMs) : powered
  return withAchievements ? checkAchievements(next, 0).state : next
}

/** Un pas s'arrête à la fin d'un bonus et à l'apparition d'un événement. */
function stepLimit(state: GameState, events: SimEvents | null): number {
  let limit = events ? Math.ceil(events.nextMs(state)) : Infinity
  for (const buff of BUFFS) {
    const left = state.run.buffs[buff.id]
    if (buff.unit === 'time' && left > 0) limit = Math.min(limit, Math.ceil(left))
  }
  if (hasPower(state, 'tune')) limit = Math.min(limit, Math.max(1, Math.ceil(POWER.tune.everyMs - (state.permanent.powers.tune ?? 0))))
  if (state.run.gloryWaitMs > 0) limit = Math.min(limit, Math.ceil(state.run.gloryWaitMs))
  return limit
}

/** Part du temps où il fait nuit, et tirs par seconde à partir desquels il remplit sa série pour l'heure de gloire. */
const NIGHT_SHARE = 5 / 12
const GLORY_CPS = 1

/** Les accessoires qui rapportent le plus, un par un. Ceux qu'il ne sait pas mesurer (Oreiller, As) passent en dernier. */
function dress(state: GameState, cps: number): GameState {
  const { earned, earnedFromEvents } = state.run.stats
  const eventShare = earned.gt(0) ? earnedFromEvents.div(earned).toNumber() : 0.2
  const owned = TRINKETS.filter((def) => state.permanent.trinkets.levels[def.id] > 0)
  const value = (probe: GameState): number => {
    const calm = withStreak(withoutBuffs(probe), cps)
    const glory = trinketValue(probe, 'glory')
    return (
      Math.log(income(calm, cps).div(lanternMultiplier(calm)).max(1e-9).toNumber()) +
      NIGHT_SHARE * trinketValue(probe, 'nightProduction') +
      sideEffects(probe, eventShare) +
      (cps >= GLORY_CPS ? (2 * glory) / (glory + CHESTS.gloryWaitMs / 1000) : 0)
    )
  }
  let next: GameState = { ...state, permanent: { ...state.permanent, trinkets: { ...state.permanent.trinkets, slots: ['', '', ''] } } }
  for (let slot = 0; slot < TRINKET_SLOTS; slot++) {
    let best = next
    let bestValue = -Infinity
    for (const { id } of owned) {
      if (next.permanent.trinkets.slots.includes(id)) continue
      const probe = wearTrinket(next, slot, id)
      const v = value(probe)
      if (v > bestValue) [best, bestValue] = [probe, v]
    }
    next = best
  }
  return next
}

function openAll(state: GameState, cps: number, rng: () => number): GameState {
  if (state.permanent.trinkets.chests < 1) return state
  let next = state
  while (next.permanent.trinkets.chests > 0) next = openChest(next, rng).state
  return dress(next, cps)
}

interface Option {
  kind: 'building' | 'equipment'
  id: string
  /** Coût qui sert à comparer les options (le lot entier), et coût du premier achat. */
  cost: Decimal
  first: Decimal
  /** Gain de revenu ($/s), production et clics compris. */
  gain: Decimal
}

function income(state: GameState, cps: number): Decimal {
  return totalProduction(state).add(clickIncomePerSecond(state, cps)).add(companionIncome(state))
}

/** Part de l'équipement dans les dépenses d'une ville. */
const EQUIPMENT_SHARE = 0.2

/** Effets d'une spécialité que `income` ne voit pas, en logarithme de revenu : événements, duels et remises. */
const sideEffects = (state: GameState, eventShare: number): number =>
  eventShare * (Math.log(eventFrequencyMultiplier(state) * buffDurationMultiplier(state)) + DUEL_SHARE * Math.log(duelGainMultiplier(state))) -
  Math.log(costModifier(state)) -
  EQUIPMENT_SHARE * Math.log(equipmentCostModifier(state))

/** La pièce mythique (ou l'étoile) qui rapporte le plus, parmi celles qu'il peut forger. */
function bestMythic(state: GameState, cps: number): string | undefined {
  const { earned, earnedFromEvents } = state.run.stats
  const eventShare = earned.gt(0) ? earnedFromEvents.div(earned).toNumber() : 0
  const value = (s: GameState) => Math.log(income(withStreak(withoutBuffs(s), cps), cps).max(1e-9).toNumber()) + sideEffects(s, eventShare) - eventShare * Math.log(1 - mythicValue(s, 'eventAgain'))
  return MYTHICS.filter((def) => !forgeLock(state, def.id))
    .map(({ id }) => ({ id, worth: value({ ...state, permanent: { ...state.permanent, mythics: { ...state.permanent.mythics, [id]: state.permanent.mythics[id] + 1 } } }) }))
    .sort((x, y) => y.worth - x.worth)[0]?.id
}

function options(state: GameState, cps: number): Option[] {
  const result: Option[] = []
  const before = income(state, cps)
  const { earned, earnedFromEvents } = state.run.stats
  const eventShare = earned.gt(0) ? earnedFromEvents.div(earned).toNumber() : 0
  const modifier = costModifier(state)
  BUILDINGS.forEach((def, index) => {
    if (buildingVisibility(state, def, index) !== 'revealed') return
    const owned = state.run.buildings[def.id] ?? 0
    if (owned >= buildingLimit(state)) return
    const missing = def.specialty.every - (owned % def.specialty.every)
    for (const amount of missing > 1 && missing <= 5 ? [1, missing] : [1]) {
      const next = { ...state, run: { ...state.run, buildings: { ...state.run.buildings, [def.id]: owned + amount } } }
      const side = amount === missing ? sideEffects(next, eventShare) - sideEffects(state, eventShare) : 0
      result.push({ kind: 'building', id: def.id, cost: buildingCost(def, owned, amount, modifier), first: buildingCost(def, owned, 1, modifier), gain: income(next, cps).sub(before).add(before.mul(side)) })
    }
  })
  // Équipement : la Ceinture vaut ce que les événements ont rapporté dans cette ville ; le Cheval ne sert qu'hors-ligne.
  for (const def of EQUIPMENT) {
    if (equipmentVisibility(state, def) !== 'revealed') continue
    const quote = quoteEquipment(state, def)
    if (quote.nextLevel === null || quote.cost === null) continue
    const after = income({ ...state, run: { ...state.run, equipment: { ...state.run.equipment, [def.id]: quote.nextLevel } } }, cps)
    const more = def.effect.type === 'eventFreqMult' ? before.mul(eventShare * (def.effect.values[quote.nextLevel] / def.effect.values[quote.nextLevel - 1] - 1)) : after.sub(before)
    result.push({ kind: 'equipment', id: def.id, cost: quote.cost, first: quote.cost, gain: more })
  }
  return result
}

const progress = (state: GameState, id: string): number => {
  const { value, threshold } = mythicProgress(state, id)
  return value / threshold
}

export function simulate({ cps, durationMs, maxStepMs = 60_000, achievements = true, allies = true, events: catchRate = 0, seed = 11, session, line = false, expedition = '', towns: maxTowns = 0, trinkets = true, raidDamage, start, ballots = [], signatures: goal = Infinity }: SimOptions): SimResult {
  let state = start ?? createInitialState(0, createRng(42))
  const signatures: SimResult['signatures'] = [[]], leftMs: number[] = []
  let now = 0
  let lastPurchaseMs = 0
  let nextSnapshot = 0
  const purchases: Purchase[] = []
  const firstPurchaseMs: Record<string, number> = {}
  const rescuesMs: Record<string, number> = {}
  const longestWait = { ms: 0, endedAtMs: 0 }
  const snapshots: SimResult['snapshots'] = []
  const towns: TownResult[] = []
  const rng = createRng(7)
  const events = catchRate > 0 ? new SimEvents(catchRate, seed, raidDamage) : null
  let awayMs = 0
  let nextBreakMs = session?.playMs ?? Infinity
  let rescueCount = 0
  const stationsMs: Record<string, number> = {}
  const mythicAlliesMs: SimResult['mythicAlliesMs'] = {}
  const luck = createRng(seed + 100)
  /** Bandits en or abattus depuis la dernière malle, en moyenne. */
  let goldens = 0
  const rescues: SimResult['rescues'] = []

  while (now < durationMs) {
    if (expedition) {
      for (const trip of state.permanent.expeditions.trips) state = welcomeTrip(state, trip.startedAt, now, luck)?.state ?? state
      const { guide, animals } = suggestGroup(state, PLACES_BY_ID[expedition])
      state = startTrip(state, expedition, guide, animals, now)
    }
    const signed = signaturesFor(territoryIngots(state)), seen = signatures.at(-1)!
    if (signed > (seen.at(-1)?.count ?? 0)) seen.push({ atMs: now, count: signed, town: state.layer1.townsFounded + 1 })
    if (leftMs.length < ballots.length && signed >= goal && canLeave(state)) {
      const away = leaveTerritory(state, ballots[leftMs.length], now, rng)
      if (away === state) throw new Error('départ refusé')
      state = away
      leftMs.push(now)
      signatures.push([])
      lastPurchaseMs = now
    }
    if (session && now >= nextBreakMs) {
      state = applyOffline(state, session.awayMs).state
      awayMs += session.awayMs
      nextBreakMs += session.playMs
      lastPurchaseMs = now
    }
    if (allies) {
      state = checkKidnappings(state).state
      for (const { id } of ALLIES.filter((a) => canRescue(state, a.id))) {
        state = resolveRescue(state, id, { type: 'win', reactionMs: 300 })
        rescuesMs[id] ??= now
        rescueCount++
        rescues.push({ id, atMs: now })
      }
    }
    // Allié mythique : il suit le plus avancé, le duel et le mini-jeu finissent toujours par passer.
    if (allies) {
      const current = trackedAlly(state)
      if (!mythicDoneHere(state) && (!current || isMythicAlly(state, current))) {
        // Un nouvel allié mythique d'abord ; ensuite, l'étoile la plus proche.
        const able = ALLIES.map((a) => a.id).filter((id) => canTrack(state, id)), fresh = able.filter((id) => !isMythicAlly(state, id))
        const next = (fresh.length ? fresh : able).sort((a, b) => progress(state, b) - progress(state, a))[0]
        if (next) state = trackAlly(state, next)
      }
      if (canGrandDuel(state)) {
        const id = state.permanent.trackedAlly
        state = freeAlly(resolveGrandDuel(state, { type: 'win', reactionMs: 300 }), id)
        mythicAlliesMs[id] ??= { atMs: now, town: towns.length + 1 }
      }
    }
    if (maxTowns > 0) {
      const gain = ingotGain(state)
      if (gain.gte(10) && gain.gte(state.layer1.ingotsEarned)) {
        // Ses derniers dollars seraient perdus : il les verse dans la Forge.
        state = payForge(state, 1)
        const last = state
        state = checkCompanions(foundTown(state, now, rng), 1).state
        const site = currentStation(state)
        if (line && site) state = deposit(state, site.id, 'ingots', 1)
        state = spendIngots(state, last, cps)
        if (achievements) state = checkAchievements(state, 0).state
        towns.push({
          endedAtMs: now,
          durationMs: now - (towns.at(-1)?.endedAtMs ?? 0),
          realEndMs: now + awayMs,
          ingots: gain.toNumber(),
          nodes: state.layer1.nodes,
          companionLevel: companionLevel(last),
        })
        lastPurchaseMs = now
        if (towns.length >= maxTowns) break
      }
    }
    if (trinkets) {
      if (goldens * CHESTS.goldenChance >= 1) {
        state = addChests(state, Math.floor(goldens * CHESTS.goldenChance))
        goldens %= 1 / CHESTS.goldenChance
      }
      state = openAll(state, cps, luck)
      if (cps >= GLORY_CPS && gloryReady({ ...state, run: { ...state.run, streak: BALANCE.streakShots } })) state = { ...startGlory({ ...state, run: { ...state.run, streak: BALANCE.streakShots } }) }
    }
    const currentIncome = income(state, cps)
    const site = currentStation(state)
    /** Ce qu'il lui reste à verser quand il finit de payer une gare ou la Forge : d'ici là, il n'achète rien d'autre. */
    let owed = new Decimal(0)
    if (line && isLineOpen(state) && site) {
      if (state.run.dollars.add(currentIncome.mul(1_200)).gte(missing(state, site.id, 'dollars'))) {
        state = deposit(state, site.id, 'dollars', 1)
        owed = missing(state, site.id, 'dollars')
      }
      if (canFaceLegend(state, site.id)) {
        state = resolveLegend(state, site.id, { type: 'win', reactionMs: 500 }, Math.max(1, now))
        stationsMs[site.id] = now
      }
    }
    // La Forge, après la gare : quand la fin tombe dans les vingt minutes, il finit de payer ; puis il prend la pièce qui rapporte le plus.
    if (owed.lte(0) && forgeOpen(state) && !forgeReady(state) && state.run.dollars.add(currentIncome.mul(1_200)).gte(forgeMissing(state))) {
      state = payForge(state, 1)
      owed = forgeMissing(state)
    }
    if (forgeReady(state)) {
      const id = bestMythic(state, cps)
      if (id) {
        state = forgeMythic(state, id)
        firstPurchaseMs[`${id}.mythic.${state.permanent.mythics[id]}`] ??= now
      }
    }
    if (now >= nextSnapshot) {
      snapshots.push({
        atMs: now,
        earned: state.run.stats.earned,
        production: totalProduction(state),
        clickIncome: clickIncomePerSecond(state, cps),
      })
      nextSnapshot += 600_000
    }

    // Meilleure option : temps d'attente + temps d'amortissement.
    let best: { option: Option; waitS: number } | null = null
    let bestScore = Infinity
    for (const option of options(withStreak(withoutBuffs(state), cps), cps)) {
      if (option.gain.lte(0)) continue
      const waitFor = (cost: Decimal) => Math.max(0, cost.sub(state.run.dollars).div(currentIncome).toNumber())
      const waitS = waitFor(option.first)
      const score = waitFor(option.cost) + option.cost.div(option.gain).toNumber()
      if (score < bestScore) {
        bestScore = score
        best = { option, waitS }
      }
    }
    if (!best) break

    if (owed.lte(0) && best.waitS <= 0) {
      const { kind, id } = best.option
      state = kind === 'building' ? buyBuilding(state, id, 1) : buyEquipment(state, id)
      if (achievements) state = checkAchievements(state, 0).state
      purchases.push({ atMs: now, kind, id })
      if (kind === 'building') firstPurchaseMs[id] ??= now
      else firstPurchaseMs[`${id}.${state.run.equipment[id]}`] ??= now
      const wait = now - lastPurchaseMs
      if (wait > longestWait.ms) Object.assign(longestWait, { ms: wait, endedAtMs: now })
      lastPurchaseMs = now
      continue
    }

    // Attendre jusqu'à l'achat (arrondi à la milliseconde supérieure), au plus maxStepMs.
    const step = Math.min(Math.ceil((owed.gt(0) ? owed.div(currentIncome).toNumber() : best.waitS) * 1000) + 1, maxStepMs, durationMs - now, nextBreakMs - now, stepLimit(state, events))
    goldens += (cps * step * goldenPerShot(state)) / 1000
    state = advance(state, step, cps, achievements, events)
    now += step
  }

  return { state, purchases, firstPurchaseMs, longestWait, rescuesMs, rescueCount, rescues, towns, snapshots, stationsMs, mythicAlliesMs, signatures, leftMs }
}
