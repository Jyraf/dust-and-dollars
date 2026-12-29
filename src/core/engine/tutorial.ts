import { townsEver } from '../formulas/territory'
import { ALLIES } from '../../content/allies'
import { ingotGain } from '../formulas/prestige'
import type { GameState } from '../state/types'
import { rescueReady } from './allies'

/**
 * Mini-tuto (GDD §14.8) : une bulle à la fois, jamais bloquante. Une étape se valide en faisant l'action,
 * ou avec son bouton. Les deux dernières n'apparaissent que le moment venu.
 */
export type TutorialTarget = 'bandit' | 'building' | 'equipment' | 'allies' | 'prestige'

export interface TutorialStep {
  /** Textes : `tutorial.steps.${id}.title` et `.text`. */
  id: string
  /** Ce que la bulle montre du doigt. */
  target?: TutorialTarget
  /** Conseil à lire, validé par un bouton (sinon, l'étape attend l'action). */
  info?: boolean
  /** Action faite, ou joueur assez avancé pour ne plus en avoir besoin. */
  done: (state: GameState) => boolean
  /** Conseil tardif : attend ce moment. */
  when?: (state: GameState) => boolean
}

const total = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)
const moved = (state: GameState) => townsEver(state) > 0
const bought = (state: GameState, n: number) => state.permanent.stats.buildingsBought >= n

export const TUTORIAL: readonly TutorialStep[] = [
  { id: 'shoot', target: 'bandit', done: (s) => s.permanent.stats.kills > 0 },
  { id: 'buy', target: 'building', done: (s) => bought(s, 1) },
  { id: 'equip', target: 'equipment', done: (s) => total(s.run.equipment) > 0 || moved(s) },
  { id: 'goal', info: true, done: (s) => bought(s, 40) || moved(s) },
  { id: 'ally', target: 'allies', info: true, when: (s) => ALLIES.some((a) => rescueReady(s, a.id)), done: (s) => s.permanent.stats.rescues > 0 },
  { id: 'prestige', target: 'prestige', info: true, when: (s) => ingotGain(s).gte(10), done: moved },
]

/** Étapes du début, comptées par les points de la bulle. */
export const TUTORIAL_INTRO = TUTORIAL.filter((step) => !step.when)

const isReplay = (state: GameState) => (state.permanent.tutorial.replay ?? 0) > 0

/** L'étape à montrer maintenant, ou null. */
export function tutorialStep(state: GameState): TutorialStep | null {
  const seen = state.permanent.tutorial
  if (seen.skipped) return null
  // Relu depuis les Options : on fait défiler le début avec les boutons, quel que soit l'avancement.
  if (isReplay(state)) return TUTORIAL_INTRO.find((step) => !seen[step.id]) ?? null
  return TUTORIAL.find((step) => !seen[step.id] && !step.done(state) && (!step.when || step.when(state))) ?? null
}

/** L'étape se valide-t-elle avec un bouton ? */
export const hasNextButton = (state: GameState, step: TutorialStep) => step.info === true || isReplay(state)

const withTutorial = (state: GameState, tutorial: Record<string, number>): GameState => ({ ...state, permanent: { ...state.permanent, tutorial } })

/** « Suivant ». À la fin d'une relecture, les conseils tardifs reprennent leur cours. */
export function readTutorialStep(state: GameState, id: string): GameState {
  const seen = { ...state.permanent.tutorial, [id]: 1 }
  if (isReplay(state) && TUTORIAL_INTRO.every((step) => seen[step.id])) seen.replay = 0
  return withTutorial(state, seen)
}

export const skipTutorial = (state: GameState): GameState => withTutorial(state, { ...state.permanent.tutorial, skipped: 1, replay: 0 })

export const replayTutorial = (state: GameState): GameState => withTutorial(state, { replay: 1 })
