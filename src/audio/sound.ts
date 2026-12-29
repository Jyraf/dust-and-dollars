import { useGame } from '../store/gameStore'
import { gunshotWave, roosterWave } from './samples'

/**
 * Bruitages (GDD §14.6), fabriqués à la volée avec Web Audio : aucun fichier à charger.
 * `play` ne fait rien tant que le joueur n'a pas touché la page (règle des navigateurs), si le son est coupé
 * ou si l'onglet est caché.
 */
let ctx: AudioContext | null = null
let out: AudioNode | null = null
let master: GainNode | null = null
let hiss: AudioBuffer | null = null
/** Tir et chant du coq, prêts à jouer. Le coq se contente d'une onde deux fois moins fine. */
const CROW_RATE = 22_050
let shot: AudioBuffer | null = null
let crow: AudioBuffer | null = null

/** À appeler au premier clic ou à la première touche. */
export function unlockAudio(): void {
  if (typeof AudioContext === 'undefined') return
  if (!ctx) {
    ctx = new AudioContext()
    out = ctx.createDynamicsCompressor()
    master = ctx.createGain()
    out.connect(master).connect(ctx.destination)
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = hiss.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const { sampleRate } = ctx, context = ctx
    // Un seul tir calculé, joué plus ou moins vite : en calculer cinq figeait le jeu au premier appui sur un téléphone.
    shot = toBuffer(context, gunshotWave(sampleRate, 1), sampleRate)
    window.setTimeout(() => { crow = toBuffer(context, roosterWave(CROW_RATE), CROW_RATE) }, 9_000)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

function toBuffer(context: AudioContext, wave: Float32Array, rate: number): AudioBuffer {
  const buffer = context.createBuffer(1, wave.length, rate)
  buffer.getChannelData(0).set(wave)
  return buffer
}

/** Joue une onde toute faite ; rend son volume, pour pouvoir l'étouffer. */
function sample(buffer: AudioBuffer | null, gain: number, speed = 1): GainNode | null {
  if (!ctx || !out || !buffer) return null
  const src = ctx.createBufferSource(), level = ctx.createGain()
  src.buffer = buffer
  src.playbackRate.value = speed
  level.gain.value = gain
  src.connect(level).connect(out)
  src.start()
  return level
}

interface Voice {
  /** Départ, en secondes après le début du son. */
  at?: number
  dur: number
  gain: number
  attack?: number
}

/** Une note : fréquence de départ, et d'arrivée si elle glisse. */
function note(f: number, { at = 0, dur, gain, attack = 0.004, to = f, type = 'triangle', wobble = 0 }: Voice & { to?: number; type?: OscillatorType; wobble?: number }) {
  if (!ctx || !out) return
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), env = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  if (wobble) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain()
    lfo.frequency.value = 6
    depth.gain.value = wobble
    lfo.connect(depth).connect(osc.frequency)
    lfo.start(t)
    lfo.stop(t + dur)
  }
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(env).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

/** Un souffle filtré : poudre, papier, vapeur, bois. */
function noise(freq: number, { at = 0, dur, gain, attack = 0.002, to = freq, type = 'lowpass', q = 0.8 }: Voice & { to?: number; type?: BiquadFilterType; q?: number }) {
  if (!ctx || !out || !hiss) return
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain()
  src.buffer = hiss
  src.loop = true
  filter.type = type
  filter.Q.value = q
  filter.frequency.setValueAtTime(freq, t)
  if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + dur)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(filter).connect(env).connect(out)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.02)
}

const melody = (notes: readonly (readonly [f: number, at: number, dur: number])[], gain: number, type: OscillatorType = 'triangle') =>
  notes.forEach(([f, at, dur]) => note(f, { at, dur, gain, type, attack: 0.012, wobble: dur > 0.3 ? 4 : 0 }))
const vary = (amount: number) => 1 + (Math.random() - 0.5) * amount

