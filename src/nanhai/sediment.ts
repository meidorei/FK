// All brush coordinates refer to this teaching surface, independent of CSS size or device scale.
export const width = 720,
  height = 400,
  cols = 36,
  rows = 20,
  pitch = width / cols
export const origin = { x: 360, y: 208 }
export type Point = { x: number; y: number }
export const cellPoint = (i: number) => ({
  x: ((i % cols) + 0.5) * pitch,
  y: (Math.floor(i / cols) + 0.5) * pitch,
})

function onObject(shape: string, { x, y }: Point) {
  const dx = x - origin.x,
    dy = y - origin.y
  if (shape === 'pin')
    return ((dx * 0.82 - dy * 0.57) / 120) ** 2 + ((dx * 0.57 + dy * 0.82) / 29) ** 2 < 1
  const rx = shape === 'bottle' ? 46 : shape === 'weight' ? 79 : 86
  const ry = shape === 'bottle' ? 84 : shape === 'weight' ? 45 : 61
  return (dx / rx) ** 2 + (dy / ry) ** 2 < 1
}
const targets = new Map<string, number[]>()
export function targetCells(shape: string) {
  if (!targets.has(shape))
    targets.set(
      shape,
      Array.from({ length: cols * rows }, (_, i) => i).filter((i) => onObject(shape, cellPoint(i))),
    )
  return targets.get(shape)!
}
export function coverage(shape: string, cells: readonly number[]) {
  const target = targetCells(shape)
  const cleared = new Set(cells)
  return Math.min(1, target.filter((i) => cleared.has(i)).length / Math.ceil(target.length * 0.78))
}
export function brushSegment(from: Point, to: Point): number[] {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    length = dx * dx + dy * dy
  const cells: number[] = []
  const radius = 34
  const left = Math.max(0, Math.floor((Math.min(from.x, to.x) - radius) / pitch))
  const top = Math.max(0, Math.floor((Math.min(from.y, to.y) - radius) / pitch))
  const right = Math.min(cols - 1, Math.floor((Math.max(from.x, to.x) + radius) / pitch))
  const bottom = Math.min(rows - 1, Math.floor((Math.max(from.y, to.y) + radius) / pitch))
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) {
      const i = row * cols + col,
        p = cellPoint(i)
      const t = length
        ? Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.y - from.y) * dy) / length))
        : 0
      if (Math.hypot(p.x - from.x - t * dx, p.y - from.y - t * dy) <= radius) cells.push(i)
    }
  return cells
}
