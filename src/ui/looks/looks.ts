/** Styles de l'interface (GDD §14.1) : les matières sont dessinées ici, les règles sont dans looks.css. */
import { hash } from '../../assets/sprites/canvas'
import type { PanelStyle } from '../../core/state/types'

/** Texture en pixels : deux points d'écran par pixel, comme la rue. */
function texture(w: number, h: number, color: (x: number, y: number) => string | null, zoom = 2): string {
  const el = document.createElement('canvas')
  el.width = w * zoom
  el.height = h * zoom
  const ctx = el.getContext('2d')
  if (!ctx) return 'none'
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = color(x, y)
    if (c) { ctx.fillStyle = c; ctx.fillRect(x * zoom, y * zoom, zoom, zoom) }
  }
  return `url(${el.toDataURL()})`
}

/** Planches horizontales : `tones` va du clair au sombre, puis le joint. */
const planks = (w: number, plank: number, rows: number, tones: readonly string[], nails: boolean) => texture(w, plank * rows, (x, y) => {
  const row = Math.floor(y / plank), v = y % plank, joint = Math.floor(hash(row, 4) * w), last = tones.length - 1
  if (v === plank - 1) return tones[last]!
  if (x === joint) return tones[last]!
  if (nails && (v === 3 || v === plank - 5) && ((x - joint + w) % w === 3 || (joint - x + w) % w === 3)) return '#1c0f0a'
  if (v === 0) return tones[0]!
  // Veines : de longs traits qui ondulent un peu
  const u = v + Math.round(Math.sin((x + row * 37) * (2 * Math.PI / w) * 2) * 1.2), run = hash(Math.floor(((x + row * 29) % w) / 16), u, row)
  return run > 0.8 ? tones[1]! : run < 0.22 ? tones[3]! : tones[2]!
})
const grain = (a: string, b: string, c: string, size = 48) => texture(size, size, (x, y) => { const k = hash(x, y, 2), m = hash(x >> 1, y >> 1, 7); return k > 0.93 ? c : m > 0.7 ? b : a })
/** Papier peint à motif damassé. */
const damask = (a: string, b: string, c: string) => texture(32, 32, (x, y) => {
  const one = (px: number, py: number) => { const dx = Math.abs(px - 8), dy = Math.abs(py - 8); return dx + dy * 0.7 < 2.2 || (Math.abs(dx + dy * 0.75 - 5.4) < 0.75 && dy < 7) || (dx < 1 && dy > 6 && dy < 8) }
  const odd = x >= 16 !== y >= 16
  return !odd && one(x % 16, y % 16) ? b : hash(x, y) > 0.9 ? c : a
})
/** Cadre découpé en neuf : `ring[d]` est la couleur à `d` pixels du bord ; `corner` peut repeindre les coins. */
const frame = (cut: number, ring: readonly (string | null)[], corner?: (x: number, y: number) => string | null | undefined) => {
  const n = cut * 2 + 8
  return texture(n, n, (x, y) => {
    const mx = Math.min(x, n - 1 - x), my = Math.min(y, n - 1 - y)
    if (mx < cut && my < cut) { const c = corner?.(mx, my); if (c !== undefined) return c }
    return ring[Math.min(mx, my)] ?? null
  })
}

const rivet = (l: string, d: string) => (x: number, y: number) => { const k = Math.hypot(x - 4, y - 4); return k < 1.3 ? l : k < 2.4 ? d : undefined }
/** Coin de métal vissé : contour, clair, moyen, ombre, vis. */
const plate = ([line, light, mid, shade, screw]: readonly [string, string, string, string, string]) => (x: number, y: number) => {
  if (x + y > 11 || x > 9 || y > 9) return undefined
  if (x === 0 || y === 0 || x + y === 11) return line
  if (Math.hypot(x - 3.5, y - 3.5) < 1.3) return screw
  return x === 1 || y === 1 ? light : x + y > 9 ? shade : mid
}
const scroll = (x: number, y: number) => {
  const d = Math.hypot(x - 6, y - 6)
  if (x < 2 && y < 2) return null
  return d < 1.6 ? '#fff0a8' : d < 3 ? '#b87a1c' : Math.abs(d - 4.6) < 0.8 ? '#ffd968' : d < 5.8 ? '#7a4a12' : undefined
}

/** Tôle rivetée : une plaque de 64 × 48, bord clair en haut, rivets aux quatre coins. */
const plates = (tones: readonly string[]) => texture(64, 48, (x, y) => {
  if (x === 63 || y === 47) return tones[3]!
  if (x === 0 || y === 0) return tones[0]!
  const rx = Math.min(Math.abs(x - 5), Math.abs(x - 57)), ry = Math.min(Math.abs(y - 5), Math.abs(y - 41)), k = Math.hypot(rx, ry)
  if (k < 1.2) return tones[0]!
  if (k < 2.3) return tones[3]!
  return hash(x >> 2, y, 6) > 0.86 ? tones[2]! : tones[1]!
})

