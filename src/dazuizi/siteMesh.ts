import { GRID_H, GRID_W, type Sample } from '../excavation/brush'
import { catalog, plan, sitePoint } from './plan'
import { portableMesh } from './specimenGeometry'
import { vesselModel } from './geometry'
import { localPoint, portableFind, worldPoint, type Area, type FindKind, type Locus } from './landscape'

export type V3 = [number, number, number]
export type Face = { p: [V3, V3, V3]; color: number; vertexColors?: [number, number, number] }
export type Mesh = Face[]
const tau = 2 * Math.PI
export const noise = (n: number) => {
  const k = Math.sin(n * 91.73 + 11.4) * 43758.5453
  return k - Math.floor(k)
}
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const rgb = (r: number, g: number, b: number) =>
  (Math.round(clamp(r / 255) * 255) << 16) |
  (Math.round(clamp(g / 255) * 255) << 8) |
  Math.round(clamp(b / 255) * 255)
function tone(c: number, k: number) {
  return rgb((c >> 16) * k, ((c >> 8) & 255) * k, (c & 255) * k)
}
function blend(a: number, b: number, t: number) {
  return rgb(
    (a >> 16) * (1 - t) + (b >> 16) * t,
    ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t,
    (a & 255) * (1 - t) + (b & 255) * t,
  )
}
function tri(m: Mesh, a: V3, b: V3, c: V3, col: number, lit = false) {
  if (lit) {
    const u = b.map((v, i) => v - a[i]),
      v = c.map((n, i) => n - a[i])
    let x = u[1] * v[2] - u[2] * v[1],
      y = u[2] * v[0] - u[0] * v[2],
      z = u[0] * v[1] - u[1] * v[0]
    if (y < 0) {
      x = -x
      y = -y
      z = -z
    }
    const n = Math.hypot(x, y, z) || 1
    col = tone(col, 0.66 + 0.42 * Math.max(0, (-0.52 * x + 0.8 * y - 0.3 * z) / n))
  }
  m.push({ p: [a, b, c], color: col })
}
function quad(m: Mesh, a: V3, b: V3, c: V3, d: V3, col: number, lit = false) {
  tri(m, a, b, c, col, lit)
  tri(m, a, c, d, col, lit)
}
export function groundY(x: number, z: number) {
  return 3.1 + 0.013 * z - 0.009 * x + 0.32 * Math.sin(x * 0.066 + z * 0.028) + 0.17 * Math.cos(z * 0.115)
}
const at = (x: number, z: number, h = 0): V3 => [x, groundY(x, z) + h, z]
function seedRing(
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  seed: number,
  n: number,
  rough: number,
): V3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (tau * i) / n,
      r = 1 + rough * (noise(i + seed) - 0.5)
    return [x + rx * r * Math.cos(a), y, z + rz * r * Math.sin(a)]
  })
}
function disk(m: Mesh, x: number, y: number, z: number, rx: number, rz: number, c: number, seed = 1) {
  const r = seedRing(x, y, z, rx, rz, seed, 14, 0.09)
  r.forEach((p, i) => tri(m, [x, y, z], p, r[(i + 1) % r.length], c))
}
function strip(m: Mesh, a: V3[], b: V3[], c: number, lit = false) {
  a.forEach((p, i) => {
    const j = (i + 1) % a.length
    quad(m, p, a[j], b[j], b[i], c, lit)
  })
}
function pebble(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  h: number,
  seed: number,
  col: number,
) {
  const b = seedRing(x, y, z, rx, rz, seed, 7, 0.35)
  const mid = b.map(([px, , pz], i): V3 => [px, y + h * (0.46 + 0.17 * noise(seed + 2 * i)), pz])
  const cap = b.map(([px, , pz], i): V3 => [
    x + (px - x) * 0.62,
    y + h * (0.84 + 0.16 * noise(seed + i * 3)),
    z + (pz - z) * 0.61,
  ])
  strip(m, b, mid, tone(col, 0.85), true)
  strip(m, mid, cap, col, true)
  cap.forEach((p, i) =>
    tri(m, p, cap[(i + 1) % 7], [x, y + h, z], tone(col, 0.99 + 0.055 * noise(seed + i)), true),
  )
}
function ribbon(m: Mesh, a: V3, b: V3, width: number, c: number) {
  const x = b[0] - a[0],
    z = b[2] - a[2],
    k = width / (Math.hypot(x, z) || 1)
  quad(
    m,
    [a[0] - z * k, a[1], a[2] + x * k],
    [a[0] + z * k, a[1], a[2] - x * k],
    [b[0] + z * k, b[1], b[2] - x * k],
    [b[0] - z * k, b[1], b[2] + x * k],
    c,
  )
}
function timber(m: Mesh, a: V3, b: V3, radius: number, color: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const horizontal = Math.hypot(dx, dz),
    len = Math.hypot(horizontal, dy)
  if (horizontal < 0.001) return
  const s: V3 = [dz / horizontal, 0, -dx / horizontal]
  const t: V3 = [(-dx * dy) / (horizontal * len), horizontal / len, (-dz * dy) / (horizontal * len)]
  const end = (p: V3): V3[] =>
    Array.from({ length: 6 }, (_, i) => {
      const u = Math.cos((tau * i) / 6) * radius,
        v = Math.sin((tau * i) / 6) * radius
      return [p[0] + u * s[0] + v * t[0], p[1] + v * t[1], p[2] + u * s[2] + v * t[2]]
    })
  strip(m, end(a), end(b), color, true)
}
function coast(a: number, area: Area): Sample {
  const r = 1 + 0.035 * Math.cos(a * 3 - 0.15) + 0.04 * Math.sin(a * 5) + 0.024 * Math.sin(a * 13)
  const c = Math.cos(a),
    s = Math.sin(a)
  return area === 1
    ? [r * c * (c < 0 ? 55 + 65 * Math.max(0, 1 - Math.abs(s) * 2.4) : 44), r * s * (s < 0 ? 43 : 45) + 2 * c]
    : [r * c * (c < 0 ? 21 : 17), r * s * 15]
}
function withinField(x: number, z: number, area: Area) {
  if (area === 2) return Math.abs(x) < 8 && Math.abs(z) < 2.9
  return Math.abs(x + 1) < 26 && z > -32 && z < 32 && !(x < -16 && z < -18) && !(x > 13 && z > 17)
}
const terrainCache = new Map<Area, Mesh>()
export function terrain(area: Area): Mesh {
  const cached = terrainCache.get(area)
  if (cached) return cached
  const m: Mesh = [],
    n = 112,
    sea = -3.4,
    ring = (s: number, fn: (x: number, z: number, i: number) => number): V3[] =>
      Array.from({ length: n }, (_, i) => {
        const [cx, cz] = coast((tau * i) / n, area),
          x = cx * s,
          z = cz * s
        return [x, fn(x, z, i), z]
      })
  quad(
    m,
    [-310, sea - 0.22, -310],
    [310, sea - 0.22, -310],
    [310, sea - 0.22, 310],
    [-310, sea - 0.22, 310],
    0x83a99f,
  )
  const top = ring(1, groundY),
    beach = ring(1.07, () => sea + 0.42),
    water = ring(1.102, () => sea + 0.06)
  const topLayers = 18
  let prev = ring(0.001, groundY)
  for (let j = 1; j <= topLayers; j++) {
    const next = ring(j / topLayers, groundY)
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        p = next[i],
        x = p[0],
        z = p[2]
      const heath = clamp(
        0.48 +
          0.25 * Math.sin(x * 0.21) +
          0.16 * Math.cos(z * 0.37 + x * 0.18) +
          0.13 * Math.sin(z * 0.51 - x * 0.29),
      )
      const c = blend(0x8c8d64, 0xa5a678, heath)
      quad(m, prev[i], next[i], next[k], prev[k], tone(c, 0.991 + 0.017 * noise(i + j * 61)))
    }
    prev = next
  }
  const ledge = ring(1.022, (x, z, i) => groundY(x, z) - 1.15 - 0.8 * noise(i))
  const seam = ring(1.037, (_x, _z, i) => sea + 2 + 0.45 * noise(i))
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      k = 0.83 + 0.23 * noise(i)
    quad(m, top[i], top[j], ledge[j], ledge[i], tone(0xad986f, k), true)
    quad(m, ledge[i], ledge[j], seam[j], seam[i], tone(0x928477, k), true)
    quad(m, seam[i], seam[j], beach[j], beach[i], tone(0x9b9a86, k), true)
    quad(m, beach[i], beach[j], water[j], water[i], tone(0xc5bca0, k))
  }
  const near = ring(1.19, () => sea - 0.12),
    far = ring(1.55, () => sea - 0.17)
  strip(m, water, near, 0x91b6a7)
  strip(m, near, far, 0x81a899)
  // Broken surf lines follow the shoreline, including the near-facing cliff toe.
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      w = water[i],
      v = water[k]
    if (noise(i * 2) > 0.24)
      ribbon(
        m,
        [w[0] * 1.012, sea + 0.09, w[2] * 1.012],
        [v[0] * 1.012, sea + 0.09, v[2] * 1.012],
        0.075,
        0xd5dfc9,
      )
    if (noise(i + 7) > 0.52)
      pebble(
        m,
        w[0] * 1.025,
        sea + 0.03,
        w[2] * 1.025,
        0.25 + noise(i) * 0.69,
        0.28 + noise(i + 3) * 0.5,
        0.28 + noise(i + 5) * 0.53,
        i,
        0x8c9586,
      )
  }
  for (let i = 0; i < 1700; i++) {
    const a = noise(i * 2 + 2) * tau,
      r = Math.sqrt(noise(i * 3 + 8)) * 0.992,
      [cx, cz] = coast(a, area),
      x = cx * r,
      z = cz * r
    if (withinField(x, z, area)) {
      if (i % 4 === 0) {
        const s = 0.05 + noise(i + 1) * 0.16
        tri(m, at(x, z, 0.015), at(x + s, z + 0.02, 0.016), at(x + s * 0.4, z + s * 0.24, 0.016), 0x978561)
      }
    } else {
      const s = 0.3 + 0.62 * noise(i + 11),
        col = tone(0x87885e, 0.85 + noise(i + 19) * 0.3)
      tri(m, at(x - s, z), at(x + s, z - 0.14), at(x + 0.2 * s, z + 0.65 * s, 0.12 * s), col)
    }
  }
  // Rectangular cuts follow the survey grid. Coast rings carry only the unexcavated ground.
  for (let x = -30; x <= 30; x += 5)
    for (let z = -35; z <= 35; z += 5)
      if (withinField(x + 2.5, z + 2.5, area)) {
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 4; b++) {
            const xx = x + a * 1.25,
              zz = z + b * 1.25,
              soil = tone(0xb49a74, 0.99 + 0.017 * Math.sin(xx * 0.13 + zz * 0.16))
            quad(
              m,
              at(xx, zz, 0.042),
              at(xx + 1.25, zz, 0.042),
              at(xx + 1.25, zz + 1.25, 0.042),
              at(xx, zz + 1.25, 0.042),
              soil,
            )
          }
        ribbon(m, at(x, z, 0.073), at(x + 5, z, 0.073), 0.022, 0xc7b590)
        ribbon(m, at(x, z, 0.073), at(x, z + 5, 0.073), 0.022, 0xc7b590)
      }
  for (let i = 0; i < 1300; i++) {
    const a = tau * noise(i + 4),
      [cx, cz] = coast(a, area),
      r = 1.13 + noise(i + 13) * 2.8,
      x = cx * r,
      z = cz * r
    ribbon(
      m,
      [x, sea + 0.01, z],
      [x + 0.28 + noise(i + 7) * 1.9, sea + 0.01, z - 0.07],
      0.018 + noise(i + 17) * 0.037,
      noise(i + 12) > 0.52 ? 0xa7c1af : 0x789f96,
    )
  }
  terrainCache.set(area, m)
  return m
}

