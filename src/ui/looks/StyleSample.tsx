import type { PanelStyle } from '../../core/state/types'

/** Mur, titre, carte et liseré de chaque style. */
const COLORS: Record<PanelStyle, readonly [wall: string, title: string, card: string, edge: string]> = {
  planches: ['#5f3b22', '#e6b778', '#cf9a5a', '#2e1a0f'],
  cuir: ['#5b2f1a', '#e0ac3a', '#b5743f', '#f4dcae'],
  gazette: ['#e9dfc6', '#241c16', '#f4ecd6', '#241c16'],
  velours: ['#5a1420', '#e0a92e', '#431b12', '#d9a22e'],
  vapeur: ['#333d49', '#a8241e', '#546270', '#e08a50'],
  papier: ['#f1e0c5', '#3b2416', '#fbf0d6', '#a0522d'],
}

/** Les mêmes en version sombre. */
const NIGHT: typeof COLORS = {
  planches: ['#2e2017', '#ffcf6a', '#5f4129', '#a87a4a'],
  cuir: ['#1c1a1e', '#b0b8c6', '#34303a', '#6fd6cc'],
  gazette: ['#1f1d1c', '#e9e4d8', '#2b2826', '#e9e4d8'],
  velours: ['#111a3a', '#e0a92e', '#232745', '#d9a22e'],
  vapeur: ['#201e21', '#ff9a3a', '#332f34', '#c8500f'],
  papier: ['#231812', '#ecdabd', '#35251b', '#80593a'],
}

/** Petit aperçu d'un style, dans les options. */
export function StyleSample({ style }: { style: PanelStyle }) {
  const [wall, title, card, edge] = COLORS[style].map((c, i) => `light-dark(${c}, ${NIGHT[style][i]})`)
  return (
    <span aria-hidden className="mb-1 flex h-10 flex-col gap-1 border-2 p-1" style={{ background: wall, borderColor: edge }}>
      <span className="mx-auto h-1.5 w-1/2" style={{ background: title }} />
      {[0, 1].map((i) => (
        <span key={i} className="h-2 border" style={{ background: card, borderColor: edge }} />
      ))}
    </span>
  )
}