let lastShot: GainNode | null = null
function gunshot(gain: number) {
  // En tir rapide, chaque coup étouffe l'écho du précédent : sinon les échos s'empilent en bouillie.
  if (ctx) lastShot?.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
  lastShot = sample(shot, gain, vary(0.28))
}
const bell = (f: number, gain: number, dur: number) => [1, 2.02, 2.76, 4.1].forEach((r, i) => note(f * r, { dur: dur / (1 + i * 0.6), gain: gain / (1 + i * 1.4), type: 'sine' }))

/** Une secousse de malle : bois, ferraille, et une note qui monte à chaque cran. */
function chestShake(step: number) {
  for (const at of [0, 0.11, 0.23]) {
    noise(800 + step * 150, { at, dur: 0.06, gain: 0.16 + step * 0.03, to: 180 })
    note(1300 * vary(0.4), { at: at + 0.02, dur: 0.06, gain: 0.025, type: 'square' })
  }
  const f = 220 * 2 ** ((step - 1) / 3)
  note(f, { dur: 0.5, gain: 0.05 + step * 0.015, to: f * 1.26, attack: 0.12 })
  note(f * 2, { dur: 0.5, gain: 0.02 + step * 0.008, to: f * 2.52, attack: 0.15, type: 'sine' })
}

