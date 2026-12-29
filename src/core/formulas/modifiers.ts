import { ALLIES, ALLY_MAX_LEVEL, type AllyDef } from '../../content/allies'
import { BALANCE } from '../../content/balance'
import { BUILDINGS, type BuildingDef, type SpecialtyType } from '../../content/buildings'
import { COMPANION, companionAt, type CompanionDef } from '../../content/companions'
import { EQUIPMENT, EQUIPMENT_MAX_LEVEL, type EquipmentSlotDef } from '../../content/equipment'
import { BUFFS } from '../../content/events'
import { MYTHICS, type MythicDef, type MythicEffect } from '../../content/mythic'
import { MYTHIC_ALLIES, MYTHIC_STAGE, powersAt, STAR, type AllyPower, type Powers } from '../../content/mythicAllies'
import { STATIONS } from '../../content/line'
import { PRESTIGE_NODES, PRESTIGE_NODES_BY_ID, type NodeEffectType } from '../../content/prestigeNodes'
import { TRINKET_MAX_LEVEL, TRINKETS_BY_ID, type TrinketDef, type TrinketEffectType } from '../../content/trinkets'
import { isNightAt } from '../../content/daylight'
import { wallBountyMultiplier, wallProductionMultiplier } from '../engine/wall'
import type { GameState } from '../state/types'
import { LAW } from '../../content/laws'
import { hasLaw, harshen, townsEver } from './territory'

/**
 * Point unique d'agrégation des modificateurs (GDD §15.3).
 * Équipement, succès, alliés, bonus temporaires et arbre de prestige.
 */

/** Retient le résultat d'un calcul tant que l'état ne change pas : l'interface le redemande des dizaines de fois par image. */
export function perState<T>(compute: (state: GameState) => T): (state: GameState) => T {
  const known = new WeakMap<GameState, { value: T }>()
  return (state) => {
    let entry = known.get(state)
    if (!entry) known.set(state, (entry = { value: compute(state) }))
    return entry.value
  }
}

export function nodeLevel(state: GameState, nodeId: string): number {
  const level = state.layer1.nodes[nodeId] ?? 0
  return Math.max(0, Math.min(PRESTIGE_NODES_BY_ID[nodeId]?.maxLevel ?? 0, Math.floor(level)))
}

/** Effets de l'arbre rangés par type : ces calculs tournent plusieurs fois par image. */
const NODE_EFFECTS = new Map<NodeEffectType, { id: string; value: number }[]>()
for (const { id, effects } of PRESTIGE_NODES) for (const { type, value } of effects) NODE_EFFECTS.set(type, [...(NODE_EFFECTS.get(type) ?? []), { id, value }])

/** Effets de l'arbre qui se multiplient d'un niveau à l'autre : valeur^niveau. */
function multiplyNodes(state: GameState, type: NodeEffectType): number {
  let result = 1
  for (const { id, value } of NODE_EFFECTS.get(type) ?? []) result *= value ** nodeLevel(state, id)
  return result
}

/** Effets de l'arbre qui s'additionnent : valeur × niveau. */
function sumNodes(state: GameState, type: NodeEffectType): number {
  let result = 0
  for (const { id, value } of NODE_EFFECTS.get(type) ?? []) result += value * nodeLevel(state, id)
  return result
}

const SPECIALISTS = Object.fromEntries(BUILDINGS.map((def) => [def.specialty.type, def])) as Record<SpecialtyType, BuildingDef>
/** Niveau de la spécialité d'un bâtiment avec `count` exemplaires (GDD §4.6). */
export const specialtyLevel = ({ specialty }: BuildingDef, count: number): number => Math.floor(count / specialty.every)
/** Effet cumulé d'une spécialité au niveau `level` : remise totale, ou somme. */
export const specialtyValue = ({ specialty: { type, value } }: BuildingDef, level: number): number =>
  type === 'buildingCost' || type === 'equipmentCost' ? 1 - (1 - value) ** level : value * level
function specialty(state: GameState, type: SpecialtyType): number {
  const def = SPECIALISTS[type]
  return specialtyValue(def, specialtyLevel(def, state.run.buildings[def.id] ?? 0))
}

