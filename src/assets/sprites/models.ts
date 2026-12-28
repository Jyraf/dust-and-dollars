/** Maquettes des bâtiments pour la boutique (GDD §14.2) : ceux de la rue, en 3D, de trois quarts sur un socle de sable. */
import { miniature } from '../street/buildings'
import { GLOW, hex, mul, paint, SUN, trace, type V } from '../street/engine'
import { road } from '../street/road'
import { mineCanvas } from '../street/mountain'
import { trainCanvas } from '../street/train'
import { Canvas, hash, INK, toHex, type Rgb } from './canvas'

const ROCK = ['#d9824a', '#9c5236'] as const
const SAND = hex('#dfa65c')
const W = 64, H = 50, YAW = 0.62, PITCH = 0.36
const [C, S] = [Math.cos(PITCH), Math.sin(PITCH)]

export function buildingModel(id: string, tier: number): Canvas {
  const out = new Canvas(W, H)
  // La mine et le train n'existent pas en volume : on reprend leurs dessins de la rue
  if (id === 'goldMine') {
    const art = mineCanvas(Math.min(2, tier), ROCK)
    return out.paste(Math.round((W - art.width) / 2), H - art.height + 4, art)
  }
  if (id === 'railroad') {
    const art = trainCanvas(1), y = H - 8
    for (let x = 1; x < W - 1; x++) { out.px(x, y, '#c8ccd4').px(x, y + 1, '#5f6672'); if (x % 6 < 3) out.rect(x, y + 2, 1, 2, '#6a4028') }
    return out.paste(W - art.width - 1, y - art.height + 1, art)
  }
  if (id === 'roads') {
    // Un tronçon de chaussée posé sur le sable, vu de plus haut que les autres
    const foot = 0.165, tilt = 0.62, yaw = 0.62
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const at = (lift: number): V => { const a = (x + 0.5 - W / 2) * foot, b = ((H * 0.56 - y + lift) * foot) / tilt; return [a * Math.cos(yaw) - b * Math.sin(yaw), 0, a * Math.sin(yaw) + b * Math.cos(yaw) + 8] }
      const q = at(0), low = at(3), long = (z: number) => Math.abs(z - 8) < 3.3
      const top = long(q[2]) ? road(q, foot * 0.8, tier, false) : null
      if (top) out.px(x, y, toHex(mul(top, 1.04)))
      else if (long(low[2]) && road(low, foot, tier, false)) out.px(x, y, '#5a3a2c')
      else if ((q[0] / 5) ** 2 + ((q[2] - 8) / 4.6) ** 2 < 1) { const g = hash(x, y, 5); out.px(x, y, toHex(mul(SAND, g > 0.95 ? 1.12 : g < 0.07 ? 0.84 : 1))) }
    }
    return out
  }
  const group = miniature(id, tier, YAW), { lo, hi } = group, d: V = [0, -S, C]
  // Trop petites pour être lues : les enseignes des maquettes restent vierges
  for (const p of group.prims) if (p.mat === 'sign') p.text = ''
  // Cadrage : les huit coins de la boîte, projetés
  const us: number[] = [], vs: number[] = []
  for (const x of [lo[0], hi[0]]) for (const y of [0, hi[1]]) for (const z of [lo[2], hi[2]]) {
    us.push(x * group.c - z * group.s)
    vs.push(y * C + (x * group.s + z * group.c) * S)
  }
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
  const px = Math.max((u1 - u0) / (W - 2), (v1 - v0) / (H - 3)), cu = (u0 + u1) / 2, base = v0 - px
  const [mx, mz] = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2], mid = [mx * group.c - mz * group.s, mx * group.s + mz * group.c] as const
  const [rx, rz] = [(u1 - u0) * 0.5, (hi[2] - lo[2]) * 0.5 + (hi[0] - lo[0]) * 0.32]
  const N = W * H, depth = new Float32Array(N).fill(1e6), ids = new Int32Array(N), glow = new Uint8Array(N), color: (Rgb | undefined)[] = new Array(N)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, u = cu + (x + 0.5 - W / 2) * px, v = base + (H - y - 0.5) * px, o: V = [u, v * C + S * 60, v * S - C * 60], tg = o[1] / S
    // Second essai juste à côté : les mâts, très fins, ne sont pas coupés
    const hit = trace([group], o, d, false) ?? trace([group], [u + px * 0.35, o[1], o[2]], d, false)
    const t = hit && hit.t < tg ? hit.t : tg, q: V = [o[0], o[1] + d[1] * t, o[2] + d[2] * t]
    if (!hit || hit.t >= tg) {
      if (((q[0] - mid[0]) / rx) ** 2 + ((q[2] - mid[1]) / rz) ** 2 > 1) continue
      const g = hash(x, y, 5), k = mul(SAND, g > 0.95 ? 1.12 : g < 0.07 ? 0.84 : 1)
      depth[i] = t
      color[i] = trace([group], [q[0], 0.03, q[2]], SUN, true) ? [k[0] * 0.62, k[1] * 0.58, k[2] * 0.7] : k
      continue
    }
    const { g, n: m, p } = hit, n: V = [m[0] * g.c - m[2] * g.s, m[1], m[0] * g.s + m[2] * g.c], k = paint(p, hit.q, m, px)
    depth[i] = t
    ids[i] = p.id
    if (GLOW.has(p.mat)) { glow[i] = 1; color[i] = k; continue }
    const facing = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]
    const shadow = facing <= 0.02 || trace([group], [q[0] + n[0] * 0.03, q[1] + n[1] * 0.03, q[2] + n[2] * 0.03], SUN, true) !== null
    color[i] = shadow ? [k[0] * 0.66, k[1] * 0.62, k[2] * 0.7] : mul(k, n[1] > 0.8 ? 1.06 : facing > 0.5 ? 1.12 : 1)
  }
  // Contour sombre, arêtes du haut éclairées
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, near = [x + 1 < W ? i + 1 : i, x ? i - 1 : i, y + 1 < H ? i + W : i, y ? i - W : i]
    const edge = !glow[i] && near.some((j) => ids[j] && ids[j] !== ids[i] && depth[i]! - depth[j]! > (ids[i] ? 0.8 : 0.5))
    if (!color[i]) { if (edge) out.px(x, y, INK); continue }
    let k = color[i]!
    if (edge) k = ids[i] ? mul(k, 0.42) : hex(INK)
    else if (ids[i] && !glow[i] && y && ids[i - W] !== ids[i] && depth[i - W]! - depth[i]! > 0.05) k = mul(k, 1.18)
    out.px(x, y, toHex([0, 1, 2].map((c) => Math.min(255, Math.round(k[c as 0] / 8) * 8)) as unknown as Rgb))
  }
  return out
}
