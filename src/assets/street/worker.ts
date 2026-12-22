import { drawStreet, type StreetSpec } from './scene'

/** Dessine la rue en arrière-plan : plus d'une seconde de calcul, pendant que le jeu continue (GDD §14.2). */
self.onmessage = ({ data }: MessageEvent<{ id: number; spec: StreetSpec }>) => {
  const pixels = drawStreet(data.spec)
  self.postMessage({ id: data.id, ...pixels }, { transfer: Object.values(pixels).map((layer: Uint8ClampedArray<ArrayBuffer>) => layer.buffer) })
}
