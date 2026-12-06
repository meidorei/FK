import { water, type Pose } from './dive'

export interface BedPoint {
  east: number
  north: number
}
export interface Baseline {
  a: BedPoint
  b?: BedPoint
  inherited?: boolean
  refitted?: boolean
}
export const lineLength = water.baselineLength
export const referenceLine: Baseline = {
  a: { east: 0, north: 0 },
  b: { east: 0, north: lineLength },
  inherited: true,
}
export const bedDistance = (a: BedPoint, b: BedPoint) => Math.hypot(b.east - a.east, b.north - a.north)
export const bearingOf = (a: BedPoint, b: BedPoint) => Math.atan2(b.east - a.east, b.north - a.north)
export const reelPoint = (p: Pose): BedPoint => ({
  east: p.x + 0.28 * Math.sin(p.yaw),
  north: p.z + 0.28 * Math.cos(p.yaw),
})
function bearing(line: Baseline | null) {
  return line?.b ? bearingOf(line.a, line.b) : 0
}
export function fromLine(line: Baseline | null, along: number, across = 0): BedPoint {
  const a = line?.a ?? referenceLine.a,
    angle = bearing(line)
  return {
    east: a.east + along * Math.sin(angle) + across * Math.cos(angle),
    north: a.north + along * Math.cos(angle) - across * Math.sin(angle),
  }
}
export function onLine(line: Baseline | null, point: BedPoint) {
  const a = line?.a ?? referenceLine.a,
    angle = bearing(line)
  const x = point.east - a.east,
    z = point.north - a.north
  return {
    along: x * Math.sin(angle) + z * Math.cos(angle),
    across: x * Math.cos(angle) - z * Math.sin(angle),
  }
}
export function tautEnd(a: BedPoint, towards: BedPoint): BedPoint {
  const angle = bearingOf(a, towards)
  return { east: a.east + lineLength * Math.sin(angle), north: a.north + lineLength * Math.cos(angle) }
}
export function lineEnds(line: Baseline | null): [BedPoint, string][] {
  if (!line) return []
  return line.b
    ? [
        [line.a, '0 m'],
        [line.b, lineLength + ' m'],
      ]
    : [[line.a, '0 m']]
}