/** Effet d'un accessoire à un niveau donné. */
export const trinketEffect = ({ range: [low, high] }: TrinketDef, level: number): number => low + ((high - low) * (level - 1)) / (TRINKET_MAX_LEVEL - 1)
/** Effet de l'accessoire porté qui agit sur `type` ; 0 si aucun (GDD §5.9). */
export function trinketValue(state: GameState, type: TrinketEffectType): number {
  const { slots, levels } = state.permanent.trinkets
  for (const id of slots) {
    const def = TRINKETS_BY_ID[id]
    if (def?.effect === type) return trinketEffect(def, Math.max(1, Math.min(TRINKET_MAX_LEVEL, levels[id] ?? 1)))
  }
  return 0
}
/** Pièce mythique d'un emplacement : 0, 1, puis une étoile par niveau (GDD §5.10). */
export const mythicLevel = (state: GameState, id: string): number => Math.max(0, Math.floor(state.permanent.mythics[id] ?? 0))
/** Rang du dessin d'un emplacement : son niveau, ou 6 pour la pièce mythique. */
export const gearLook = (state: GameState, id: string): number => (mythicLevel(state, id) > 0 ? EQUIPMENT_MAX_LEVEL + 1 : equipmentLevel(state, id))
/** Effet d'une pièce à un niveau donné ; `stars` : ce que font ses étoiles, quand c'est autre chose. */
export function mythicEffect({ effect, value, star, starEffect }: MythicDef, level: number, type: MythicEffect = effect): number {
  if (level < 1) return 0
  if (type === starEffect) return star * (level - 1)
  if (starEffect) return value
  return effect === 'eventAgain' ? 1 - (1 - value) * (1 - star) ** (level - 1) : value + star * (level - 1)
}
/** Somme d'un effet mythique ; 0 sans la pièce. */
export function mythicValue(state: GameState, type: MythicEffect): number {
  let result = 0
  for (const def of MYTHICS) if (def.effect === type || def.starEffect === type) result += mythicEffect(def, mythicLevel(state, def.id), type)
  return result
}
/** Veste et Pantalon mythiques se multiplient. */
const mythicProduction = (state: GameState): number => MYTHICS.reduce((all, def) => (def.effect === 'prodMult' ? all * (1 + mythicEffect(def, mythicLevel(state, def.id))) : all), 1)
/** Ce que paie un coup critique (Foulard mythique). */
export const critMultiplier = (state: GameState): number => BALANCE.critMultiplier * (1 + mythicValue(state, 'critPay'))

/** Fait-il nuit ? Toujours sous « Couvre-feu ». `shiftMs` : décalage du debug. */
export const isDark = (state: GameState, shiftMs = 0): boolean => hasLaw(state, 'curfew') || isNightAt(state.permanent.stats.playTimeMs + shiftMs)
/** Lanterne et Cadran solaire : production en plus la nuit ou le jour, jeu ouvert. */
export const lanternMultiplier = (state: GameState): number => {
  const [night, day] = [trinketValue(state, 'nightProduction'), trinketValue(state, 'dayProduction')]
  return night > 0 || day > 0 ? 1 + (isDark(state) ? night : day) : 1
}

/** Coût des bâtiments (E2, Chemin de fer, Plume, castor) et de l'équipement (Magasin général). */
export const costModifier = (state: GameState): number => multiplyNodes(state, 'costMult') * (1 - specialty(state, 'buildingCost')) * (1 - trinketValue(state, 'buildingCost')) * companionMult(state, 'buildingCost') * (hasLaw(state, 'smallTowns') ? LAW.smallTowns.cost : 1)
export const equipmentCostModifier = (state: GameState): number => 1 - specialty(state, 'equipmentCost')
/** Vitesse du compagnon (Ranch, Harmonica). */
export const companionSpeed = (state: GameState): number => (1 + specialty(state, 'companionSpeed')) * (1 + trinketValue(state, 'companionSpeed'))
/** Durée à l'écran des événements et durée des bonus (Q5). */
export const eventDurationMultiplier = (state: GameState): number => multiplyNodes(state, 'eventDurationMult')
/** Gare ouverte sur la Ligne du Pacifique (GDD §10.8). */
export const isBuilt = (state: GameState, station: string): boolean => (state.permanent.line[station]?.builtAt ?? 0) > 0

