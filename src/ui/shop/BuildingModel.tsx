import { useEffect, useState } from 'react'
import type { Canvas } from '../../assets/sprites/canvas'
import { buildingModel } from '../../assets/sprites/models'
import { PixelSprite } from '../../assets/sprites/PixelSprite'

const drawn = new Map<string, Canvas>()
/** Une maquette prend quelques centièmes de seconde : on les fait une par une, pour ne pas bloquer le jeu. */
let queue: Promise<unknown> = Promise.resolve()

/** Maquette d'un bâtiment à son palier. `hidden` : silhouette du bâtiment à venir. */
export function BuildingModel({ id, tier, hidden = false, className = '-my-1 w-20' }: { id: string; tier: number; hidden?: boolean; className?: string }) {
  const key = `${id}:${tier}`
  const [, redraw] = useState(0)
  useEffect(() => {
    if (drawn.has(key)) return
    let gone = false
    queue = queue.then(() => new Promise<void>((done) => setTimeout(() => {
      if (!gone) {
        if (!drawn.has(key)) drawn.set(key, buildingModel(id, tier))
        redraw((n) => n + 1)
      }
      done()
    })))
    return () => { gone = true }
  }, [key, id, tier])
  const canvas = drawn.get(key)
  return <div className={`aspect-[64/50] shrink-0 ${className} ${hidden ? 'opacity-40 brightness-0' : ''}`}>{canvas && <PixelSprite canvas={canvas} className="w-full" />}</div>
}