const fieldJars = new Map<number, Mesh>()
function fieldJar(index: number): Mesh {
  const cached = fieldJars.get(index)
  if (cached) return cached
  const mesh: Mesh = []
  const { data } = vesselModel(index, true)
  const span = 0.36 * catalog.jars[index].size
  for (let i = 0; i < data.length; i += 30) {
    const p = (j: number): V3 => [data[j] / span, data[j + 1] / span, data[j + 2] / span]
    tri(mesh, p(i), p(i + 10), p(i + 20), rgb(255 * data[i + 6], 255 * data[i + 7], 255 * data[i + 8]), true)
  }
  fieldJars.set(index, mesh)
  return mesh
}
export function specimenMesh(m: Mesh, kind: FindKind, x: number, y: number, z: number, s: number, index = 0) {
  const seed = index + 4
  if (portableFind(kind)) {
    const model = kind === 'grain' ? fieldJar(index) : portableMesh(kind, true)
    const world = (p: V3): V3 => [x + s * p[0], y + s * p[1], z + s * p[2]]
    for (const { p, color, vertexColors } of model)
      m.push({ p: [world(p[0]), world(p[1]), world(p[2])], color, vertexColors })
    return
  }
  if (kind === 'posts' || kind === 'postRing' || kind === 'mapDots') {
    disk(m, x, y + 0.012, z, s * 0.7, s * 0.62, 0x64543d)
    disk(m, x, y + 0.015, z, s * 0.4, s * 0.36, 0x453d2e)
    return
  }
  if (kind === 'clayFloor') {
    disk(m, x, y + 0.013, z, s * 1.2, s * 0.83, 0xb99a59, seed)
    disk(m, x + s * 0.09, y + 0.016, z, s * 0.81, s * 0.68, 0xc1a261, seed)
    return
  }
  if (kind === 'burnt') {
    for (let i = 0; i < 5; i++)
      pebble(
        m,
        x + (noise(i + seed) - 0.5) * s,
        y,
        z + (noise(i + seed + 7) - 0.5) * s,
        s * 0.42,
        s * 0.26,
        s * (0.16 + 0.12 * noise(i)),
        i,
        0x9f6041,
      )
    return
  }
  const flat = kind === 'paving'
  pebble(m, x, y, z, s, 0.74 * s, (flat ? 0.29 : 0.64) * s, seed, 0x8c8470)
}
export const specimenSize = (kind: FindKind) =>
  kind === 'grain'
    ? 0.26
    : kind === 'posts' || kind === 'postRing' || kind === 'mapDots'
      ? 0.14
      : kind === 'stonework'
        ? 0.39
        : kind === 'paving' || kind === 'clayFloor'
          ? 0.35
          : 0.22
