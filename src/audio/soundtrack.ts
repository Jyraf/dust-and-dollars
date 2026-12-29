import { territoriesLeft, townsEver } from '../core/formulas/territory'
import { DUEL } from '../content/events'
import { isAlone, isSilent, LEGEND, LEGENDS } from '../content/line'
import { currentNight } from '../store/daylight'
import { useDuel } from '../store/duelStore'
import { useEscape } from '../store/escapeStore'
import { useRodeo } from '../store/rodeoStore'
import { useHeist } from '../store/heistStore'
import { friendsHere, useRaid } from '../store/raidStore'
import { useGame } from '../store/gameStore'
import { useUi } from '../store/uiStore'
import { reducedMotion } from '../ui/effects/motion'
import { play, unlockAudio, type SoundId } from './sound'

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
    // Le Contremaître et le Tailleur travaillent en silence.
    if (t.buildingsBought - b.permanent.governor.autoBuilt > s.buildingsBought - a.permanent.governor.autoBuilt) play('buy')
    if (a.run.equipment !== b.run.equipment && sum(b.run.equipment) - b.run.tailored > sum(a.run.equipment) - a.run.tailored) play('equip')
    if (b.permanent.mythics !== a.permanent.mythics && sum(b.permanent.mythics) > sum(a.permanent.mythics)) play('built')
    if (b.permanent.forge.gt(a.permanent.forge)) play('coins')
    if (b.layer1.nodes !== a.layer1.nodes && sum(b.layer1.nodes) > sum(a.layer1.nodes)) play('equip')
    if (t.eventsCaught > s.eventsCaught && !['gangBoss', 'trainHeist'].includes(before.events.active?.id ?? '')) play('coins')
    if (townsEver(b) > townsEver(a) || territoriesLeft(b) > territoriesLeft(a)) play('town')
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
      const { stepMs, sunMs, bootMs, handMs, squintMs, lookMs, cutsMs, nameMs, holesMs } = LEGEND.intro
      const steps = now.target.kind === 'legend' && !isAlone(now.target.stationId) ? [0, stepMs, stepMs * 2] : [0]
      const name = (at: number) => [[at, 'legend'], ...holesMs.map((ms) => [at + ms, 'crit'])] as [number, SoundId][]
      const plan: [number, SoundId][] = now.intro === 'looks'
        ? [[0, 'spurs'], [DUEL.intro.squintMs, 'toll']]
        : now.intro === 'short' ? name(0)
          : [[0, 'wind'], [sunMs, 'wind'], [sunMs + 300, 'standoff'], ...[0, 500, 1_000, 1_500].map((ms) => [sunMs + ms, 'spurs'] as [number, SoundId]), ...steps.map((ms) => [bootMs + ms + 180, 'stomp'] as [number, SoundId]), [handMs + 300, 'heartbeat'], [handMs + 900, 'heartbeat'], [lookMs, 'standoff'], [squintMs, 'toll'], ...cutsMs.map((ms) => [ms, 'cut'] as [number, SoundId]), ...name(nameMs)]
      cues = plan.map(([ms, id]) => window.setTimeout(() => play(id), ms))
    }
    // Sans signal (Le Sourd, le Trappeur blanc), silence jusqu'à la première balle : rien ne doit trahir le bon moment.
    const legend = now?.target.kind === 'legend' ? now.target.stationId : ''
    const silent = !!legend && isSilent(legend, now?.hits ?? 0)
    if (now?.phase === 'waiting' && (legend === 'rockies' || legend && LEGENDS[legend].images)) play('wind')
    if (now?.phase === 'waiting' && !silent) {
      play('heartbeat')
      heart = window.setInterval(() => play('heartbeat'), 850)
    }
    if (now?.phase === 'draw' && !silent) play('signal')
    // Entre deux manches : la balle de Billy a porté, ou il vient d'en encaisser une.
    if (now?.phase === 'round') play(now.round === 'hit' ? 'crit' : 'ricochet')
    if (now?.phase === 'over' && (legend || now.target.kind === 'mythic') && now.outcome?.type === 'win') {
      // La balle part, file au ralenti, puis touche
      play('crit')
      if (reducedMotion()) play('win')
      else {
        play('wind')
        cues = [window.setTimeout(() => play('win'), LEGEND.bulletMs), window.setTimeout(() => play('stomp'), LEGEND.bulletMs + 1_350)]
      }
    } else if (now?.phase === 'over') play(now.outcome?.type === 'win' ? 'win' : 'lose')
  })

  const stopEscape = useEscape.subscribe(({ escape: now }, { escape: before }) => {
    if (now?.phase === before?.phase) return
    if (now?.phase === 'boom') play('boom')
    if (now?.phase === 'opening') play('rope')
    if (now?.phase === 'free') play('chestLegendary')
  })

  const stopRodeo = useRodeo.subscribe(({ rodeo: now }, { rodeo: before }) => {
    if (now?.phase === before?.phase) return
    if (now?.phase === 'fallen') play('lose')
    if (now?.phase === 'held') play('win')
    if (now?.phase === 'tamed') play('chestLegendary')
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

  const stopRaid = useRaid.subscribe((now, before) => {
    if (now.fighting && !before.fighting) play('raidStart')
    if (!now.fighting || !before.fighting) return
    // Un ami arrive en renfort.
    if (now.raid?.id === before.raid?.id && friendsHere(now.raid) > friendsHere(before.raid)) play('alarm')
    if (now.damage > before.damage && now.raid?.id === before.raid?.id) play(now.damage - before.damage > 1 ? 'crit' : 'shot')
    if (now.stunnedUntil > before.stunnedUntil) play('ricochet')
    if (now.news && now.news !== before.news) {
      play('chestBurst')
      play(now.won ? 'win' : 'achievement')
    }
  })

  const stopUi = useUi.subscribe((now, before) => {
    const seen = new Set(before.toasts.map((toast) => toast.id))
    for (const toast of now.toasts) {
      if (seen.has(toast.id)) continue
      if (toast.kind === 'achievement' || toast.kind === 'contract' || toast.kind === 'line') play('achievement')
      if (toast.kind === 'kidnapping' || toast.kind === 'ready') play('kidnapping')
      if (toast.kind === 'grandDuel') play('challenge')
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
    stopEscape()
    stopRodeo()
    stopRaid()
    stopUi()
  }
}
