import { GRID_H, GRID_W, type Surface } from '../excavation/brush'

export type Vec3 = [number, number, number]
type Vertex = [number, number, number, number, number, number, number, number, number]
export type PieceMesh = { vertices: Float32Array; center: Vec3 }
export type Seam = { a: number; b: number; lines: Float32Array }
export type MeshCollection = { meshes: PieceMesh[]; seams: Seam[] }
export const stride = 9
const turn = Math.PI * 2
const profile = [
  [0, 0.228],
  [0.012, 0.255],
  [0.045, 0.31],
  [0.12, 0.446],
  [0.22, 0.596],
  [0.31, 0.732],
  [0.41, 0.821],
  [0.5, 0.86],
  [0.566, 0.845],
  [0.623, 0.813],
  [0.674, 0.765],
  [0.714, 0.705],
  [0.751, 0.629],
  [0.774, 0.581],
  [0.806, 0.482],
  [0.826, 0.42],
  [0.843, 0.347],
  [0.86, 0.314],
  [0.895, 0.298],
  [0.927, 0.29],
  [0.963, 0.285],
  [0.978, 0.3],
  [0.986, 0.331],
  [0.994, 0.34],
  [1, 0.325],
]
// Height and radius use a 34 cm vessel as two model units. The profile follows the published photographs.
export function radiusAt(t: number) {
  let i = 0
  while (i < profile.length - 2 && t > profile[i + 1][0]) i++
  const [a, r] = profile[i],
    [b, s] = profile[i + 1]
  const prev = profile[Math.max(0, i - 1)],
    next = profile[Math.min(profile.length - 1, i + 2)]
  const f = Math.max(0, Math.min(1, (t - a) / (b - a))),
    f2 = f * f,
    f3 = f2 * f
  const m = ((s - prev[1]) / (b - prev[0])) * (b - a),
    n = ((next[1] - r) / (next[0] - a)) * (b - a)
  return (2 * f3 - 3 * f2 + 1) * r + (f3 - 2 * f2 + f) * m + (-2 * f3 + 3 * f2) * s + (f3 - f2) * n
}
export function outerRadius(t: number, angle: number) {
  return radiusAt(t) * (1 + 0.008 * Math.sin(3 * angle + t * 7))
}
// 底心在原照中不可见。取样始终落在下腹未施彩、远离台面投影的一小块陶胎上。
export function footUV(x: number, z: number): [number, number] {
  return [0.5 + x * 0.36, 0.12 + z * 0.24]
}
export function rotate(point: Vec3, yaw: number, pitch: number, roll = 0): Vec3 {
  const [x, y, z] = point,
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  const ax = cy * x + sy * z,
    az = cy * z - sy * x,
    ay = cp * y - sp * az
  return [
    Math.cos(roll) * ax - Math.sin(roll) * ay,
    Math.sin(roll) * ax + Math.cos(roll) * ay,
    sp * y + cp * az,
  ]
}
function vertex(p: Vec3, n: Vec3, u: number, v: number, material: number): Vertex {
  const size = Math.hypot(...n) || 1
  return [...p, n[0] / size, n[1] / size, n[2] / size, u, v, material]
}
const position = (v: Vertex): Vec3 => [v[0], v[1], v[2]]
const segments = 120
const lowerRow = 10,
  upperRow = 30
