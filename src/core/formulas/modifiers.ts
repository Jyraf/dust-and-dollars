import { ALLIES, ALLY_MAX_LEVEL, type AllyDef } from '../../content/allies'
import { BALANCE } from '../../content/balance'
import { BUILDINGS, type BuildingDef, type SpecialtyType } from '../../content/buildings'
import { COMPANION, COMPANIONS_BY_ID, type CompanionDef } from '../../content/companions'
import { EQUIPMENT, EQUIPMENT_MAX_LEVEL, type EquipmentSlotDef } from '../../content/equipment'
import { BUFFS } from '../../content/events'
import { STATIONS } from '../../content/line'
import { PRESTIGE_NODES, PRESTIGE_NODES_BY_ID, type NodeEffectType } from '../../content/prestigeNodes'
import { TRINKET_MAX_LEVEL, TRINKETS_BY_ID, type TrinketDef, type TrinketEffectType } from '../../content/trinkets'
import { isNightAt } from '../../content/daylight'
import { wallBountyMultiplier, wallProductionMultiplier } from '../engine/wall'
import type { GameState } from '../state/types'

/**
 * Point unique d'agrégation des modificateurs (GDD §15.3).
 * Équipement, succès, alliés, bonus temporaires et arbre de prestige.
 */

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
/** Lanterne : production en plus la nuit, jeu ouvert. */
export const lanternMultiplier = (state: GameState): number => {
  const bonus = trinketValue(state, 'nightProduction')
  return bonus > 0 && isNightAt(state.permanent.stats.playTimeMs) ? 1 + bonus : 1
}

/** Coût des bâtiments (E2, Chemin de fer) et de l'équipement (Magasin général). */
export const costModifier = (state: GameState): number => multiplyNodes(state, 'costMult') * (1 - specialty(state, 'buildingCost'))
export const equipmentCostModifier = (state: GameState): number => 1 - specialty(state, 'equipmentCost')
/** Vitesse du compagnon (Ranch, Harmonica). */
export const companionSpeed = (state: GameState): number => (1 + specialty(state, 'companionSpeed')) * (1 + trinketValue(state, 'companionSpeed'))
/** Durée à l'écran des événements et durée des bonus (Q5). */
export const eventDurationMultiplier = (state: GameState): number => multiplyNodes(state, 'eventDurationMult')
/** Gare ouverte sur la Ligne du Pacifique (GDD §10.8). */
export const isBuilt = (state: GameState, station: string): boolean => (state.permanent.line[station]?.builtAt ?? 0) > 0

/** Combien de compagnons peuvent travailler ensemble. */
export const companionSlots = (state: GameState): 1 | 2 => (isBuilt(state, COMPANION.secondStation) ? 2 : 1)
/** Les compagnons au travail : le plus ancien, puis le second. */
export function workingCompanions(state: GameState): CompanionDef[] {
  const { active, second } = state.permanent.companion
  return [active, companionSlots(state) > 1 ? second.id : ''].map((id) => COMPANIONS_BY_ID[id]).filter((def) => def !== undefined)
}
const talents = (state: GameState) => workingCompanions(state).map((def) => def.talent)
export const hasTalent = (state: GameState, type: CompanionDef['talent']['type']): boolean => talents(state).some((talent) => talent.type === type)