const PAINT: Partial<Record<PanelStyle, () => Record<string, string>>> = {
  planches: () => ({
    '--tx-wall': planks(128, 24, 6, ['#7d5232', '#6b4428', '#5f3b22', '#55341d', '#2e1a0f'], true),
    '--tx-plank': planks(96, 20, 5, ['#e6b778', '#d9a565', '#cf9a5a', '#c48e4f', '#a87440'], false),
    '--tx-dark': planks(96, 16, 4, ['#53331f', '#472a19', '#3f2516', '#382012', '#22120a'], false),
    '--fr-beam': frame(10, ['#1f110a', '#b98048', '#9a6636', '#8a5a2e', '#7c4f28', '#6a4220', '#1f110a'], (x, y) => { const k = Math.hypot(x - 3.5, y - 3.5); return x > 6 && y > 6 ? undefined : x === 0 || y === 0 ? '#1f110a' : k < 1 ? '#d8dce4' : k < 2.1 ? '#4a4f5a' : x > 6 || y > 6 ? undefined : '#a87040' }),
    '--fr-plank': frame(5, ['#2e1a0f', '#f3cd92', null, null, null], (x, y) => (x + y < 2 ? null : x + y === 2 ? '#2e1a0f' : x === 3 && y === 3 ? '#4a2c18' : undefined)),
  }),
  cuir: () => ({
    '--tx-leather': grain('#5b2f1a', '#542a17', '#6d3b22'),
    '--tx-hide': grain('#b5743f', '#ad6d3a', '#c48450'),
    '--fr-stitch': texture(28, 28, (x, y) => { const m = Math.min(x, y, 27 - x, 27 - y), along = m === Math.min(y, 27 - y) ? x : y; return m === 0 ? '#2a130a' : m === 1 ? '#d29058' : m === 4 && along % 5 < 3 ? '#f4dcae' : m === 5 && along % 5 < 3 ? '#7c4a24' : null }),
    '--fr-strap': frame(12, ['#1f0d06', '#8a4c2a', '#6a3a20', null, '#e8c890', null], plate(['#2a1614', '#ffe28a', '#d9a22e', '#a8741c', '#6a4410'])),
    '--fr-brass': frame(4, ['#2a1614', '#ffe28a', '#a8741c', null]),
  }),
  gazette: () => ({
    '--tx-news': grain('#e9dfc6', '#e6dbc0', '#d3c6a6'),
  }),
  velours: () => ({
    '--tx-velvet': damask('#5a1420', '#6e1c2a', '#54111c'),
    '--tx-mahogany': planks(96, 40, 3, ['#5e2a1c', '#4c2016', '#431b12', '#3b170f', '#35140d'], false),
    '--fr-gilt': frame(13, ['#2a1008', '#ffe28a', '#e0a92e', '#a8741c', '#5a3408', '#d9a22e', '#3a0c14'], scroll),
    '--fr-thin': frame(6, ['#1c0a06', '#c8922a', null, null], (x, y) => (x + y < 2 ? null : x === 3 && y === 3 ? '#ffe28a' : rivet('#ffe28a', '#8a5a14')(x + 1, y + 1) && x < 4 && y < 4 ? '#c8922a' : undefined)),
  }),
  vapeur: () => ({
    '--tx-iron': plates(['#4e5a68', '#333d49', '#2e3742', '#1a2028']),
    '--tx-steel': texture(64, 40, (x, y) => (hash(x >> 3, y, 9) > 0.8 ? '#5d6b7a' : hash(x >> 2, y, 3) < 0.15 ? '#4c5967' : '#546270')),
    // Tuyau de cuivre, manchons boulonnés aux coins
    '--fr-pipe': frame(13, ['#1c0f0a', '#8a4422', '#c8703c', '#ffc08a', '#e08a50', '#b45e30', '#7a3a1c', '#1c0f0a'], (x, y) => {
      if (x > 11 || y > 11) return x > 7 && y > 7 ? undefined : x === 12 || y === 12 ? '#1c0f0a' : undefined
      const k = Math.hypot(x - 5.5, y - 5.5)
      return x === 0 || y === 0 || x === 11 || y === 11 ? '#1c0f0a' : k < 1.3 ? '#fff0a8' : k < 2.6 ? '#7a4a12' : x === 1 || y === 1 ? '#ffe28a' : x > 9 || y > 9 ? '#a8741c' : '#d9a22e'
    }),
    '--fr-bolt': frame(6, ['#141920', '#8a98a8', null, null], (x, y) => { const k = Math.hypot(x - 4, y - 4); return x + y < 2 ? null : k < 1 ? '#ffd0a0' : k < 1.9 ? '#a05a30' : undefined }),
  }),
}
/** Les mêmes textures en version sombre : d'autres matières, pas les mêmes assombries. */
const NIGHT: typeof PAINT = {
  // Bois brûlé, noyer et lanterne
  planches: () => ({
    '--tx-wall': planks(128, 24, 6, ['#43301f', '#35251a', '#2e2017', '#281b13', '#100a07'], true),
    '--tx-plank': planks(96, 20, 5, ['#7a5636', '#5f4129', '#553924', '#4b321f', '#2a1b11'], false),
    '--tx-dark': planks(96, 16, 4, ['#241b16', '#1d1511', '#18110e', '#140e0b', '#080504'], false),
    '--fr-beam': frame(10, ['#070404', '#6a5140', '#4c392c', '#3f2e23', '#35261d', '#2a1d16', '#070404'], (x, y) => { const k = Math.hypot(x - 3.5, y - 3.5); return x > 6 && y > 6 ? undefined : x === 0 || y === 0 ? '#070404' : k < 1 ? '#ffe9a8' : k < 2.1 ? '#e89a2c' : x > 6 || y > 6 ? undefined : '#54402f' }),
    '--fr-plank': frame(5, ['#0b0705', '#a87a4a', null, null, null], (x, y) => (x + y < 2 ? null : x + y === 2 ? '#0b0705' : x === 3 && y === 3 ? '#e89a2c' : undefined)),
  }),
  // Cuir noir, argent et turquoise
  cuir: () => ({
    '--tx-leather': grain('#1c1a1e', '#18161a', '#2b282e'),
    '--tx-hide': grain('#34303a', '#2f2b34', '#433e4a'),
    '--fr-stitch': texture(28, 28, (x, y) => { const m = Math.min(x, y, 27 - x, 27 - y), along = m === Math.min(y, 27 - y) ? x : y; return m === 0 ? '#09080a' : m === 1 ? '#5a5464' : m === 4 && along % 5 < 3 ? '#c9d0dc' : m === 5 && along % 5 < 3 ? '#151318' : null }),
    '--fr-strap': frame(12, ['#070608', '#4a4552', '#2c2832', null, '#aeb6c4', null], plate(['#0c0b0e', '#f6f8fc', '#b0b8c6', '#6c7484', '#2fb3a8'])),
    '--fr-brass': frame(4, ['#0c0b0e', '#7be8dc', '#1f857d', null]),
  }),
  gazette: () => ({ '--tx-news': grain('#1f1d1c', '#1c1a19', '#2b2826') }),
  // Velours bleu nuit, ébène et or
  velours: () => ({
    '--tx-velvet': damask('#111a3a', '#1c2a58', '#0e1530'),
    '--tx-mahogany': planks(96, 40, 3, ['#30355a', '#232745', '#1e223d', '#1a1d35', '#0e1022'], false),
    '--fr-gilt': frame(13, ['#070a1a', '#ffe28a', '#e0a92e', '#a8741c', '#4a3410', '#d9a22e', '#0a1028'], scroll),
    '--fr-thin': frame(6, ['#060814', '#b8882c', null, null], (x, y) => (x + y < 2 ? null : x === 3 && y === 3 ? '#ffe28a' : undefined)),
  }),
  // Fonte noire de suie, braises du foyer
  vapeur: () => ({
    '--tx-iron': plates(['#343034', '#201e21', '#1b191c', '#0b0a0c']),
    '--tx-steel': texture(64, 40, (x, y) => (hash(x >> 3, y, 9) > 0.8 ? '#3b373c' : hash(x >> 2, y, 3) < 0.15 ? '#2d2a2e' : '#332f34')),
    '--fr-pipe': frame(13, ['#070607', '#2a2629', '#4a4448', '#8c8286', '#5a5357', '#3c373a', '#242023', '#070607'], (x, y) => {
      if (x > 11 || y > 11) return x > 7 && y > 7 ? undefined : x === 12 || y === 12 ? '#070607' : undefined
      const k = Math.hypot(x - 5.5, y - 5.5)
      return x === 0 || y === 0 || x === 11 || y === 11 ? '#070607' : k < 1.5 ? '#fff0b0' : k < 2.8 ? '#ff9a3a' : k < 3.8 ? '#b03c0c' : x === 1 || y === 1 ? '#7a7074' : '#3c373a'
    }),
    '--fr-bolt': frame(6, ['#070607', '#6a6266', null, null], (x, y) => { const k = Math.hypot(x - 4, y - 4); return x + y < 2 ? null : k < 1 ? '#ffd27a' : k < 1.9 ? '#c8500f' : undefined }),
  }),
}
const drawn = new Map<string, Record<string, string>>()

/** Pose le style choisi sur <html>, clair ou sombre, et dessine ses textures à la première utilisation. */
export function dress(style: PanelStyle, dark: boolean) {
  const root = document.documentElement, key = `${style} ${dark}`
  if (!drawn.has(key)) drawn.set(key, (dark ? NIGHT : PAINT)[style]?.() ?? {})
  for (const [name, url] of Object.entries(drawn.get(key)!)) root.style.setProperty(name, url)
  root.dataset.look = style
  root.classList.toggle('theme-dark', dark)
}