const SOUNDS = {
  shot: () => gunshot(0.15),
  crit: () => { gunshot(0.23); note(2700 * vary(0.2), { at: 0.03, dur: 0.34, gain: 0.07, to: 620, type: 'sine' }) },
  kill: () => { noise(260, { at: 0.12, dur: 0.12, gain: 0.16, to: 80 }); note(988, { at: 0.06, dur: 0.07, gain: 0.05, type: 'square' }); note(1319, { at: 0.12, dur: 0.18, gain: 0.05, type: 'square' }) },
  buy: () => { noise(2400, { dur: 0.05, gain: 0.2, type: 'bandpass' }); bell(1568, 0.12, 0.4); note(2093, { at: 0.07, dur: 0.35, gain: 0.08, type: 'sine' }) },
  equip: () => { [0, 0.07, 0.14].forEach((at, i) => noise(3200 + i * 500, { at, dur: 0.035, gain: 0.3, type: 'bandpass', q: 4 })); note(784, { at: 0.18, dur: 0.22, gain: 0.1 }) },
  coins: () => [1047, 1319, 1568, 2093].forEach((f, i) => note(f, { at: i * 0.055, dur: 0.2, gain: 0.06, type: 'square' })),
  /** Un sac attrapé au vol : la note monte un peu au hasard, pour ne pas lasser. */
  loot: () => { noise(1500, { dur: 0.05, gain: 0.18, to: 300 }); note(1319 * vary(0.25), { at: 0.02, dur: 0.1, gain: 0.05, type: 'square' }) },
  /** Un événement vient d'apparaître. */
  event: () => [1175, 1568, 1976].forEach((f, i) => note(f, { at: i * 0.09, dur: 0.4, gain: 0.07, type: 'sine' })),
  challenge: () => melody([[294, 0, 0.18], [277, 0.2, 0.18], [220, 0.4, 0.7]], 0.16, 'sawtooth'),
  heartbeat: () => { note(62, { dur: 0.16, gain: 0.3, to: 42, type: 'sine' }); note(58, { at: 0.2, dur: 0.18, gain: 0.22, to: 40, type: 'sine' }) },
  /** Entrée en scène d'une légende : bottes à éperons, sifflement du face-à-face, cloche, puis son nom. */
  spurs: () => { noise(420, { dur: 0.09, gain: 0.4, to: 90 }); [0.05, 0.1, 0.16].forEach((at) => note(3400 * vary(0.2), { at, dur: 0.1, gain: 0.03, type: 'square' })) },
  standoff: () => { for (const [f, at, dur] of [[587, 0, 0.16], [698, 0.18, 0.16], [659, 0.36, 0.6]] as const) note(f, { at, dur, gain: 0.12, type: 'sine', attack: 0.03, wobble: 9 }); note(73, { dur: 0.9, gain: 0.12, attack: 0.1, type: 'sawtooth' }) },
  wind: () => { noise(300, { dur: 1.6, gain: 0.16, to: 900, attack: 0.7, type: 'bandpass', q: 3 }); noise(700, { at: 0.5, dur: 1.2, gain: 0.07, to: 350, attack: 0.4, type: 'bandpass', q: 5 }) },
  stomp: () => { note(95, { dur: 0.35, gain: 0.4, to: 34, type: 'sine' }); noise(600, { dur: 0.25, gain: 0.45, to: 90 }); [0.1, 0.17, 0.26].forEach((at) => note(3600 * vary(0.2), { at, dur: 0.12, gain: 0.035, type: 'square' })) },
  cut: () => { note(82, { dur: 0.22, gain: 0.3, to: 55, type: 'sawtooth' }); noise(1400, { dur: 0.07, gain: 0.3, to: 300 }) },
  toll: () => bell(196, 0.24, 0.9),
  legend: () => { gunshot(0.23); [147, 220, 294].forEach((f) => note(f, { dur: 1.2, gain: 0.09, type: 'sawtooth' })); bell(147, 0.16, 1.3) },
  signal: () => bell(523, 0.26, 1.3),
  win: () => { gunshot(0.23); melody([[392, 0.35, 0.14], [523, 0.5, 0.14], [659, 0.65, 0.14], [784, 0.8, 0.6]], 0.14) },
  /** La Veste arrête la balle. */
  ricochet: () => { gunshot(0.2); bell(310, 0.14, 0.5); note(1900, { at: 0.05, dur: 0.3, gain: 0.06, to: 500, type: 'sine' }) },
  lose: () => { gunshot(0.22); melody([[330, 0.35, 0.22], [311, 0.6, 0.22], [294, 0.85, 0.22], [220, 1.1, 0.7]], 0.13) },
  achievement: () => [784, 988, 1175].forEach((f, i) => note(f, { at: i * 0.08, dur: 0.35, gain: 0.08 })),
  kidnapping: () => melody([[196, 0, 0.25], [185, 0.28, 0.25], [139, 0.56, 0.6]], 0.16, 'sawtooth'),
  /** Une affiche clouée au mur, puis tamponnée. */
  poster: () => { noise(1800, { dur: 0.12, gain: 0.16, type: 'bandpass' }); noise(500, { at: 0.2, dur: 0.07, gain: 0.5, to: 120 }); noise(500, { at: 0.38, dur: 0.09, gain: 0.6, to: 90 }) },
  hammer: () => [0, 0.34, 0.68, 1.02].forEach((at) => { noise(900 * vary(0.3), { at, dur: 0.06, gain: 0.26, to: 200 }); note(240 * vary(0.2), { at, dur: 0.06, gain: 0.14, to: 120 }) }),
  /** Le chantier se termine : deux derniers coups, le bâtiment se pose, puis un petit air de banjo. */
  built: () => {
    for (const at of [0, 0.13]) { noise(1100, { at, dur: 0.05, gain: 0.3, to: 250 }); note(300, { at, dur: 0.05, gain: 0.16, to: 150 }) }
    note(110, { at: 0.27, dur: 0.28, gain: 0.22, to: 48, type: 'sine' })
    noise(700, { at: 0.27, dur: 0.45, gain: 0.15, to: 140 })
    for (const [i, f] of [392, 494, 587, 784, 988].entries()) {
      const at = 0.42 + i * 0.075, dur = i === 4 ? 0.75 : 0.3
      note(f, { at, dur, gain: 0.1 })
      note(f * 2, { at, dur: dur * 0.5, gain: 0.035, type: 'sawtooth' })
    }
  },
  whistle: () => [[0, 0.35], [0.5, 1.1]].forEach(([at, dur]) => { [370, 466, 554].forEach((f) => note(f * 0.97, { at, dur, gain: 0.045, to: f, attack: 0.06, type: 'triangle' })); noise(2600, { at, dur, gain: 0.03, attack: 0.05, type: 'bandpass' }) }),
  /** Siège en coop (GDD §9.12) : la cloche des renforts, l'arrivée de l'ennemi, ses canons. */
  alarm: () => [0, 0.28, 0.56, 1, 1.28, 1.56].forEach((at) => { note(660, { at, dur: 0.5, gain: 0.13, type: 'sine' }); note(1333, { at, dur: 0.35, gain: 0.06, type: 'sine' }); note(1822, { at, dur: 0.2, gain: 0.04, type: 'sine' }) }),
  raidStart: () => { for (const at of [0, 0.45, 0.9, 1.35]) { note(80, { at, dur: 0.4, gain: 0.4, to: 30, type: 'sine' }); noise(500, { at, dur: 0.22, gain: 0.35, to: 80 }) }; for (const f of [147, 156, 233]) note(f, { at: 1.6, dur: 1.3, gain: 0.07, to: f * 1.5, type: 'sawtooth', attack: 0.15, wobble: 7 }) },
  cannon: () => { for (const at of [0, 0.17, 0.34]) { note(120, { at, dur: 0.5, gain: 0.32, to: 32, type: 'sine' }); noise(1600, { at, dur: 0.45, gain: 0.36, to: 90 }) } },
  /** Le train s'engouffre dans le tunnel : un grondement, et le bruit des roues. */
  tunnel: () => { noise(420, { dur: 1.7, gain: 0.34, to: 160, attack: 0.15 }); note(58, { dur: 1.6, gain: 0.2, to: 44, type: 'sine', attack: 0.1 }); for (let i = 0; i < 8; i++) noise(900, { at: i * 0.2 + (i % 2) * -0.07, dur: 0.05, gain: 0.2, to: 200 }) },
  coyote: () => { note(420, { dur: 0.5, gain: 0.05, to: 820, attack: 0.1, type: 'sine' }); note(820, { at: 0.48, dur: 1.5, gain: 0.06, to: 500, attack: 0.05, type: 'sine', wobble: 14 }) },
  rooster: () => void sample(crow, 0.2),
  town: () => melody([[392, 0, 0.18], [392, 0.2, 0.1], [523, 0.32, 0.28], [659, 0.62, 0.18], [587, 0.82, 0.18], [784, 1.02, 0.9]], 0.15),
  /** Libérer un allié (GDD §6.8) : corde qui se démêle, goupilles, molette, ciseaux, explosion. */
  rope: () => { noise(900 * vary(0.3), { dur: 0.09, gain: 0.22, to: 350, type: 'bandpass', q: 1.5 }); note(330 * vary(0.2), { at: 0.03, dur: 0.07, gain: 0.05, to: 440 }) },
  pin: () => { noise(3000, { dur: 0.03, gain: 0.22, type: 'bandpass', q: 5 }); note(620, { dur: 0.05, gain: 0.05, type: 'square' }) },
  pinSet: () => { noise(2200, { dur: 0.04, gain: 0.36, type: 'bandpass', q: 4 }); bell(1320, 0.12, 0.35) },
  pinMiss: () => { noise(700, { dur: 0.1, gain: 0.3, to: 160 }); note(180, { dur: 0.16, gain: 0.14, to: 95, type: 'square' }) },
  dial: () => noise(4200 * vary(0.1), { dur: 0.018, gain: 0.14, type: 'bandpass', q: 6 }),
  click: () => { noise(1500, { dur: 0.05, gain: 0.5, type: 'bandpass', q: 3 }); note(210, { dur: 0.08, gain: 0.22, to: 130 }) },
  snip: () => { noise(5200, { dur: 0.04, gain: 0.3, type: 'bandpass', q: 3 }); noise(3800, { at: 0.07, dur: 0.05, gain: 0.34, type: 'bandpass', q: 3 }) },
  boom: () => { note(120, { dur: 0.9, gain: 0.42, to: 26, type: 'sine' }); noise(2600, { dur: 0.9, gain: 0.5, to: 70 }); noise(900, { at: 0.5, dur: 1, gain: 0.1, to: 200, attack: 0.2 }) },
  /** L'air de Lucky Lou : toujours le même, au piano de saloon. */
  tune: () => ([[523, 0], [659, 0.13], [784, 0.26], [659, 0.39], [880, 0.52], [784, 0.65], [659, 0.78], [523, 0.91], [587, 1.04], [784, 1.17], [523, 1.36]] as const).forEach(([f, at]) => { note(f, { at, dur: 0.24, gain: 0.07 }); note(f * 2.01, { at, dur: 0.12, gain: 0.025, type: 'square' }) }),
  /** Malles (GDD §5.9) : elle tombe, gronde de plus en plus haut, puis éclate. */
  chestLand: () => { note(130, { dur: 0.3, gain: 0.34, to: 40, type: 'sine' }); noise(700, { dur: 0.16, gain: 0.4, to: 110 }); [0.05, 0.1].forEach((at) => note(1900 * vary(0.3), { at, dur: 0.09, gain: 0.03, type: 'square' })) },
  chestShake1: () => chestShake(1),
  chestShake2: () => chestShake(2),
  chestShake3: () => chestShake(3),
  chestShake4: () => chestShake(4),
  chestBurst: () => { note(170, { dur: 0.5, gain: 0.34, to: 36, type: 'sine' }); noise(5200, { dur: 0.5, gain: 0.3, to: 260 }); for (let i = 0; i < 9; i++) note(1700 + Math.random() * 1500, { at: 0.12 + i * 0.06 * vary(0.6), dur: 0.12, gain: 0.03, type: 'square' }) },
  chestFound: () => melody([[523, 0.12, 0.12], [659, 0.24, 0.12], [784, 0.36, 0.5]], 0.12),
  chestEpic: () => { melody([[440, 0.12, 0.12], [554, 0.24, 0.12], [659, 0.36, 0.12], [880, 0.48, 0.9]], 0.13); [554, 659].forEach((f) => note(f, { at: 0.48, dur: 0.9, gain: 0.06, attack: 0.02 })) },
  chestLegendary: () => {
    melody([[392, 0.1, 0.14], [392, 0.26, 0.08], [523, 0.36, 0.2], [659, 0.58, 0.14], [784, 0.74, 0.14], [1047, 0.9, 1.5]], 0.15)
    for (const f of [523, 659, 784]) note(f, { at: 0.9, dur: 1.5, gain: 0.06, attack: 0.03, wobble: 3 })
    for (let i = 0; i < 12; i++) note(2093 * 2 ** ([0, 4, 7, 12][i % 4]! / 12), { at: 1 + i * 0.07, dur: 0.22, gain: 0.022, type: 'sine' })
  },
} as const satisfies Record<string, () => void>
export type SoundId = keyof typeof SOUNDS

/** Délai minimal (ms) entre deux sons identiques : le tir rapide ne doit pas saturer. */
const GAPS: Partial<Record<SoundId, number>> = { shot: 45, crit: 70, kill: 220, buy: 60, coins: 120, achievement: 700, whistle: 5000, loot: 45, dial: 25 }
/** Niveau général à 100 %, réglé pour que le son le plus fort ne sature pas. */
const LOUDNESS = 2.4
const last = new Map<SoundId, number>()

export function play(id: SoundId): void {
  const { muted, volume } = useGame.getState().game.permanent.settings
  if (muted || !(volume > 0) || !ctx || !master || ctx.state !== 'running' || document.hidden) return
  const now = performance.now()
  if (now - (last.get(id) ?? -1e9) < (GAPS[id] ?? 30)) return
  last.set(id, now)
  master.gain.value = Math.min(1, volume) ** 1.5 * LOUDNESS
  SOUNDS[id]()
}
