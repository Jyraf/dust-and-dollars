import { LEGEND } from '../content/line'
import { currentNight } from '../store/daylight'
import { useDuel } from '../store/duelStore'
import { useHeist } from '../store/heistStore'
import { useGame } from '../store/gameStore'
import { useUi } from '../store/uiStore'
import { play, unlockAudio } from './sound'

const sum = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)

/** Branche les bruitages sur ce qui se passe dans le jeu : les moteurs et les composants n'en savent rien. */
export function startSoundtrack(): () => void {
  const wake = () => unlockAudio()
  window.addEventListener('pointerdown', wake, true)
  window.addEventListener('keydown', wake, true)

  let dark = currentNight() > 0.5
  const stopGame = useGame.subscribe((now, before) => {
    if (now.events !== before.events) {
      const { active, tumbleweed } = now.events
      if (active && active.key !== before.events.active?.key) play(active.id === 'gangBoss' ? 'challenge' : active.id === 'trainHeist' ? 'whistle' : 'event')
      if (before.events.tumbleweed && !tumbleweed && now.game.permanent.stats.tumbleweedsCaught > before.game.permanent.stats.tumbleweedsCaught) play('coins')
    }
    if (now.companionFind !== before.companionFind && now.companionFind?.kind === 'level') play('achievement')
    if (now.game === before.game) return
    const [a, b] = [before.game, now.game]
    // Une partie chargée, importée ou effacée n'est pas une action du joueur.
    if (a.permanent.createdAt !== b.permanent.createdAt) return
    const [s, t] = [a.permanent.stats, b.permanent.stats]
    if (t.clicks > s.clicks) play(t.crits > s.crits ? 'crit' : 'shot')
    if (t.kills > s.kills) play('kill')
    const night = currentNight() > 0.5
    if (night !== dark && t.playTimeMs !== s.playTimeMs) play(night ? 'coyote' : 'rooster')
    dark = night
    if (t.buildingsBought > s.buildingsBought) play('buy')
    if (a.run.equipment !== b.run.equipment && sum(b.run.equipment) > sum(a.run.equipment)) play('equip')
    if (b.layer1.nodes !== a.layer1.nodes && sum(b.layer1.nodes) > sum(a.layer1.nodes)) play('equip')
    if (t.eventsCaught > s.eventsCaught && !['gangBoss', 'trainHeist'].includes(before.events.active?.id ?? '')) play('coins')
    if (b.layer1.townsFounded > a.layer1.townsFounded) play('town')
  })

  let heart: number | undefined
  /** Bruitages de l'entrée en scène, coupés si on la passe. */
  let cues: number[] = []
  const stopDuel = useDuel.subscribe(({ duel: now }, { duel: before }) => {
    if (now?.phase === before?.phase) return
    window.clearInterval(heart)
    cues.forEach((id) => window.clearTimeout(id))
    cues = []
    if (now?.phase === 'intro') {
      const { lookMs, squintMs, nameMs } = LEGEND.intro
      const plan = now.intro === 'full' ? ([[0, 'spurs'], [600, 'spurs'], [1_200, 'spurs'], [lookMs, 'standoff'], [squintMs, 'toll'], [nameMs, 'legend']] as const) : ([[0, 'legend']] as const)
      cues = plan.map(([ms, id]) => window.setTimeout(() => play(id), ms))
    }
    // Face au Sourd, silence complet jusqu'à la première balle : rien ne doit trahir le bon moment.
    const silent = now?.target.kind === 'legend'
    if (now?.phase === 'waiting' && !silent) {
      play('heartbeat')
      heart = window.setInterval(() => play('heartbeat'), 850)
    }
    if (now?.phase === 'draw' && !silent) play('signal')
    // Entre deux manches : la balle de Billy a porté, ou il vient d'en encaisser une.
    if (now?.phase === 'round') play(now.round === 'hit' ? 'crit' : 'ricochet')
    if (now?.phase === 'over') play(now.outcome?.type === 'win' ? 'win' : 'lose')
  })

  const stopHeist = useHeist.subscribe(({ heist: now }, { heist: before }) => {
    if (now && now.bags > (before?.bags ?? 0)) play('loot')
    if (now?.phase === before?.phase) return
    if (now?.phase === 'grab') play('signal')
    if (now?.phase === 'over') {
      play('whistle')
      if (now.bags > 0) play('chestFound')
    }
  })

  const stopUi = useUi.subscribe((now, before) => {
    const seen = new Set(before.toasts.map((toast) => toast.id))
    for (const toast of now.toasts) {
      if (seen.has(toast.id)) continue
      if (toast.kind === 'achievement' || toast.kind === 'contract' || toast.kind === 'line') play('achievement')
      if (toast.kind === 'kidnapping' || toast.kind === 'ready') play('kidnapping')
      if (toast.kind === 'poster') play('poster')
    }
  })

  return () => {
    window.removeEventListener('pointerdown', wake, true)
    window.removeEventListener('keydown', wake, true)
    window.clearInterval(heart)
    cues.forEach((id) => window.clearTimeout(id))
    stopGame()
    stopDuel()
    stopHeist()
    stopUi()
  }
}
