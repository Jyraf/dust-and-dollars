import { BALANCE } from '../content/balance'
import { beat } from './beat'
import { useGame } from './gameStore'
import { watchSpeed } from './lite'

/**
 * Boucle de jeu à tick fixe (GDD §15.4).
 * Une minuterie de 100 ms mesure le temps écoulé ; on exécute autant de ticks que nécessaire.
 * Surtout pas `requestAnimationFrame` : il oblige la page à refaire toute son image 60 fois par seconde, alors que
 * les animations tournent très bien sans elle.
 * La production étant linéaire entre deux actions, plusieurs ticks sont regroupés en un seul appel.
 * Onglet masqué : un intervalle de 1 s prend le relais.
 */
/**
 * Au-delà, ce n'est plus un ralentissement normal (un onglet masqué tourne au moins une fois par minute) :
 * l'ordinateur était en veille ou l'onglet figé. Le trou est rattrapé en un seul pas (GDD §11).
 */
const GAP_MS = 120_000
/** Écart entre les deux horloges à partir duquel on considère que l'ordinateur a dormi. */
const CLOCK_DRIFT_MS = 5_000
const EARLY_MS = 8

export function startGameLoop(): () => void {
  let last = performance.now()
  let lastDate = Date.now()
  let accumulator = 0
  let intervalId: number | undefined

  const step = () => {
    if (useGame.getState().takenOver) return
    const now = performance.now()
    const date = Date.now()
    // performance.now() peut s'arrêter pendant la veille : l'heure système révèle alors le vrai trou.
    // Une heure reculée est ignorée.
    const slept = date - lastDate > now - last + CLOCK_DRIFT_MS
    const elapsed = slept ? date - lastDate : now - last
    last = now
    lastDate = date
    if (elapsed > GAP_MS) {
      useGame.getState().catchUp(elapsed)
      return
    }
    accumulator += elapsed * useGame.getState().speed
    // Une minuterie arrive souvent un cheveu trop tôt : ne pas sauter un pas pour autant.
    const ticks = Math.floor((accumulator + EARLY_MS) / BALANCE.tickMs)
    if (ticks > 0) {
      accumulator -= ticks * BALANCE.tickMs
      useGame.getState().advance(ticks * BALANCE.tickMs, !document.hidden)
    }
    if (!document.hidden) beat(now)
  }

  const stopWatching = watchSpeed()

  const onVisibility = () => {
    if (document.hidden) {
      window.clearInterval(intervalId)
      intervalId = window.setInterval(step, 1000)
      useGame.getState().save()
    } else {
      window.clearInterval(intervalId)
      step()
      intervalId = window.setInterval(step, BALANCE.tickMs)
    }
  }

  const autosave = window.setInterval(() => useGame.getState().save(), BALANCE.autosaveMs)
  // Un autre onglet vient de prendre la main (l'événement ne se déclenche que dans les autres onglets).
  const onStorage = () => useGame.getState().checkOwnership()
  const onUnload = () => useGame.getState().save()

  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('beforeunload', onUnload)
  window.addEventListener('storage', onStorage)
  intervalId = window.setInterval(step, document.hidden ? 1000 : BALANCE.tickMs)

  return () => {
    stopWatching()
    window.clearInterval(intervalId)
    window.clearInterval(autosave)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('beforeunload', onUnload)
    window.removeEventListener('storage', onStorage)
  }
}
