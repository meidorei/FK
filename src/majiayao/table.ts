import { centroid, rotate, stride, vessel, type Seam, type Vec3 } from './vessel'
import type { Camera } from './render'

// Every piece is cut in the vessel's original coordinates. Sharing one rigid transform
// therefore fits an entire group exactly, including its thickness and both painted faces.
export type TablePose = { offset: Vec3; yaw: number; pitch: number; roll: number }
export type TableGroup = { ids: number[]; pose: TablePose }
export type ViewAngle = { yaw: number; pitch: number }
export const homeView = { yaw: 0.045, pitch: 0.99 }
export const identity: TablePose = { offset: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 }
const slots = [
  [-2.74, -1.02],
  [-0.94, -1.11],
  [0.91, -1.05],
  [2.75, -1.13],
  [-2.73, 1.09],
  [-0.93, 1.03],
  [0.94, 1.14],
  [2.72, 1.04],
]
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export function basis(yaw = 0, pitch = 0, roll = 0) {
  return new Float32Array([
    ...rotate([1, 0, 0], yaw, pitch, roll),
    ...rotate([0, 1, 0], yaw, pitch, roll),
    ...rotate([0, 0, 1], yaw, pitch, roll),
  ])
}
export function transform(p: Vec3, pose: TablePose): Vec3 {
  const v = rotate(p, pose.yaw, pose.pitch, pose.roll)
  return [v[0] + pose.offset[0], v[1] + pose.offset[1], v[2] + pose.offset[2]]
}
function inverse(v: Vec3, r: Float32Array): Vec3 {
  return [
    v[0] * r[0] + v[1] * r[1] + v[2] * r[2],
    v[0] * r[3] + v[1] * r[4] + v[2] * r[5],
    v[0] * r[6] + v[1] * r[7] + v[2] * r[8],
  ]
}
export function projectPoint(p: Vec3, camera: Camera, w: number, h: number): Vec3 {
  const v = rotate(
    [p[0] - camera.center[0], p[1] - camera.center[1], p[2] - camera.center[2]],
    camera.yaw,
    camera.pitch,
  )
  return [w / 2 + v[0] * h * camera.scale, h / 2 - v[1] * h * camera.scale, v[2]]
}
// Extreme vertices suffice for shadows and label bounds. Grounding uses the full mesh.
const outlines = new Map<number, Vec3[]>()
export function outline(id: number) {
  const saved = outlines.get(id)
  if (saved) return saved
  const v = vessel().meshes[id].vertices
  const extreme = new Map<string, Vec3>()
  for (let k = 0; k < 72; k++) {
    const y = 1 - (2 * k + 1) / 72,
      radius = Math.sqrt(1 - y * y)
    const x = radius * Math.cos(k * 2.39996),
      z = radius * Math.sin(k * 2.39996)
    let best = -Infinity,
      index = 0
    for (let i = 0; i < v.length; i += stride) {
      const d = x * v[i] + y * v[i + 1] + z * v[i + 2]
      if (d > best) {
        best = d
        index = i
      }
    }
    const p: Vec3 = [v[index], v[index + 1], v[index + 2]]
    extreme.set(p.join(','), p)
  }
  const points = [...extreme.values()]
  outlines.set(id, points)
  return points
}
export function groundPose(ids: number[], pose: TablePose): TablePose {
  const r = basis(pose.yaw, pose.pitch, pose.roll)
  let low = Infinity
  for (const id of ids) {
    const v = vessel().meshes[id].vertices
    for (let i = 0; i < v.length; i += stride)
      low = Math.min(low, r[1] * v[i] + r[4] * v[i + 1] + r[7] * v[i + 2])
  }
  return { ...pose, offset: [pose.offset[0], 0.012 - low, pose.offset[2]] }
}
const defaults = new Map<string, TablePose>()
export function defaultPose(ids: number[]) {
  const key = ids.join('.'),
    old = defaults.get(key)
  if (old) return old
  const id = ids[0],
    c = centroid(ids),
    [x, z] = slots[id]
  const yaw = id === 0 ? 0.55 : -Math.atan2(c[0], c[2])
  const pitch = id === 0 ? -2.05 : -0.96 + (id % 3) * 0.09,
    roll = ((id % 3) - 1) * 0.19
  const v = rotate(c, yaw, pitch, roll)
  const pose = groundPose(ids, { yaw, pitch, roll, offset: [x - v[0], 0, z - v[2]] })
  defaults.set(key, pose)
  return pose
}
export function tableGroups(groups: number[][], saved: Record<number, TablePose>): TableGroup[] {
  return groups.map((ids) => ({ ids, pose: saved[ids[0]] ?? defaultPose(ids) }))
}
export function sameGroup(a: number[], b: number[]) {
  return Array.isArray(b) && a.length === b.length && a.every((id, i) => id === b[i])
}
export function arrivalPose(id: number, onTable: TableGroup[]) {
  const normal = defaultPose([id]),
    preferred = slots[id]
  const occupied = onTable.flatMap((group) =>
    group.ids.map((i) => transform(vessel().meshes[i].center, group.pose)),
  )
  const clearance = ([x, z]: number[]) =>
    occupied.reduce((d, p) => Math.min(d, Math.hypot(p[0] - x, p[2] - z)), Infinity)
  if (clearance(preferred) >= 1.4) return normal
  const free = slots.reduce((best, slot) => (clearance(slot) > clearance(best) ? slot : best), preferred)
  const [x, y, z] = normal.offset
  return { ...normal, offset: [x + free[0] - preferred[0], y, z + free[1] - preferred[1]] as Vec3 }
}
// 从盘中点取时由中央向两侧错开。只平移新取出的片组，保留上次观察的朝向。
const seats = [
  [0, 0], [1.95, 0], [-1.95, 0],
  [0.98, -1.42], [-0.98, -1.42], [0.98, 1.38], [-0.98, 1.38],
  [2.94, -1.42], [-2.94, -1.42], [2.94, 1.38], [-2.94, 1.38],
]
export function placementPose(group: TableGroup, onTable: TableGroup[]): TablePose {
  const center = transform(centroid(group.ids), group.pose)
  const occupied = onTable.flatMap((g) =>
    g.ids.map((id) => transform(vessel().meshes[id].center, g.pose)),
  )
  const points = group.ids.map((id) => transform(vessel().meshes[id].center, group.pose))
  let best = seats[0], clearance = -Infinity
  for (const seat of seats) {
    let gap = Infinity
    for (const p of points)
      for (const q of occupied)
        gap = Math.min(gap, Math.hypot(seat[0] + p[0] - center[0] - q[0], seat[1] + p[2] - center[2] - q[2]))
    if (gap > clearance) {
      best = seat
      clearance = gap
    }
    if (gap >= 1.65) break
  }
  const [x, y, z] = group.pose.offset
  return { ...group.pose, offset: [x + best[0] - center[0], y, z + best[1] - center[2]] }
}
export function placeAtPointer(group: TableGroup, camera: Camera, w: number, h: number, x: number, y: number) {
  const [cx, cy] = projectPoint(transform(centroid(group.ids), group.pose), camera, w, h)
  const unit = camera.scale * h
  return moveOnTable(group, (x - cx) / unit, (y - cy) / unit, camera)
}
export function moveOnTable(group: TableGroup, screenX: number, screenY: number, view: ViewAngle): TablePose {
  const c = transform(centroid(group.ids), group.pose),
    sin = Math.sin(view.yaw),
    cos = Math.cos(view.yaw)
  const depth = screenY / Math.sin(view.pitch)
  const dx = clamp(c[0] + cos * screenX - sin * depth, -3.55, 3.55) - c[0]
  const dz = clamp(c[2] + sin * screenX + cos * depth, -2.05, 2.05) - c[2]
  const [x, y, z] = group.pose.offset
  return { ...group.pose, offset: [x + dx, y, z + dz] }
}
export function orientOnTable(group: TableGroup, angles: Pick<TablePose, 'yaw' | 'pitch' | 'roll'>): TablePose {
  const c = centroid(group.ids),
    before = transform(c, group.pose)
  const after = rotate(c, angles.yaw, angles.pitch, angles.roll)
  return groundPose(group.ids, { ...angles, offset: [before[0] - after[0], 0, before[2] - after[2]] })
}
export function turnOnTable(group: TableGroup, view: ViewAngle, yaw: number, pitch: number, roll = 0): TablePose {
  // 在屏幕坐标系中转动片组的三个基向量，再还原成案卷使用的 Z-X-Y 欧拉角。
  const turnAxis = (axis: Vec3) => {
    const world = rotate(axis, group.pose.yaw, group.pose.pitch, group.pose.roll)
    const screen = rotate(world, view.yaw, view.pitch)
    const turned = rotate(screen, yaw, pitch, roll)
    return rotate(rotate(turned, 0, -view.pitch), -view.yaw, 0)
  }
  const x = turnAxis([1, 0, 0]), y = turnAxis([0, 1, 0]), z = turnAxis([0, 0, 1])
  const cosPitch = Math.hypot(x[2], z[2])
  return orientOnTable(group, {
    yaw: cosPitch > 1e-8 ? Math.atan2(-x[2], z[2]) : 0,
    pitch: Math.atan2(y[2], cosPitch),
    roll: cosPitch > 1e-8 ? Math.atan2(-y[0], y[1]) : Math.atan2(x[1], x[0]),
  })
}
export function joinedGroup(anchor: TableGroup, movingIds: number[]): TableGroup {
  const ids = [...anchor.ids, ...movingIds].sort((a, b) => a - b)
  return { ids, pose: groundPose(ids, anchor.pose) }
}
export function raisedPose(pose: TablePose, view: ViewAngle): TablePose {
  // Lift along the viewing ray so that the point under the cursor stays under it.
  const lift = 0.11,
    forward = lift / Math.tan(view.pitch)
  const [x, y, z] = pose.offset
  return { ...pose, offset: [x - Math.sin(view.yaw) * forward, y + lift, z + Math.cos(view.yaw) * forward] }
}
const seamSamples = new WeakMap<Seam, Vec3[]>()
function samples(seam: Seam) {
  const cached = seamSamples.get(seam)
  if (cached) return cached
  const v = seam.lines,
    step = Math.max(1, Math.floor(v.length / 6 / 18)),
    points: Vec3[] = []
  for (let i = 0; i < v.length; i += step * 6) points.push([v[i], v[i + 1], v[i + 2]])
  points.push([v[v.length - 3], v[v.length - 2], v[v.length - 1]])
  seamSamples.set(seam, points)
  return points
}
// Compare short stretches on both copies of this specific break. Depth still counts
// when an orbit puts two unrelated ends on the same screen pixel.
const legacyRadius = 0.34
const maxSpatialGap = 1
export function snapRadii(pixelsPerUnit: number, touch: boolean) {
  const pixels = touch ? 48 : 40
  return {
    enter: Math.min(maxSpatialGap, pixels / pixelsPerUnit),
    leave: Math.min(maxSpatialGap, (pixels + 8) / pixelsPerUnit),
  }
}
export function fitDistance(seam: Seam, a: TablePose, b: TablePose, view: ViewAngle, tolerance?: number) {
  const radius = tolerance === undefined ? legacyRadius : tolerance
  if (!Number.isFinite(radius) || radius <= 0 || radius > maxSpatialGap) return Infinity
  const viewPoint = (p: Vec3, pose: TablePose) => rotate(transform(p, pose), view.yaw, view.pitch)
  const points = samples(seam),
    left = points.map((p) => viewPoint(p, a)),
    right = points.map((p) => viewPoint(p, b))
  const closestA = left.map(() => Infinity),
    closestB = right.map(() => Infinity)
  left.forEach((p, i) =>
    right.forEach((q, j) => {
      const plane = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
      const depth = p[2] - q[2]
      if (tolerance !== undefined && plane + depth * depth > maxSpatialGap ** 2) return
      // 旧记录按原有的加权深度重放。新记录先核验三维距离，再比较屏幕上两段断缘的距离。
      const d = tolerance === undefined ? plane + (depth * 0.22) ** 2 : plane
      closestA[i] = Math.min(closestA[i], d)
      closestB[j] = Math.min(closestB[j], d)
    }),
  )
  const stretch = (distances: number[]) => {
    distances.sort((x, y) => x - y)
    const n = Math.max(2, Math.ceil(distances.length / 4))
    return distances.slice(0, n).reduce((sum, d) => sum + d, 0) / n
  }
  const gap = Math.sqrt(Math.max(stretch(closestA), stretch(closestB)))
  return gap <= radius ? gap : Infinity
}
export type Fit = { seam: Seam; target: TableGroup; distance: number; tolerance: number }
export function nearestFit(
  moving: TableGroup, groups: TableGroup[], view: ViewAngle, radii: ReturnType<typeof snapRadii>, previous?: Fit,
) {
  let best: Fit | undefined
  for (const seam of vessel().seams) {
    const a = moving.ids.includes(seam.a),
      b = moving.ids.includes(seam.b)
    if (a === b) continue
    const target = groups.find((g) => g.ids.includes(a ? seam.b : seam.a))
    if (!target) continue
    const held = previous?.seam === seam && sameGroup(target.ids, previous.target.ids)
    const tolerance = held ? radii.leave : radii.enter
    const distance = fitDistance(seam, moving.pose, target.pose, view, tolerance)
    if (!Number.isFinite(distance)) continue
    const fit = { seam, target, distance, tolerance }
    if (held) return fit
    if (!best || distance < best.distance) best = fit
  }
  return best
}
// Two-sided ray/triangle intersection in object space. Comparing ray distances across
// all groups also picks the front piece in the software renderer and through handle holes.
export function pickPiece(groups: TableGroup[], camera: Camera, w: number, h: number, x: number, y: number, meshes = vessel().meshes) {
  const cameraBasis = basis(camera.yaw, camera.pitch),
    unit = h * camera.scale
  const from = inverse([(x - w / 2) / unit, (h / 2 - y) / unit, 12], cameraBasis)
  const direction = inverse([0, 0, -1], cameraBasis)
  let nearest = Infinity,
    picked: number | undefined
  for (const { ids, pose } of groups) {
    const r = basis(pose.yaw, pose.pitch, pose.roll)
    const [ox, oy, oz] = inverse(from.map((v, i) => v + camera.center[i] - pose.offset[i]) as Vec3, r)
    const [dx, dy, dz] = inverse(direction, r)
    for (const id of ids) {
      const v = meshes[id].vertices
      for (let i = 0; i < v.length; i += stride * 3) {
        const j = i + stride,
          k = j + stride
        const ax = v[j] - v[i],
          ay = v[j + 1] - v[i + 1],
          az = v[j + 2] - v[i + 2]
        const bx = v[k] - v[i],
          by = v[k + 1] - v[i + 1],
          bz = v[k + 2] - v[i + 2]
        const px = dy * bz - dz * by,
          py = dz * bx - dx * bz,
          pz = dx * by - dy * bx
        const det = ax * px + ay * py + az * pz
        if (Math.abs(det) < 1e-10) continue
        const sx = ox - v[i],
          sy = oy - v[i + 1],
          sz = oz - v[i + 2]
        const u = (sx * px + sy * py + sz * pz) / det
        if (u < 0 || u > 1) continue
        const qx = sy * az - sz * ay,
          qy = sz * ax - sx * az,
          qz = sx * ay - sy * ax
        const t = (dx * qx + dy * qy + dz * qz) / det
        if (t < 0 || u + t > 1) continue
        const depth = (bx * qx + by * qy + bz * qz) / det
        if (depth >= 0 && depth < nearest) {
          nearest = depth
          picked = id
        }
      }
    }
  }
  return picked
}