/** Combien de compagnons peuvent travailler ensemble. */
export const companionSlots = (state: GameState): 1 | 2 => (isBuilt(state, COMPANION.secondStation) ? 2 : 1)
/** Parti en expédition (GDD §10.10) : ni au travail, ni au rodéo. */
export const isAway = (state: GameState, id: string): boolean => state.permanent.expeditions.trips.some((trip) => trip.animals.includes(id))
/** 0 : ordinaire ; 1 : mythique ; ensuite, une étoile par étape. */
export const companionStage = (state: GameState, id: string): number => state.permanent.companion.mythic[id] ?? 0
/** Les compagnons au travail, le plus ancien puis le second, avec le talent de leur étape. */
export function workingCompanions(state: GameState): CompanionDef[] {
  const { active, second } = state.permanent.companion
  return [active, companionSlots(state) > 1 ? second.id : ''].map((id) => companionAt(id, companionStage(state, id))).filter((def) => def !== undefined)
}
const talents = (state: GameState) => workingCompanions(state).map((def) => def.talent)
export const hasTalent = (state: GameState, type: CompanionDef['talent']['type']): boolean => talents(state).some((talent) => talent.type === type)

export function companionMult(state: GameState, type: 'catchTumbleweeds' | 'buffDurationMult' | 'eventFreqMult' | 'shotMult' | 'buildingCost'): number {
  return talents(state).reduce((all, talent) => (talent.type === type ? all * talent.value : all), 1)
}
/** Gain de tous les tirs, prime et part de production (vautour, Chapeau mythique). */
export const shotMultiplier = (state: GameState): number => companionMult(state, 'shotMult') * (1 + mythicValue(state, 'shotMult')) * (hasLaw(state, 'quickTrigger') ? LAW.quickTrigger.shots : 1)
/** Temps laissé en plus par tous les adversaires de duel (moufette, Miroir, Santiags mythiques), en ms. */
function duelSlow(state: GameState): number {
  return talents(state).reduce((all, talent) => (talent.type === 'duelSlow' ? all + talent.value : all), trinketValue(state, 'duelSlow') + mythicValue(state, 'duelSlow'))
}
/** Durée des bonus : Q5, le Saloon, la Montre et l'opossum (qui ne change pas le temps à l'écran). */
export const buffDurationMultiplier = (state: GameState): number => eventDurationMultiplier(state) * companionMult(state, 'buffDurationMult') * (1 + specialty(state, 'buffDuration')) * (1 + trinketValue(state, 'buffDuration'))
/** Butin du train (Fabrique de dynamite). */
export const heistGainMultiplier = (state: GameState): number => 1 + specialty(state, 'heistGain')
/** Part de lingots en plus à chaque ville fondée (Routes, Greta mythique). */
export const ingotGainBonus = (state: GameState): number => specialty(state, 'ingotGain') + (hasPower(state, 'toll') ? powerOf(state, 'toll').ingots : 0)
/** Gains des duels contre les chefs de gang (P3, Bureau du shérif, étoiles des Santiags). */
export const duelGainMultiplier = (state: GameState): number => multiplyNodes(state, 'duelGainMult') * (1 + specialty(state, 'duelGain')) * (1 + mythicValue(state, 'duelGain')) * (hasLaw(state, 'duelLaw') ? LAW.duelLaw.gain : 1)
/** Temps de réaction laissé en plus par les chefs de gang (P3) et les ravisseurs (Q3), moufette comprise, en ms. */
export const bossReactionBonus = (state: GameState): number => sumNodes(state, 'bossReactionAdd') + duelSlow(state) + powerOf(state, 'forgiven').slowMs
export const rescueReactionBonus = (state: GameState): number => sumNodes(state, 'rescueReactionAdd') + duelSlow(state) + powerOf(state, 'forgiven').slowMs
/** Bandits en or : chance (P2, Orpailleur, Dent en or) et secondes de production en plus (P1, P4). */
export const goldenChanceMultiplier = (state: GameState): number => multiplyNodes(state, 'goldenChanceMult') * (1 + specialty(state, 'goldenChance')) * (1 + trinketValue(state, 'goldenChance')) * (hasLaw(state, 'curfew') ? LAW.curfew.golden : 1)
export const goldenSecondsBonus = (state: GameState): number => sumNodes(state, 'goldenSecondsAdd')
/** Part de la production en plus à chaque tir (G3, Pompes funèbres, Cure-dents). */
export const shotShareBonus = (state: GameState): number => sumNodes(state, 'shotShareAdd') + specialty(state, 'shotShare') + trinketValue(state, 'shotShare')
/** Production en plus quand la série est pleine (G2, G4, Mine d'or, Éperons), et répit avant qu'elle redescende (G5). */
export const streakMax = (state: GameState): number => BALANCE.streakBonus + sumNodes(state, 'streakMaxAdd') + specialty(state, 'streak') + trinketValue(state, 'streak')
export const streakGrace = (state: GameState): number => (hasLaw(state, 'quickTrigger') ? Infinity : BALANCE.streakGraceMs + sumNodes(state, 'streakGraceAdd'))
export const streakMultiplier = (state: GameState): number => 1 + (streakMax(state) * Math.min(state.run.streak, BALANCE.streakShots)) / BALANCE.streakShots
/** Plafond de critique : 75 %, 85 % avec G5. */
export const critCap = (state: GameState): number => BALANCE.critCap + sumNodes(state, 'critCapAdd')

