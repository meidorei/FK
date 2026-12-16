export const GRID_W = 72,
  GRID_H = 48
export type Sample = [number, number]
export type BrushSize = 'fine' | 'broad'
export interface Surface {
  rect: { x: number; y: number; w: number; h: number }
  footprint: number[]
}
export const brushRadius = (size: BrushSize) => (size === 'fine' ? 0.044 : 0.07)
export const cellPoint = (n: number): Sample => [
  ((n % GRID_W) + 0.5) / GRID_W,
  (Math.floor(n / GRID_W) + 0.5) / GRID_H,
]
export function cluePoint(surface: Surface): Sample {
  const { rect, footprint } = surface
  const y = rect.y + rect.h * 0.41
  const mid = footprint.filter((n) => Math.abs(cellPoint(n)[1] - y) < 0.035)
  return cellPoint((mid.length ? mid : footprint).reduce((a, b) => (a % GRID_W < b % GRID_W ? a : b)))
}
export function initialDepth(surface: Surface, legacy = 0) {
  const mask = new Uint8Array(GRID_W * GRID_H),
    [u, v] = cluePoint(surface)
  for (const n of surface.footprint) {
    const [x, y] = cellPoint(n)
    const d = Math.hypot((x - u) * GRID_W, (y - v) * GRID_H)
    mask[n] = Math.max(Math.round((255 * legacy) / 6), Math.round(225 * Math.max(0, 1 - d / 2.5)))
  }
  return mask
}
export function validTrail(path: Sample[]) {
  return (
    path.length > 0 &&
    path.length <= 230 &&
    path.every((p) => p.length === 2 && p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
  )
}
// A pass uses the strongest bristle contact at each cell. Reversing the brush starts another pass.
export function strokeField(base: Uint8Array, path: Sample[], size: BrushSize): Uint8Array {
  const influence = new Uint8Array(base.length),
    r = brushRadius(size) * GRID_W,
    next = base.slice()
  function liftLooseSoil() {
    for (let i = 0; i < next.length; i++) {
      if (influence[i]) next[i] = Math.min(255, next[i] + influence[i])
    }
    influence.fill(0)
  }
  const dab = (u: number, v: number) => {
    const x = u * GRID_W - 0.5,
      y = v * GRID_H - 0.5
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(GRID_H - 1, Math.ceil(y + r)); j++)
      for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(GRID_W - 1, Math.ceil(x + r)); i++) {
        const k = j * GRID_W + i,
          d = Math.hypot(x - i, y - j) / r
        if (d >= 1) continue
        const force = Math.round((size === 'fine' ? 166 : 143) * (1 - d * d))
        influence[k] = Math.max(influence[k], force)
      }
  }
  let headingX = 0,
    headingY = 0,
    travel = 0
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i]
    if (!i) {
      dab(x, y)
      continue
    }
    const [px, py] = path[i - 1]
    const dx = (x - px) * GRID_W,
      dy = (y - py) * GRID_H,
      length = Math.hypot(dx, dy)
    if (!length) continue
    if (travel > r * 0.65 && (dx * headingX + dy * headingY) / length < -0.35) {
      liftLooseSoil()
      dab(px, py)
      travel = 0
    }
    headingX = dx / length
    headingY = dy / length
    travel += length
    const steps = Math.max(1, Math.ceil(length / (r * 0.4)))
    for (let j = 1; j <= steps; j++) dab(px + ((x - px) * j) / steps, py + ((y - py) * j) / steps)
  }
  liftLooseSoil()
  return next
}
export function exposedFraction(depth: Uint8Array, surface: Surface) {
  let total = 0
  for (const n of surface.footprint) total += Math.max(0, Math.min(1, (depth[n] - 25) / 205))
  return total / surface.footprint.length
}
export function exposurePercent(depth: Uint8Array, surface: Surface) {
  const fraction = exposedFraction(depth, surface)
  return fraction === 1 ? 100 : Math.min(99, Math.round(fraction * 100))
}
export function remainingSoil(depth: Uint8Array, surface: Surface) {
  const remaining = new Uint8Array(depth.length)
  let target = surface.footprint[0],
    count = 0,
    best = -1
  for (const cell of surface.footprint) remaining[cell] = Math.max(0, 230 - depth[cell])
  for (const cell of surface.footprint) {
    if (!remaining[cell]) continue
    count++
    const x = cell % GRID_W,
      y = Math.floor(cell / GRID_W)
    let weight = remaining[cell]
    for (let j = Math.max(y - 3, 0); j <= Math.min(y + 3, GRID_H - 1); j++)
      for (let i = Math.max(x - 3, 0); i <= Math.min(x + 3, GRID_W - 1); i++)
        weight += remaining[j * GRID_W + i] * (7 - Math.abs(i - x) - Math.abs(j - y))
    if (weight > best) {
      best = weight
      target = cell
    }
  }
  return { point: cellPoint(target), count }
}
export function guidedTrail(depth: Uint8Array, surface: Surface): Sample[] {
  // Work a small patch across its long axis with a curved pass through the remaining cover.
  const [u, v] = remainingSoil(depth, surface).point
  const horizontal = surface.rect.w * GRID_W >= surface.rect.h * GRID_H
  const angle = (horizontal ? 0 : Math.PI / 2) + 0.32 * Math.sin(u * 23 + v * 15)
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  const reach = Math.min(9, Math.max(surface.rect.w * GRID_W, surface.rect.h * GRID_H) * 0.42)
  const bound = (n: number) => Math.min(1, Math.max(0, n))
  return [-1, -0.5, 0, 0.5, 1].map((t) => {
    const bend = 1.5 * t * t
    return [
      bound(u + (dx * t * reach - dy * bend) / GRID_W),
      bound(v + (dy * t * reach + dx * bend) / GRID_H),
    ]
  })
}