export function depthAt(depth: Uint8Array, u: number, v: number) {
  const x = Math.max(0, Math.min(GRID_W - 1, u * GRID_W - 0.5)),
    z = Math.max(0, Math.min(GRID_H - 1, v * GRID_H - 0.5))
  const col = Math.floor(x),
    row = Math.floor(z),
    right = Math.min(GRID_W - 1, col + 1),
    below = Math.min(GRID_H - 1, row + 1)
  const top = depth[row * GRID_W + col] * (1 - x + col) + depth[row * GRID_W + right] * (x - col)
  const bottom = depth[below * GRID_W + col] * (1 - x + col) + depth[below * GRID_W + right] * (x - col)
  return (top * (1 - z + row) + bottom * (z - row)) / 255
}
const buildingMeshes = new Map<string, Mesh>()
export function hasHouseModel(l: Locus) {
  return (
    l.id.startsWith('F') &&
    (l.id === 'F34' ||
      l.id === 'F35' ||
      l.shape.startsWith('stone') ||
      l.features.some((f) => ['posts', 'postRing', 'innerWall', 'threshold', 'stonework'].includes(f.key)))
  )
}
/** A cutaway for reading the recorded plan. Only recorded postholes receive uprights. */
export function houseModel(l: Locus, detail: boolean): Mesh {
  const key = l.id + (detail ? '/near' : '/wide'),
    cached = buildingMeshes.get(key)
  if (cached) return cached
  const m: Mesh = []
  const point = (uv: Sample, h: number) => {
    const [x, z] = worldPoint(l, uv)
    return at(x, z, h)
  }
  const stone = l.shape.startsWith('stone'),
    base = 0.16
  const entry = l.features.find((f) => f.key === 'threshold'),
    gate = entry?.points[Math.floor(entry.points.length / 2)]
  const edge = l.boundary
  const slope = l.id === 'F13' || l.id === 'F22' ? 0.8 : 0.92
  const foot = ([u, v]: Sample): Sample => [0.5 + (u - 0.5) * slope, 0.5 + (v - 0.5) * slope]
  const distance = (a: Sample, b: Sample) => Math.hypot((a[0] - b[0]) * l.w, (a[1] - b[1]) * l.d)
  const clearGate = (uv: Sample) => !gate || distance(uv, gate) > 0.5
  for (let i = 0; i < edge.length - (l.open ? 1 : 0); i++) {
    const a = edge[i],
      b = edge[(i + 1) % edge.length]
    if (!l.open)
      tri(m, point([0.5, 0.5], base), point(a, base), point(b, base), l.id === 'F5' ? 0xc8ac6d : 0xbda581)
    if (!clearGate(a) || !clearGate(b)) continue
    const wallTop =
      l.id === 'F23' && a[0] > 0.67 ? 0.79 : stone ? 0.28 : l.id === 'F2' ? 0.45 : l.id === 'F34' ? 0.2 : 0.3
    if (stone && i % 2 === 0) {
      if ((l.id === 'F17' && i % 6 !== 0) || (l.id === 'F5' && ((i > 10 && i < 22) || i > 37))) continue
      const [x, , z] = point(a, base),
        k = i + Number(l.id.slice(1)) * 17
      const courses = l.id === 'F23' && a[0] > 0.67 ? 3 : 1
      for (let j = 0; j < courses; j++)
        pebble(
          m,
          x,
          groundY(x, z) + base + j * (wallTop / courses) * 0.89,
          z,
          0.25 + 0.055 * noise(k),
          0.24,
          wallTop / courses + 0.02,
          k + j,
          tone(0x999887, 0.92 + 0.12 * noise(k + j)),
        )
    } else if (!stone) {
      const h = base + wallTop * (0.78 + 0.22 * noise(i + 8))
      quad(
        m,
        point(foot(a), base),
        point(foot(b), base),
        point(b, h),
        point(a, h),
        tone(0xa28560, 0.97 + noise(i) * 0.06),
        true,
      )
      ribbon(m, point(a, h), point(b, h), 0.065, 0xbfa17a)
      if (l.id === 'F29' && a[0] < 0.26 && i % 2 === 0) {
        const [x, y, z] = point(a, base)
        pebble(m, x, y, z, 0.24, 0.19, 0.17, i, 0x979482)
      }
    }
  }
  const inner = l.features.find((f) => f.key === 'innerWall')
  if (l.id === 'F35') {
    const record = catalog.settlement.houses.lower,
      scale = record.scaleBarM / (record.scaleBarPx[1] - record.scaleBarPx[0])
    const floor = record.floorPx.map(([x, z]): V3 =>
      at(l.x + (x - record.originPx[0]) * scale, l.z + (z - record.originPx[1]) * scale, base + 0.014),
    )
    floor.forEach((a, i) => ribbon(m, a, floor[(i + 1) % floor.length], 0.042, 0x8b7154))
  }
  if (inner)
    inner.points.forEach((a, i, points) => {
      if (l.open && i === points.length - 1) return
      const b = points[(i + 1) % points.length]
      quad(m, point(a, base), point(b, base), point(b, 0.32), point(a, 0.32), 0x987658, true)
      ribbon(m, point(a, 0.32), point(b, 0.32), 0.065, 0xc0a17b)
    })
  if (entry) {
    const start = point(entry.points[0], base + 0.015),
      end = point(entry.points.at(-1)!, base + 0.045)
    ribbon(m, start, end, 0.35, 0xb18e65)
    if (l.features.some((f) => f.key === 'paving'))
      entry.points.forEach((p, i) => {
        const [x, y, z] = point(p, base + 0.035)
        pebble(m, x, y, z, 0.29, 0.22, 0.07, i, 0xaba894)
      })
  }
  const holes = l.features.find((f) => f.key === 'posts' || f.key === 'postRing')
  if (holes) {
    // Heights and the joining timbers are teaching hypotheses; the cut leaves the floor readable.
    const tops: V3[] = []
    holes.points.forEach((p, i) => {
      const [x, y, z] = point(p, base + 0.012)
      const back = p[1] < 0.52
      const h = back ? 1.25 + 0.16 * noise(i + 4) : 0.26
      const r = holes.points.length > 20 ? 0.052 : 0.077
      if (detail) disk(m, x, y + 0.002, z, r * 1.75, r * 1.65, 0x907651, i)
      const bottom = seedRing(x, y, z, r, r, i, detail ? 8 : 5, 0.14)
      const top = bottom.map(([x, y, z]): V3 => [x, y + h, z])
      strip(m, bottom, top, 0x846143, true)
      top.forEach((a, j) => tri(m, a, top[(j + 1) % top.length], [x, y + h, z], 0xc3a47a))
      if (back) tops.push([x, y + h, z])
    })
    if (tops.length >= 3 && !l.open) {
      const sorted = tops.sort(
        (a, b) => Math.atan2(a[2] - l.z, a[0] - l.x) - Math.atan2(b[2] - l.z, b[0] - l.x),
      )
      const crest: V3 = [l.x, groundY(l.x, l.z) + 2.17, l.z]
      const stride = Math.max(1, Math.ceil(sorted.length / 8))
      sorted.slice(1).forEach((b, i) => {
        const a = sorted[i]
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) > Math.max(l.w, l.d) * 0.46) return
        timber(m, a, b, 0.065, 0x7b5a3a)
        if (i % stride === 0) timber(m, a, crest, 0.048, 0x96754d)
        // Leave the last bay open so the load path from the rafters to the posts can be followed.
        if (i % stride === 0 && i + stride < sorted.length - 1) {
          const next = sorted[i + stride]
          const end = (a: V3, t: number): V3 => [
            a[0] + (crest[0] - a[0]) * t,
            a[1] + (crest[1] - a[1]) * t,
            a[2] + (crest[2] - a[2]) * t,
          ]
          timber(m, end(a, 0.47), end(next, 0.47), 0.029, 0x94754a)
          const courses = detail ? 3 : 2
          for (let row = 0; row < courses; row++) {
            const low = -0.13 + (row * 0.89) / courses,
              high = low + 0.89 / courses + 0.035
            const lift = 0.05 + 0.018 * row
            const strawBase = (f: number): V3 => [
              a[0] + (next[0] - a[0]) * f,
              a[1] + (next[1] - a[1]) * f + lift,
              a[2] + (next[2] - a[2]) * f,
            ]
            const tufts = detail ? Math.max(4, Math.ceil(Math.hypot(a[0] - next[0], a[2] - next[2]) * 11)) : 3
            for (let j = 0; j < tufts; j++) {
              const k = i * 83 + row * 37 + j,
                lag = 0.055 * noise(k),
                left = strawBase(j / tufts),
                right = strawBase((j + 1) / tufts)
              quad(
                m,
                end(left, low - lag),
                end(right, low - lag * 0.8),
                end(right, high),
                end(left, high),
                tone(0xb69c62, 0.84 + 0.23 * noise(k + 2)),
                true,
              )
            }
          }
        }
      })
    }
  }
  buildingMeshes.set(key, m)
  return m
}
export function locusMesh(l: Locus, depth: Uint8Array, detail: boolean): Mesh {
  const m: Mesh = [],
    hasSoil = depth.some(Boolean),
    wall = l.shape === 'wall',
    seed = Number(l.id.slice(1)) || 9
  const p = (uv: Sample, h: number): V3 => {
    const [x, z] = worldPoint(l, uv)
    return at(x, z, h)
  }
  const round = l.shape.toLowerCase().includes('rect') ? 4 : 2
  const cover = (u: number, v: number) =>
    wall || (l.open && l.id !== 'F26' && l.id !== 'F27')
      ? 0
      : 0.215 *
        clamp((0.35 - (Math.abs(u - 0.5) ** round + Math.abs(v - 0.5) ** round) ** (1 / round)) / 0.11)
  const height = (u: number, v: number) => 0.086 + cover(u, v) * (1 - depthAt(depth, u, v))
  if (!wall) {
    const edge = l.boundary
    edge.forEach((a, i) => {
      if (l.open && i === edge.length - 1) return
      const b = edge[(i + 1) % edge.length],
        d = depthAt(depth, ...a)
      const inner: Sample = [0.5 + (a[0] - 0.5) * 0.92, 0.5 + (a[1] - 0.5) * 0.92],
        innerB: Sample = [0.5 + (b[0] - 0.5) * 0.92, 0.5 + (b[1] - 0.5) * 0.92]
      const outside: Sample = [0.5 + (a[0] - 0.5) * 1.09, 0.5 + (a[1] - 0.5) * 1.09],
        outsideB: Sample = [0.5 + (b[0] - 0.5) * 1.09, 0.5 + (b[1] - 0.5) * 1.09]
      quad(m, p(outside, 0.048), p(outsideB, 0.048), p(b, 0.088), p(a, 0.088), 0xb39b75)
      quad(
        m,
        p(a, 0.088 + d * 0.14),
        p(b, 0.088 + d * 0.14),
        p(innerB, 0.064),
        p(inner, 0.064),
        blend(0xa88d65, 0x766047, d),
      )
      if (!l.open) tri(m, p(inner, 0.076), p(innerB, 0.076), p([0.5, 0.5], 0.076), 0xb39a76)
    })
  }
  if (detail || hasSoil) {
    const nx = detail ? 68 : 23,
      nz = detail ? 46 : 17
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const u = (i + 0.5) / nx,
          v = (j + 0.5) / nz,
          d = depthAt(depth, u, v)
        if (d < 0.005 && cover(u, v) < 0.012) continue
        const soil = blend(0xb49a74, wall ? 0x917751 : 0x876c4e, d * 0.88)
        const a = i / nx,
          b = j / nz,
          xx = (i + 1) / nx,
          zz = (j + 1) / nz
        const shade = 1 + Math.max(-0.12, Math.min(0.1, (height(a, b) - height(xx, zz)) * 0.95))
        quad(
          m,
          p([a, b], height(a, b)),
          p([xx, b], height(xx, b)),
          p([xx, zz], height(xx, zz)),
          p([a, zz], height(a, zz)),
          tone(soil, shade * (0.99 + 0.02 * noise(i + j * nx + seed))),
        )
      }
  }
  if (wall) {
    l.trace.slice(1).forEach((b, i) => {
      if (l.id === 'WA' && i === 7) return
      const a = l.trace[i],
        pa = worldPoint(l, a),
        pb = worldPoint(l, b),
        dx = pb[0] - pa[0],
        dz = pb[1] - pa[1],
        len = Math.hypot(dx, dz),
        n = Math.ceil(len / 0.6)
      for (let j = 0; j < n; j++)
        for (let row = 0; row < 2; row++) {
          const k = i * 97 + j * 3 + row,
            t = (j + 0.3 * row) / n,
            s = (row - 0.5) * 0.52 + (noise(k) - 0.5) * 0.16
          const x = pa[0] + dx * t - (dz / len) * s,
            z = pa[1] + dz * t + (dx / len) * s,
            [u, v] = localPoint(l, x, z),
            d = depthAt(depth, u, v)
          const clue =
            (i === 0 && j < 2) ||
            (i === Math.floor(l.trace.length / 2) && j < 2) ||
            (i === l.trace.length - 2 && j === 0)
          if (!clue && d < 0.09) continue
          const h = clue ? 0.13 + 0.36 * d : 0.43 * d
          pebble(m, x, groundY(x, z) + 0.108, z, 0.34, 0.29, h, k, tone(0x989482, 0.88 + 0.22 * noise(k)))
        }
    })
    return m
  }
  if (l.id === 'F3' && (detail || hasSoil)) {
    for (const mark of plan.finds.filter((f) => !catalog.jars.some((j) => j.planMark === f.id))) {
      const p = sitePoint(mark.pixel),
        [u, v] = localPoint(l, l.x + p.x, l.z + p.z)
      if (depthAt(depth, u, v) > 0.5)
        pebble(
          m,
          l.x + p.x,
          groundY(l.x + p.x, l.z + p.z) + 0.12,
          l.z + p.z,
          0.055,
          0.043,
          0.038,
          mark.id,
          0x977251,
        )
    }
  }
  for (const f of l.features.slice(1)) {
    if (['innerWall', 'threshold', 'cutEdge', 'mapEdge'].includes(f.key)) {
      const isThreshold = f.key === 'threshold'
      const closed = f.key === 'innerWall' && !l.open
      const path = closed ? [...f.points, f.points[0]] : f.points
      path.slice(1).forEach((b, i) => {
        const a = path[i],
          d = (depthAt(depth, ...a) + depthAt(depth, ...b)) / 2
        if (d < 0.09 && i !== 0) return
        const h = d < 0.09 ? height(...a) + 0.013 : 0.12 + 0.09 * d
        const start = p(a, h),
          end = p(b, h)
        const dx = end[0] - start[0],
          dz = end[2] - start[2],
          len = Math.hypot(dx, dz) || 1
        const offset = (v: V3, side: number, dy: number): V3 => [
          v[0] - (dz / len) * side,
          v[1] + dy,
          v[2] + (dx / len) * side,
        ]
        if (isThreshold) {
          const width = Math.min(l.w, l.d) * 0.065
          ribbon(m, start, end, width, 0xbba07b)
          for (const side of [-1, 1]) {
            const highA = offset(start, side * width, 0.08 * d),
              highB = offset(end, side * width, 0.08 * d)
            quad(
              m,
              highA,
              highB,
              offset(end, side * (width - 0.08), 0),
              offset(start, side * (width - 0.08), 0),
              0x806346,
              true,
            )
          }
        } else {
          const lower = f.key === 'innerWall' ? 0.11 : 0.06
          const aTop = offset(start, lower, 0.08 * d),
            bTop = offset(end, lower, 0.08 * d)
          quad(
            m,
            offset(start, -lower, 0),
            offset(end, -lower, 0),
            bTop,
            aTop,
            f.key === 'cutEdge' ? 0x77513c : 0x8e704e,
            true,
          )
          ribbon(m, aTop, bTop, 0.035, 0xc3a67c)
        }
      })
      continue
    }
    f.points.forEach((uv, i) => {
      const d = depthAt(depth, ...uv),
        [x, z] = worldPoint(l, uv),
        s = specimenSize(f.key)
      if (d < 0.09) {
        if (i === 0 || (f.key === 'stonework' && i % 6 === 0)) {
          const c = f.key === 'redPalette' ? 0xa36243 : f.key === 'grain' ? 0xa56a45 : 0x948674
          pebble(
            m,
            x,
            groundY(x, z) + (detail || hasSoil ? height(...uv) : 0.088),
            z,
            s * 0.57,
            s * 0.4,
            s * 0.2,
            i,
            c,
          )
        }
        return
      }
      const y = groundY(x, z) + 0.125,
        visible = Math.min(1, 0.2 + d * 0.92)
      specimenMesh(m, f.key, x, y, z, s * visible, i)
      if (f.key === 'stonework' && l.id === 'F23' && uv[0] > 0.74 && d > 0.45) {
        for (let j = 1; j <= 2; j++)
          pebble(
            m,
            x + 0.025 * j,
            y + 0.19 * j * visible,
            z + 0.09 * Math.sin(i + j),
            s * 0.84 * visible,
            s * 0.64 * visible,
            s * 0.64 * visible,
            i + j,
            0x908771,
          )
      }
    })
  }
  return m
}