export function equipmentLevel(state: GameState, slotId: string): number {
  const level = state.run.equipment[slotId] ?? 0
  return Math.max(0, Math.min(EQUIPMENT_MAX_LEVEL, Math.floor(level)))
}

/** Valeur d'effet d'un emplacement à un niveau donné (multiplicateur ou ajout). */
export function equipmentValue(def: EquipmentSlotDef, level: number): number {
  const effect = def.effect
  return effect.type === 'offline' ? effect.rate[level] : effect.values[level]
}

function multiplyEquipment(state: GameState, type: 'fameMult' | 'prodMult' | 'eventFreqMult'): number {
  let result = 1
  for (const def of EQUIPMENT) {
    if (def.effect.type === type) result *= def.effect.values[equipmentLevel(state, def.id)]
  }
  return result
}

export function allyLevel(state: GameState, allyId: string): number {
  const level = state.permanent.allies[allyId]?.level ?? 0
  return Math.max(0, Math.min(ALLY_MAX_LEVEL, Math.floor(level)))
}

const POWER_OWNERS = Object.fromEntries(Object.entries(MYTHIC_ALLIES).map(([id, { power }]) => [power, id])) as Record<AllyPower, string>
export const isMythicAlly = (state: GameState, allyId: string): boolean => state.permanent.allies[allyId]?.mythic === MYTHIC_STAGE.free
/** L'allié qui a ce pouvoir est-il mythique ? (GDD §6.8) */
export const hasPower = (state: GameState, power: AllyPower): boolean => isMythicAlly(state, POWER_OWNERS[power])
/** Étoiles d'un allié mythique, et celles de tous. */
export const allyStars = (state: GameState, allyId: string): number => (isMythicAlly(state, allyId) ? (state.permanent.allies[allyId]?.stars ?? 0) : 0)
export const totalStars = (state: GameState): number => ALLIES.reduce((sum, { id }) => sum + allyStars(state, id), 0)
/** Réglages d'un pouvoir, étoiles comprises ; à lire seulement si `hasPower`. */
export const powerOf = <P extends AllyPower>(state: GameState, power: P): Powers[P] => powersAt(allyStars(state, POWER_OWNERS[power]))[power]

function multiplyAllies(state: GameState, type: Exclude<AllyDef['effect']['type'], 'buildingMult' | 'critAdd'>): number {
  let result = 1
  for (const def of ALLIES) if (def.effect.type === type) result *= def.effect.values[allyLevel(state, def.id)]
  return result
}

/** Multiplicateur propre à un bâtiment : son allié (GDD §6.4). */
export function buildingAllyMultiplier(state: GameState, buildingId: string): number {
  for (const def of ALLIES) {
    if (def.effect.type === 'buildingMult' && def.effect.buildingId === buildingId) {
      return def.effect.values[allyLevel(state, def.id)]
    }
  }
  return 1
}

/** Les bonus de types différents se multiplient ; deux bonus identiques se rallongent (GDD §7). */
function multiplyBuffs(state: GameState, type: 'prodMult' | 'bountyMult'): number {
  let result = 1
  for (const buff of BUFFS) if (state.run.buffs[buff.id] > 0 && buff.effect.type === type) result *= buff.effect.value
  return result
}

/** « Gâchette folle » : 100 % de critiques, au-delà du plafond. */
export function alwaysCrit(state: GameState): boolean {
  return BUFFS.some((buff) => buff.effect.type === 'alwaysCrit' && state.run.buffs[buff.id] > 0)
}

/** Multiplicateur de prime : Chasseur de primes × avis de recherche × nœuds × mur des primes. */
export function bountyModifier(state: GameState): number {
  return harshen(state, multiplyAllies(state, 'bountyMult') * wallBountyMultiplier(state)) * multiplyBuffs(state, 'bountyMult') * multiplyNodes(state, 'bountyMult') * shotMultiplier(state)
}

/** Renommée : Chapeau × Revolver × Armurier × nœuds. Elle multiplie la prime et attire de plus gros bandits. */
export function fameMultiplier(state: GameState): number {
  return multiplyEquipment(state, 'fameMult') * multiplyAllies(state, 'fameMult') * multiplyNodes(state, 'fameMult')
}

