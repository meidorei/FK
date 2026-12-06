import type { WorldPoint, Station } from './dive'
import type { BedPoint } from './baseline'

export type Vec = WorldPoint
export type Color = readonly [number, number, number]
export interface Face {
  points: Vec[]
  color: Color
  shade: number
  normal: Vec
  center: Vec
  material?: number
  timber?: Station
}
export interface Tape {
  site: Station
  foot: number
  anchor: BedPoint
}
export const fog: Color = [28, 57, 54]
export const brass: Color = [191, 152, 68]
export const bone: Color = [205, 204, 174]
export const black: Color = [46, 53, 44]
export function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function face(points: Vec[], color: Color): Face {
  const [a, b, c] = points
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2]
  const vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2]
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx
  const normal = Math.hypot(nx, ny, nz) || 1
  const shade = 0.63 + 0.37 * Math.abs((ny * 0.86 - nx * 0.46 - nz * 0.22) / normal)
  const center = [0, 1, 2].map((i) => points.reduce((n, p) => n + p[i], 0) / points.length) as [
    number,
    number,
    number,
  ]
  return { points, color, shade, center, normal: [nx / normal, ny / normal, nz / normal] }
}
export function strip(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
  width: number,
  color: Color,
) {
  const length = Math.hypot(x2 - x1, z2 - z1) || 1
  const dx = (((z2 - z1) / length) * width) / 2,
    dz = (((x1 - x2) / length) * width) / 2
  return face(
    [
      [x1 - dx, y, z1 - dz],
      [x1 + dx, y, z1 + dz],
      [x2 + dx, y, z2 + dz],
      [x2 - dx, y, z2 - dz],
    ],
    color,
  )
}
