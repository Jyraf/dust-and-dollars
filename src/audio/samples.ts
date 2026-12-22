/**
 * Les deux bruitages trop riches pour quelques oscillateurs, calculés échantillon par échantillon (GDD §14.6).
 * Fonctions pures : elles rendent une onde entre -1 et 1.
 */
const TAU = Math.PI * 2

/** Ramène le plus fort de l'onde à 1 et adoucit les derniers instants, pour finir sans claquement. */
function finish(wave: Float32Array, rate: number): Float32Array {
  let peak = 0
  for (const v of wave) peak = Math.max(peak, Math.abs(v))
  const fade = Math.floor(rate * 0.03)
  for (let i = 0; i < wave.length; i++) wave[i] = (wave[i] / (peak || 1)) * Math.min(1, (wave.length - 1 - i) / fade)
  return wave
}

/** Résonance étroite autour d'une fréquence, façon gorge ou caisse de bois. */
function resonator(freq: number, width: number, rate: number) {
  const r = Math.exp((-Math.PI * width) / rate), a = 2 * r * Math.cos((TAU * freq) / rate), b = -r * r, g = (1 - r * r) * Math.sin((TAU * freq) / rate)
  let y1 = 0, y2 = 0
  return (x: number) => {
    const y = g * x + a * y1 + b * y2
    y2 = y1
    y1 = y
    return y
  }
}

/**
 * Coup de revolver : claquement sec, souffle de poudre qui s'assombrit, coup sourd, puis l'écho sur les façades.
 * `pitch` décale l'ensemble : un tir n'est jamais tout à fait le même.
 */
export function gunshotWave(rate: number, pitch = 1, random: () => number = Math.random): Float32Array {
  const n = Math.floor(rate * 0.75), dry = new Float32Array(n), wave = new Float32Array(n)
  let low = 0, low2 = 0, phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate, white = random() * 2 - 1
    const cut = (800 + 8000 * Math.exp(-t / 0.045)) * pitch
    const k = 1 - Math.exp((-TAU * cut) / rate)
    low += (white - low) * k
    low2 += (low - low2) * k
    phase += (TAU * (75 + 170 * Math.exp(-t / 0.022)) * pitch) / rate
    const crack = white * Math.exp(-t / 0.004) * 1.6
    const blast = low2 * (4.5 * Math.exp(-t / 0.045) + 1.6 * Math.exp(-t / 0.13))
    const thump = Math.sin(phase) * Math.exp(-t / 0.035) * 1.1
    // La saturation donne le mordant d'une vraie détonation.
    dry[i] = Math.tanh((crack + blast + thump) * 1.8) * Math.min(1, t / 0.0006)
  }
  // Les façades d'en face renvoient le coup, de plus en plus loin et de plus en plus sourd.
  const echoes = [[0.083, 0.2, 1900], [0.137, 0.14, 1300], [0.221, 0.1, 900], [0.334, 0.06, 650]].map(([delay, gain, cut]) => ({ delay: Math.floor(delay * rate), gain, k: 1 - Math.exp((-TAU * cut) / rate), y: 0 }))
  for (let i = 0; i < n; i++) {
    wave[i] = dry[i]
    for (const e of echoes) {
      if (i < e.delay) continue
      e.y += (dry[i - e.delay] - e.y) * e.k
      wave[i] += e.y * e.gain
    }
  }
  return finish(wave, rate)
}

/** « Co-co-ri-cooo » : pour chaque syllabe, début, durée, force, et hauteurs (Hz) réparties sur sa durée. */
const CROW: readonly { at: number; dur: number; gain: number; pitch: readonly number[] }[] = [
  { at: 0, dur: 0.17, gain: 0.6, pitch: [430, 560, 520] },
  { at: 0.23, dur: 0.15, gain: 0.7, pitch: [560, 680, 640] },
  { at: 0.42, dur: 0.3, gain: 0.9, pitch: [640, 860, 900, 830] },
  { at: 0.74, dur: 1.05, gain: 1, pitch: [780, 930, 920, 890, 850, 760, 600, 430] },
]

/** Chant du coq : une voix éraillée, riche en harmoniques, qui passe dans une gorge qui s'ouvre. */
export function roosterWave(rate: number, random: () => number = Math.random): Float32Array {
  const wave = new Float32Array(Math.floor(rate * 1.95))
  for (const { at, dur, gain, pitch } of CROW) {
    const start = Math.floor(at * rate), n = Math.floor(dur * rate)
    const throat = resonator(1250, 600, rate), beak = resonator(2000, 600, rate), rasp = resonator(3100, 900, rate)
    let phase = 0, drift = 0, before = 0
    for (let i = 0; i < n; i++) {
      const p = i / n, t = i / rate, x = p * (pitch.length - 1), j = Math.min(pitch.length - 2, Math.floor(x))
      const white = random() * 2 - 1
      drift += (white - drift) * 0.004
      phase += ((pitch[j] + (pitch[j + 1] - pitch[j]) * (x - j)) * (1 + drift * 0.35)) / rate
      // Impulsions de la syrinx : une bosse brève par période, donc beaucoup d'harmoniques.
      const pulse = Math.exp(-(((phase % 1) - 0.5) ** 2) / 0.005)
      const rough = 1 - 0.28 * (0.5 + 0.5 * Math.sin(TAU * 58 * t)) * (0.5 + p * 0.5)
      // La différence d'un échantillon à l'autre renforce les aigus : sans elle, on entend une flûte.
      const voice = ((pulse - before) * rate * rough) / 9000 + white * 0.07
      before = pulse
      const env = Math.min(1, t / 0.025) * Math.min(1, (dur - t) / (dur > 0.5 ? 0.3 : 0.05))
      wave[start + i] += Math.tanh((throat(voice) * 0.7 + beak(voice) * 1.2 + rasp(voice) + voice * 0.1) * 2) * env * gain
    }
  }
  // Il chante au bout de la rue : un léger écho.
  const delay = Math.floor(rate * 0.12)
  for (let i = wave.length - 1; i >= delay; i--) wave[i] += wave[i - delay] * 0.16
  return finish(wave, rate)
}