/** Bonus des succès : 1 + 1 % par succès obtenu (GDD §8.1, additif). */
export function achievementMultiplier(state: GameState): number {
  return 1 + BALANCE.achievementProdBonus * Object.keys(state.permanent.achievements).length
}

/** Gares ouvertes de la Ligne du Pacifique (GDD §10.8). */
export function lineProductionMultiplier(state: GameState): number {
  let result = 1
  for (const { id, prodMult } of STATIONS) if (isBuilt(state, id)) result *= prodMult
  return result
}

/** Dolly mythique : les villes d'avant envoient leur part. */
const oldTowns = (state: GameState): number => (hasPower(state, 'oldTowns') ? 1 + powerOf(state, 'oldTowns').perTown * townsEver(state) : 1)

/** Lois qui touchent toute la production (GDD §10.7). */
const lawProduction = (state: GameState): number => (hasLaw(state, 'cleanHands') ? LAW.cleanHands.production : 1) * (hasLaw(state, 'quickTrigger') ? LAW.quickTrigger.production : 1)
/** « Monopole » : le bâtiment choisi, et tous les autres. */
export const monopolyMultiplier = (state: GameState, buildingId: string): number => (!hasLaw(state, 'monopoly') ? 1 : state.layer1.monopoly === buildingId ? LAW.monopoly.chosen : LAW.monopoly.others)

/** Bonus gardés en changeant de territoire : succès × Maire × mur des primes × gares × Gourde × Lanterne × pièces mythiques × Dolly × étoiles des alliés. */
export const keptProduction = (state: GameState): number =>
  achievementMultiplier(state) *
  multiplyAllies(state, 'prodMult') *
  wallProductionMultiplier(state) *
  lineProductionMultiplier(state) *
  (1 + trinketValue(state, 'production')) *
  lanternMultiplier(state) *
  mythicProduction(state) *
  oldTowns(state) *
  (1 + STAR.production * totalStars(state))

/** Multiplicateur de production globale : Veste × Pantalon × bonus temporaires × nœuds × série × Télégraphe × lois × bonus gardés, réduits par la rudesse du territoire. */
export const productionMultiplier = perState((state: GameState): number => (
    multiplyEquipment(state, 'prodMult') *
    multiplyBuffs(state, 'prodMult') *
    multiplyNodes(state, 'prodMult') *
    streakMultiplier(state) *
    (1 + specialty(state, 'production')) *
    lawProduction(state) *
    harshen(state, keptProduction(state))
))

/** Multiplicateur de fréquence des événements : Ceinture × nœuds × girafe × Relais × Cloche. */
export function eventFrequencyMultiplier(state: GameState): number {
  return multiplyEquipment(state, 'eventFreqMult') * multiplyNodes(state, 'eventFreqMult') * companionMult(state, 'eventFreqMult') * (1 + specialty(state, 'eventFreq')) * (1 + trinketValue(state, 'eventFreq'))
}

/** Bonus de critique additif : Foulard + Santiags + Tireuse d'élite + nœuds + Fer à cheval. */
export function critBonus(state: GameState): number {
  let result = sumNodes(state, 'critAdd') + trinketValue(state, 'crit')
  for (const def of EQUIPMENT) {
    if (def.effect.type === 'critAdd') result += def.effect.values[equipmentLevel(state, def.id)]
  }
  for (const def of ALLIES) {
    if (def.effect.type === 'critAdd') result += def.effect.values[allyLevel(state, def.id)]
  }
  return result
}

/** Plafond et taux des gains hors-ligne : Cheval (mythique compris) + nœuds + Banque + Oreiller (taux limité à 100 %). */
export function offlineSettings(state: GameState): { capHours: number; rate: number } {
  const horse = EQUIPMENT.find((d) => d.effect.type === 'offline')
  const vault = specialty(state, 'offlineCap') + trinketValue(state, 'offlineCap') + mythicValue(state, 'offlineCap')
  if (!horse || horse.effect.type !== 'offline') return { capHours: 8, rate: 0.5 }
  const level = equipmentLevel(state, horse.id)
  return {
    capHours: horse.effect.capHours[level] + sumNodes(state, 'offlineCapAdd') + vault,
    rate: Math.min(1, horse.effect.rate[level] + sumNodes(state, 'offlineRateAdd')) * (hasLaw(state, 'curfew') ? LAW.curfew.offline : 1),
  }
}
