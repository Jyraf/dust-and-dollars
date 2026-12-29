import { useEffect, useMemo, useRef, useState } from 'react'
import { drawStreet, HIDEOUT, PRAIRIE, type StreetPixels, type StreetSpec } from '../../assets/street/scene'
import { reducedMotion } from '../effects/motion'

/** Durée minimale d'un chantier : le dessin est parfois plus rapide, mais on veut voir les travaux. */
const WORKS_MS = 1600

let worker: Worker | null = null
let requests = 0

/** Dessine la rue dans un worker ; à défaut (navigateur ancien, erreur), dans la page. */
export function renderStreet(spec: StreetSpec): Promise<StreetPixels> {
  const id = ++requests
  return new Promise<StreetPixels>((resolve, reject) => {
    worker ??= new Worker(new URL('../../assets/street/worker.ts', import.meta.url), { type: 'module' })
    const current = worker
    const stop = () => {
      current.removeEventListener('message', onMessage)
      current.removeEventListener('error', onError)
    }
    const onMessage = ({ data }: MessageEvent<StreetPixels & { id: number }>) => {
      if (data.id !== id) return
      stop()
      resolve(data)
    }
    const onError = () => {
      stop()
      worker = null
      reject(new Error('worker'))
    }
    current.addEventListener('message', onMessage)
    current.addEventListener('error', onError)
    current.postMessage({ id, spec })
  }).catch(() => drawStreet(spec))
}

/** Lieux du siège en coop : le repaire des bandits, et la plaine où file le train. */
export const LAIRS = { hideout: HIDEOUT, prairie: PRAIRIE }
export type Lair = keyof typeof LAIRS
/** Le lieu du siège, dessiné d'avance dès que le joueur a un groupe ; puis `next`, celui du siège suivant. */
export function useLair(lair: Lair, next: Lair, wanted: boolean): StreetPixels | null {
  const [drawn, setDrawn] = useState<Partial<Record<Lair, StreetPixels>>>({})
  const missing = [lair, next].find((id) => !drawn[id])
  useEffect(() => {
    if (!wanted || !missing) return
    let alive = true
    void renderStreet(LAIRS[missing]).then((pixels) => alive && setDrawn((all) => ({ ...all, [missing]: pixels })))
    return () => { alive = false }
  }, [wanted, missing])
  return drawn[lair] ?? null
}

interface Street {
  /** Ce qui est réellement affiché, ou null avant le premier dessin. */
  shown: StreetSpec | null
  pixels: StreetPixels | null
  /** Bâtiments en chantier. */
  works: readonly string[]
}

/**
 * La rue affichée suit `tiers` avec un temps de retard, celui du dessin : pendant ce temps, les bâtiments qui
 * changent sont en chantier. Un seul dessin à la fois ; si la ville change entre-temps, on recommence avec la dernière.
 */
export function useStreet(tiers: Record<string, number>, town: number, scenery = ''): Street {
  const key = JSON.stringify({ tiers, town, scenery })
  const [result, setResult] = useState<{ key: string; town: number; spec: StreetSpec; pixels: StreetPixels } | null>(null)
  const wanted = useRef(key)
  wanted.current = key
  const busy = useRef(false)
  const drawnTown = useRef(-1)
  const start = useRef<() => void>(() => {})

  useEffect(() => {
    let alive = true
    let timer: number | undefined
    const run = async () => {
      if (busy.current) return
      busy.current = true
      const began = performance.now()
      const now = wanted.current
      const { tiers: t, town: n, scenery: view } = JSON.parse(now) as { tiers: Record<string, number>; town: number; scenery: string }
      const spec: StreetSpec = { tiers: t, mood: n, scenery: view }
      const pixels = await renderStreet(spec)
      if (!alive) return
      const first = drawnTown.current !== n
      const wait = first || reducedMotion() ? 0 : Math.max(0, WORKS_MS - (performance.now() - began))
      timer = window.setTimeout(() => {
        busy.current = false
        drawnTown.current = n
        setResult({ key: now, town: n, spec, pixels })
        if (wanted.current !== now) void run()
      }, wait)
    }
    start.current = () => void run()
    return () => {
      alive = false
      busy.current = false
      window.clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    if (result?.key !== key) start.current()
  }, [key, result])

  const works = useMemo(
    () => (result && result.town === town ? Object.keys(tiers).filter((id) => tiers[id] > (result.spec.tiers[id] ?? 0)) : []),
    // `key` résume `tiers` et `town`.
    [key, result],
  )
  return { shown: result?.spec ?? null, pixels: result?.pixels ?? null, works }
}