function companionMult(state: GameState, type: 'buffDurationMult' | 'eventFreqMult' | 'shotMult'): number {
  return talents(state).reduce((all, talent) => (talent.type === type ? all * talent.value : all), 1)
}
/** Gain de tous les tirs, prime et part de production (vautour). */
export const shotMultiplier = (state: GameState): number => companionMult(state, 'shotMult')
/** Temps laissé en plus par tous les adversaires de duel (moufette), en ms. */
function duelSlow(state: GameState): number {
  return talents(state).reduce((all, talent) => (talent.type === 'duelSlow' ? all + talent.value : all), 0)
}
/** Durée des bonus : Q5, le Saloon, la Montre et l'opossum (qui ne change pas le temps à l'écran). */
export const buffDurationMultiplier = (state: GameState): number => eventDurationMultiplier(state) * companionMult(state, 'buffDurationMult') * (1 + specialty(state, 'buffDuration')) * (1 + trinketValue(state, 'buffDuration'))
/** Gains des duels contre les chefs de gang (P3, Bureau du shérif). */
export const duelGainMultiplier = (state: GameState): number => multiplyNodes(state, 'duelGainMult') * (1 + specialty(state, 'duelGain'))
/** Temps de réaction laissé en plus par les chefs de gang (P3) et les ravisseurs (Q3), moufette comprise, en ms. */
export const bossReactionBonus = (state: GameState): number => sumNodes(state, 'bossReactionAdd') + duelSlow(state)
export const rescueReactionBonus = (state: GameState): number => sumNodes(state, 'rescueReactionAdd') + duelSlow(state)
/** Bandits en or : chance (P2, Orpailleur, Dent en or) et secondes de production en plus (P1, P4). */
export const goldenChanceMultiplier = (state: GameState): number => multiplyNodes(state, 'goldenChanceMult') * (1 + specialty(state, 'goldenChance')) * (1 + trinketValue(state, 'goldenChance'))
export const goldenSecondsBonus = (state: GameState): number => sumNodes(state, 'goldenSecondsAdd')
/** Part de la production en plus à chaque tir (G3, Pompes funèbres, Cure-dents). */
export const shotShareBonus = (state: GameState): number => sumNodes(state, 'shotShareAdd') + specialty(state, 'shotShare') + trinketValue(state, 'shotShare')
/** Production en plus quand la série est pleine (G2, G4, Mine d'or), et répit avant qu'elle redescende (G5). */
export const streakMax = (state: GameState): number => BALANCE.streakBonus + sumNodes(state, 'streakMaxAdd') + specialty(state, 'streak')
export const streakGrace = (state: GameState): number => BALANCE.streakGraceMs + sumNodes(state, 'streakGraceAdd')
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
  return multiplyAllies(state, 'bountyMult') * multiplyBuffs(state, 'bountyMult') * multiplyNodes(state, 'bountyMult') * wallBountyMultiplier(state) * shotMultiplier(state)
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

/** Multiplicateur de production globale : Veste × Pantalon × succès × Maire × bonus temporaires × nœuds × série × mur des primes × gares × Télégraphe × Gourde × Lanterne. */
export function productionMultiplier(state: GameState): number {
  return (
    multiplyEquipment(state, 'prodMult') *
    achievementMultiplier(state) *
    multiplyAllies(state, 'prodMult') *
    multiplyBuffs(state, 'prodMult') *
    multiplyNodes(state, 'prodMult') *
    streakMultiplier(state) *
    wallProductionMultiplier(state) *
    lineProductionMultiplier(state) *
    (1 + specialty(state, 'production')) *
    (1 + trinketValue(state, 'production')) *
    lanternMultiplier(state)
  )
}

/** Multiplicateur de fréquence des événements : Ceinture × nœuds × girafe × Relais. */
export function eventFrequencyMultiplier(state: GameState): number {
  return multiplyEquipment(state, 'eventFreqMult') * multiplyNodes(state, 'eventFreqMult') * companionMult(state, 'eventFreqMult') * (1 + specialty(state, 'eventFreq'))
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

/** Plafond et taux des gains hors-ligne : Cheval + nœuds + Banque + Oreiller (taux limité à 100 %). */
export function offlineSettings(state: GameState): { capHours: number; rate: number } {
  const horse = EQUIPMENT.find((d) => d.effect.type === 'offline')
  const vault = specialty(state, 'offlineCap') + trinketValue(state, 'offlineCap')
  if (!horse || horse.effect.type !== 'offline') return { capHours: 8, rate: 0.5 }
  const level = equipmentLevel(state, horse.id)
  return {
    capHours: horse.effect.capHours[level] + sumNodes(state, 'offlineCapAdd') + vault,
    rate: Math.min(1, horse.effect.rate[level] + sumNodes(state, 'offlineRateAdd')),
  }
}
