/**
 * Poses tirées d'un dessin fini, en déplaçant des lignes et des colonnes entières de pixels (GDD §14.4).
 * Marche avec n'importe quelle tenue : rien à redessiner quand on ajoute un chapeau, un skin ou un bandit.
 */
import { Canvas } from './canvas'

/** Recopie une toile en lisant chaque case ailleurs. */
export function remap(from: Canvas, source: (x: number, y: number) => readonly [number, number]): Canvas {
  const to = new Canvas(from.width, from.height)
  for (let y = 0; y < from.height; y++) for (let x = 0; x < from.width; x++) to.px(x, y, from.get(...source(x, y)))
  return to
}

/** Respiration : tout ce qui est au-dessus de `waist` descend d'un pixel, les jambes ne bougent pas. */
export const breathe = (c: Canvas, waist: number): Canvas => remap(c, (x, y) => [x, y <= waist ? y - 1 : y])

/** Le buste part en arrière et le canon se relève, de plus en plus vers la bouche de l'arme. `side` : 1 si l'arme est à droite. */
export const kick = (c: Canvas, waist: number, force: number, grip: number, side: 1 | -1 = 1): Canvas => remap(c, (x, y) => {
  if (y > waist) return [x, y]
  const back = Math.round((force * (waist - y)) / waist), out = Math.max(0, (x - grip) * side)
  return [x + back * side, y + Math.round((out * force) / 12)]
})

/** La tête tourne d'un pixel, le corps reste. */
export const nod = (c: Canvas, neck: number, dx: number): Canvas => remap(c, (x, y) => [y < neck ? x - dx : x, y])

/** Ce qui est tenu au-delà de la colonne `from` monte de `by` pixels. */
export const lift = (c: Canvas, from: number, top: number, bottom: number, by = 1): Canvas => remap(c, (x, y) => [x, x >= from && y >= top && y <= bottom ? Math.min(bottom, y + by) : y])

/** Paupières baissées : le blanc des yeux prend la couleur juste au-dessus. Au-delà de quelques pixels, ce n'est pas un œil. */
export function blink(c: Canvas, white: string, top: number, bottom: number, left = 0, right = c.width): Canvas {
  const eyes: number[] = []
  for (let y = top; y <= bottom; y++) for (let x = left; x < right; x++) if (c.get(x, y) === white) eyes.push(x, y)
  if (!eyes.length || eyes.length > 12) return c
  const to = remap(c, (x, y) => [x, y])
  for (let i = 0; i < eyes.length; i += 2) to.px(eyes[i]!, eyes[i + 1]!, c.get(eyes[i]!, eyes[i + 1]! - 1))
  return to
}

/** Ce que `full` a de plus que `bare` : le chapeau seul, à sa place. */
export function difference(full: Canvas, bare: Canvas, bottom: number): Canvas {
  const to = new Canvas(full.width, full.height)
  for (let y = 0; y < bottom; y++) for (let x = 0; x < full.width; x++) if (full.get(x, y) !== bare.get(x, y)) to.px(x, y, full.get(x, y))
  return to
}

/** Images côte à côte, pour une animation en boucle sans repasser par React. */
export function strip(frames: readonly Canvas[]): Canvas {
  const [first] = frames as [Canvas], to = new Canvas(first.width * frames.length, first.height)
  frames.forEach((f, i) => to.paste(i * first.width, 0, f))
  return to
}