const lastRow = 50
function node(col: number, row: number, inside: boolean) {
  const base = (col / segments) * turn + Math.PI / 4
  const ripple = (p: number) =>
    0.014 * Math.sin(13 * base + p) + 0.009 * Math.sin(27 * base - p) + 0.005 * Math.cos(51 * base + p)
  const lower = 0.253 + 0.069 * Math.sin(3 * base + 0.8) + 0.027 * Math.cos(5 * base) + ripple(0.7)
  const upper = 0.677 + 0.105 * Math.sin(2 * base - 1.1) + 0.06 * Math.cos(3 * base + 0.5) + ripple(2)
  const t =
    row <= lowerRow
      ? (lower * row) / lowerRow
      : row <= upperRow
        ? lower + ((upper - lower) * (row - lowerRow)) / (upperRow - lowerRow)
        : upper + ((1 - upper) * (row - upperRow)) / (lastRow - upperRow)
  const angle =
    base +
    0.14 * Math.sin(4 * base + t * 8) +
    0.115 * Math.sin(t * 19 + 2 * base) +
    0.036 * Math.sin(64 * t + base)
  const thickness = 0.032 + 0.004 * Math.sin(angle * 5 + t * 9)
  const y = 2 * t - 1 + (inside ? 0.042 * Math.max(0, 1 - t / 0.1) : 0)
  const r = outerRadius(t, angle) - (inside ? thickness : 0)
  const below = Math.max(0, t - 0.001), above = Math.min(1, t + 0.001)
  const slope = (radiusAt(above) - radiusAt(below)) / (2 * (above - below))
  const k = inside ? -1 : 1
  // 底沿由平底转向侧壁，两面在公共顶点使用同一条平分法线。
  const normalY = row === 0 ? -slope - Math.hypot(1, slope) : -slope
  return vertex(
    [r * Math.sin(angle), y, r * Math.cos(angle)],
    [k * Math.sin(angle), k * normalY, k * Math.cos(angle)],
    angle / turn,
    t,
    inside ? 1 : 0,
  )
}
function makeVessel() {
  const buffers: number[][] = Array.from({ length: 8 }, () => [])
  const borders = new Map<string, { a: number; b: number; lines: number[] }>()
  const outer: Vertex[][] = [],
    inner: Vertex[][] = []
  for (let row = 0; row <= lastRow; row++) {
    outer.push(Array.from({ length: segments + 1 }, (_, i) => node(i, row, false)))
    inner.push(Array.from({ length: segments + 1 }, (_, i) => node(i, row, true)))
  }
  const quad = (id: number, a: Vertex, b: Vertex, c: Vertex, d: Vertex) =>
    buffers[id].push(...a, ...b, ...c, ...a, ...c, ...d)
  function closeFoot(id: number, a: Vertex, b: Vertex, inside: boolean) {
    const flat: Vec3 = [0, inside ? 1 : -1, 0]
    function point(v: Vertex, fraction: number) {
      const p: Vec3 = [v[0] * fraction, v[1], v[2] * fraction]
      const normal: Vec3 = fraction === 1 ? [v[3], v[4], v[5]] : flat
      return vertex(p, normal, ...footUV(p[0], p[2]), inside ? 1 : 0)
    }
    // 仅底缘的一窄圈过渡受光，中心仍是共面的平底。
    const innerA = point(a, 0.86), innerB = point(b, 0.86)
    quad(id, point(a, 1), point(b, 1), innerB, innerA)
    buffers[id].push(...innerA, ...innerB, ...point(a, 0))
  }
  const owner = (col: number, row: number) =>
    row < lowerRow
      ? 0
      : row < upperRow
        ? 1 + Math.floor((col * 4) / segments)
        : 5 + Math.floor((col * 3) / segments)
  function edge(id: number, other: number, a: Vertex, b: Vertex, ai: Vertex, bi: Vertex) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      ex = ai[0] - a[0],
      ey = ai[1] - a[1],
      ez = ai[2] - a[2]
    const normal: Vec3 = [dy * ez - dz * ey, dz * ex - dx * ez, dx * ey - dy * ex]
    const wall = (v: Vertex) => vertex(position(v), normal, v[6], v[7], 2)
    quad(id, wall(a), wall(b), wall(bi), wall(ai))
    if (id >= other) return
    const key = id + '-' + other
    if (!borders.has(key)) borders.set(key, { a: id, b: other, lines: [] })
    borders.get(key)!.lines.push(...position(a), ...position(b))
  }
  for (let j = 0; j < lastRow; j++)
    for (let i = 0; i < segments; i++) {
      const id = owner(i, j),
        a = outer[j][i],
        b = outer[j][i + 1],
        c = outer[j + 1][i + 1],
        d = outer[j + 1][i]
      const ai = inner[j][i],
        bi = inner[j][i + 1],
        ci = inner[j + 1][i + 1],
        di = inner[j + 1][i]
      quad(id, a, b, c, d)
      quad(id, ai, di, ci, bi)
      const left = owner((i + segments - 1) % segments, j),
        right = owner((i + 1) % segments, j)
      if (left !== id) edge(id, left, d, a, di, ai)
      if (right !== id) edge(id, right, b, c, bi, ci)
      if (j && owner(i, j - 1) !== id) edge(id, owner(i, j - 1), a, b, ai, bi)
      if (j < lastRow - 1 && owner(i, j + 1) !== id) edge(id, owner(i, j + 1), c, d, ci, di)
      if (j === lastRow - 1) {
        const lip = (v: Vertex) => vertex(position(v), [0, 1, 0], v[6], 0.995, 0)
        quad(id, lip(d), lip(c), lip(ci), lip(di))
      }
      if (j === 0) {
        closeFoot(id, a, b, false)
        closeFoot(id, bi, ai, true)
      }
    }
  // Two applied loop handles meet the same belly fragments at both ends.
  for (const [id, sign] of [
    [1, 1],
    [3, -1],
  ]) {
    function handle(i: number, j: number) {
      const s = i / 36,
        a = (j / 20) * turn,
        t = 0.325 + 0.136 * s
      const offset = 0.163 * Math.sin(Math.PI * s) - 0.037
      const dr = (radiusAt(t + 0.001) - radiusAt(t - 0.001)) * 68 + 0.163 * Math.PI * Math.cos(Math.PI * s)
      const length = Math.hypot(0.272, dr),
        nx = 0.272 / length,
        ny = -dr / length
      const root = Math.exp(-((Math.min(s, 1 - s) / .14) ** 2))
      const thick = .039 + .010 * Math.sin(Math.PI * s) + .022 * root
      const width = thick * (1.22 + .65 * root)
      const n: Vec3 = [sign * nx * Math.cos(a), ny * Math.cos(a), Math.sin(a)]
      return vertex(
        [sign * (radiusAt(t) + offset) + thick * n[0], t * 2 - 1 + thick * n[1], width * n[2]],
        n,
        s,
        j / 20,
        3,
      )
    }
    for (let i = 0; i < 36; i++)
      for (let j = 0; j < 20; j++)
        quad(id, handle(i, j), handle(i + 1, j), handle(i + 1, j + 1), handle(i, j + 1))
  }
  const meshes: PieceMesh[] = buffers.map((array) => {
    const min: Vec3 = [Infinity, Infinity, Infinity],
      max: Vec3 = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < array.length; i += stride)
      for (let j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], array[i + j])
        max[j] = Math.max(max[j], array[i + j])
      }
    return { vertices: new Float32Array(array), center: min.map((v, j) => (v + max[j]) / 2) as Vec3 }
  })
  return { meshes, seams: Array.from(borders.values(), (s) => ({ ...s, lines: new Float32Array(s.lines) })) }
}
let cached: ReturnType<typeof makeVessel> | undefined
export const vessel = () => (cached ??= makeVessel())
export const allPieces = Array.from({ length: 8 }, (_, i) => i)
export function centroid(ids: number[]): Vec3 {
  return [0, 1, 2].map(
    (axis) => ids.reduce((n, id) => n + vessel().meshes[id].center[axis], 0) / ids.length,
  ) as Vec3
}
export function sharedSeam(a: number[], b: number[]) {
  return vessel().seams.find(
    (s) => (a.includes(s.a) && b.includes(s.b)) || (a.includes(s.b) && b.includes(s.a)),
  )
}
type FieldView = { center: Vec3; yaw: number; pitch: number; scale: number; surface: Surface }
const fieldViews = new Map<number, FieldView>()
export function fieldView(id: number): FieldView {
  const old = fieldViews.get(id)
  if (old) return old
  const { center, vertices } = vessel().meshes[id]
  const yaw = id === 0 ? 0.55 : -Math.atan2(center[0], center[2]),
    pitch = id === 0 ? -0.78 : -0.19
  const pts: number[][] = []
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (let i = 0; i < vertices.length; i += stride) {
    const p = rotate(
      [vertices[i] - center[0], vertices[i + 1] - center[1], vertices[i + 2] - center[2]],
      yaw,
      pitch,
    )
    pts.push([p[0], -p[1]])
    left = Math.min(left, p[0])
    right = Math.max(right, p[0])
    top = Math.min(top, -p[1])
    bottom = Math.max(bottom, -p[1])
  }
  const scale = Math.min((0.66 / (right - left)) * 1.5, 0.66 / (bottom - top))
  const midX = (left + right) / 2,
    midY = (top + bottom) / 2
  const offset = rotate(rotate([midX, -midY, 0], 0, -pitch), -yaw, 0)
  const focus = center.map((v, i) => v + offset[i]) as Vec3
  const footprint = new Set<number>()
  const gridPts = pts.map(([x, y]) => [
    (0.5 + ((x - midX) * scale) / 1.5) * GRID_W,
    (0.5 + (y - midY) * scale) * GRID_H,
  ])
  for (let k = 0; k < gridPts.length; k += 3) {
    const [a, b, c] = [gridPts[k], gridPts[k + 1], gridPts[k + 2]]
    const cross = (p: number[], q: number[], x: number, y: number) =>
      (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
    for (
      let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      y < Math.min(GRID_H, Math.ceil(Math.max(a[1], b[1], c[1])));
      y++
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
        x < Math.min(GRID_W, Math.ceil(Math.max(a[0], b[0], c[0])));
        x++
      ) {
        const s = [
          cross(a, b, x + 0.5, y + 0.5),
          cross(b, c, x + 0.5, y + 0.5),
          cross(c, a, x + 0.5, y + 0.5),
        ]
        if (s.every((n) => n >= 0) || s.every((n) => n <= 0)) footprint.add(y * GRID_W + x)
      }
  }
  const surface = {
    rect: {
      x: 0.5 + ((left - midX) * scale) / 1.5,
      y: 0.5 + (top - midY) * scale,
      w: ((right - left) * scale) / 1.5,
      h: (bottom - top) * scale,
    },
    footprint: [...footprint].sort((a, b) => a - b),
  }
  const view = { center: focus, yaw, pitch, scale, surface }
  fieldViews.set(id, view)
  return view
}
