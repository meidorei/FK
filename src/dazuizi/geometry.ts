import { catalog, pixelsPerMetre, plan, sitePoint } from './plan'

export type P = [number, number, number]
type Color = P
export type Mesh = { data: Float32Array; alpha: number; build?: number }
export type Scale = 'room' | 'jar' | 'grain'
const tau = 2 * Math.PI
const outline = plan.outlinePx.map(sitePoint)
export const floorPoint = (t: number, r = 1, y = plan.depthM): P => {
  const step = (t - Math.floor(t)) * outline.length
  const base = Math.floor(step),
    index = base % outline.length,
    blend = step - base
  const a = outline[index],
    b = outline[(index + 1) % outline.length]
  return [r * (a.x + (b.x - a.x) * blend), y, r * (a.z + (b.z - a.z) * blend)]
}
export const marginTurns = [0.06, 0.32, 0.58, 0.83]
export const margins = marginTurns.map((t) => floorPoint(t))
const unit = (p: P): P => {
  const n = Math.hypot(...p) || 1
  return [p[0] / n, p[1] / n, p[2] / n]
}
const cross = (a: P, b: P): P => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const diff = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const tint = (c: Color, f: number): Color => [c[0] * f, c[1] * f, c[2] * f]
function builder() {
  const list: number[] = []
  function tri(a: P, b: P, c: P, color: Color, kind = 0, normals?: P[]) {
    const n = normals || [unit(cross(diff(b, a), diff(c, a)))]
    for (const [i, p] of [a, b, c].entries()) list.push(...p, ...(n[i] || n[0]), ...color, kind)
  }
  function quad(a: P, b: P, c: P, d: P, color: Color, kind = 0) {
    tri(a, b, c, color, kind)
    tri(a, c, d, color, kind)
  }
  function surface(
    rows: number,
    cols: number,
    point: (i: number, j: number) => P,
    color: Color,
    kind: number,
    wrap = true,
  ) {
    const width = wrap ? cols : cols + 1
    const grid = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: width }, (_, j) => point(i / rows, j / cols)),
    )
    const norm = grid.map((row, i) =>
      row.map((_, j) => {
        const next = wrap ? (j + 1) % width : Math.min(j + 1, cols)
        const prev = wrap ? (j + width - 1) % width : Math.max(j - 1, 0)
        return unit(
          cross(
            diff(grid[Math.min(rows, i + 1)][j], grid[Math.max(0, i - 1)][j]),
            diff(row[next], row[prev]),
          ),
        )
      }),
    )
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const k = (j + 1) % width,
          a = grid[i],
          b = grid[i + 1],
          n = norm[i],
          m = norm[i + 1]
        tri(a[j], b[j], b[k], color, kind, [n[j], m[j], m[k]])
        tri(a[j], b[k], a[k], color, kind, [n[j], m[k], n[k]])
      }
  }
  function rod(a: P, b: P, r: number, color: Color, kind = 3) {
    const axis = unit(diff(b, a)),
      side = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
      up = cross(axis, side)
    surface(
      1,
      8,
      (i, j) => {
        const f = r * Math.cos(tau * j),
          g = r * Math.sin(tau * j)
        return a.map((v, k) => v + (b[k] - v) * i + side[k] * f + up[k] * g) as P
      },
      color,
      kind,
    )
  }
  return {
    tri,
    quad,
    surface,
    rod,
    mesh: (alpha = 1, build?: number): Mesh => ({ data: new Float32Array(list), alpha, build }),
  }
}
type Builder = ReturnType<typeof builder>
const seedValue = (i: number) => {
  const n = Math.sin(i * 127.1 + 311.7) * 43758.545
  return n - Math.floor(n)
}
const soil: Color = [0.59, 0.47, 0.323],
  floor: Color = [0.58, 0.44, 0.31],
  wood: Color = [0.61, 0.48, 0.325]
function room() {
  const b = builder(),
    outer = (i: number): P => {
      const a = tau * i,
        x = Math.cos(a),
        z = Math.sin(a),
        k = 1 / Math.max(Math.abs(x), Math.abs(z))
      return [2.3 * x * k, plan.depthM + 0.012 * Math.sin(6 * a), 2.32 * z * k]
    }
  const count = 72
  for (let i = 0; i < count; i++) {
    const t = i / count,
      s = (i + 1) / count,
      a = outer(t),
      c = outer(s),
      p = floorPoint(t, 0.965, 0.01),
      q = floorPoint(s, 0.965, 0.01)
    const ra = floorPoint(t),
      rb = floorPoint(s)
    b.quad(a, ra, rb, c, soil, 1)
    b.quad(ra, p, q, rb, tint(soil, 0.83), 1)
    b.tri([0, 0, 0], q, p, floor, 1)
    const strata = [plan.depthM, 0.055, -0.09, -0.23, -0.43]
    for (let j = 0; j < 4; j++) {
      const y = (v: number, k: number) =>
        strata[k] + 0.021 * Math.sin(v * tau * 3 + k) + 0.014 * Math.sin(v * tau * 8 + k)
      b.quad(
        [a[0], y(t, j), a[2]],
        [c[0], y(s, j), c[2]],
        [c[0], y(s, j + 1), c[2]],
        [a[0], y(t, j + 1), a[2]],
        [
          [0.54, 0.414, 0.28],
          [0.44, 0.326, 0.23],
          [0.56, 0.4, 0.275],
          [0.36, 0.294, 0.225],
        ][j] as Color,
        1,
      )
    }
  }
  // Filled postholes are visible as dark soil stains. Their individual depths are unrecorded here.
  for (const hole of plan.postholes) {
    const { x, z } = sitePoint(hole.pixel),
      radius = hole.radiusPx / pixelsPerMetre
    const edge = (i: number, r: number, y: number): P => [
      x + Math.cos((tau * i) / 20) * r * radius,
      y,
      z + Math.sin((tau * i) / 20) * r * radius,
    ]
    for (let i = 0; i < 20; i++) {
      b.tri([x, 0.015, z], edge(i + 1, 0.8, 0.015), edge(i, 0.8, 0.015), [0.26, 0.2, 0.14], 1)
      b.quad(
        edge(i, 0.8, 0.015),
        edge(i + 1, 0.8, 0.015),
        edge(i + 1, 1, 0.019),
        edge(i, 1, 0.019),
        tint(floor, 0.79),
        1,
      )
    }
  }
  // Small stones and charcoal inclusions sit in the teaching floor and the cut bank.
  for (let i = 0; i < 135; i++) {
    const p = floorPoint(seedValue(i + 3), Math.sqrt(seedValue(i + 270)) * 0.95, 0.016)
    const r = 0.012 + 0.027 * seedValue(i + 410)
    b.tri(
      [p[0] - r, p[1], p[2]],
      [p[0], p[1] + r * 0.6, p[2] - r],
      [p[0] + r, p[1], p[2] + r * 0.45],
      tint(floor, 0.55 + seedValue(i + 15) * 0.7),
      1,
    )
  }
  const frame = builder(),
    roof = builder()
  const apex: P = [0, 2.03, 0],
    rafters = 16
  for (const hole of plan.postholes) {
    const { x, z } = sitePoint(hole.pixel)
    const edge = floorPoint(Math.atan2(z, x) / tau, 1.02, 0.75)
    const fraction = Math.hypot(x, z) / Math.hypot(edge[0], edge[2])
    const top: P = [x, apex[1] - (apex[1] - edge[1]) * fraction, z]
    frame.rod([x, 0, z], top, (hole.radiusPx / pixelsPerMetre) * 0.72, wood)
    frame.rod(edge, apex, 0.034, wood)
  }
  for (let i = 0; i < rafters; i++) {
    const span = floorPoint(i / rafters, 1.02, 0.75),
      next = floorPoint((i + 1) / rafters, 1.02, 0.75)
    frame.rod(span, next, 0.039, wood)
    frame.rod(span, apex, 0.045, wood)
    for (const level of [0.3, 0.62]) {
      const r = 1.02 * (1 - level),
        y = 0.75 + (2.03 - 0.75) * level
      frame.rod(floorPoint(i / rafters, r, y), floorPoint((i + 1) / rafters, r, y), 0.018, wood)
    }
    roof.tri(span, apex, next, [0.72, 0.64, 0.43], 3)
    for (let j = 1; j <= 5; j++) {
      const t = (i + j / 6) / rafters,
        eave = floorPoint(t, 1.025, 0.74)
      roof.rod(eave, floorPoint(t, 0.16, 1.82), 0.009, [0.79, 0.7, 0.46])
    }
  }
  return [b.mesh(), frame.mesh(0.76, 0.08), roof.mesh(0.29, 0.48)]
}
function kernel(b: Builder, origin: P, size: P, angle: number, detail: boolean) {
  const [sx, sy, sz] = size,
    c = Math.cos(angle),
    s = Math.sin(angle)
  b.surface(
    detail ? 46 : 4,
    detail ? 52 : 6,
    (v, u) => {
      const t = 0.001 + 0.998 * v,
        a = t * Math.PI,
        az = tau * u
      const shell = Math.sin(a) ** 0.78,
        ridge = Math.cos(az)
      const crease = Math.exp(-((Math.sin(az - 0.18 * Math.cos(a)) * 5) ** 2)) * (ridge > 0 ? 0.38 : 0.06)
      const fissure = detail
        ? 0.024 * Math.sin(7 * az + 4 * a) * Math.sin(a) + 0.012 * Math.cos(19 * a - 2 * az)
        : 0
      const embryo = Math.exp(-(((t - 0.19) / 0.13) ** 2)) * Math.max(0, ridge) ** 3
      const x = Math.cos(a) * sx,
        z = Math.sin(az) * shell * (1 - 0.25 * Math.max(0, Math.cos(a))) * sz
      const y = (ridge * (1 - crease + fissure) * shell + 0.095 * Math.cos(2 * a) - 0.19 * embryo) * sy
      return [origin[0] + x * c + z * s, origin[1] + y, origin[2] - x * s + z * c]
    },
    detail ? [0.245, 0.243, 0.235] : [0.29, 0.279, 0.253],
    detail ? 4 : 6,
  )
}
const vesselProfile = [
  [0.015, 0.18],
  [0.035, 0.22],
  [0.1, 0.256],
  [0.19, 0.308],
  [0.33, 0.354],
  [0.46, 0.34],
  [0.56, 0.276],
  [0.61, 0.215],
  [0.655, 0.195],
  [0.683, 0.218],
  [0.702, 0.22],
  [0.714, 0.204],
]
function wallRadius(y: number) {
  const i = vesselProfile.findIndex(([h]) => h >= y)
  if (i === 0) return vesselProfile[0][1]
  if (i < 0) return vesselProfile[vesselProfile.length - 1][1]
  const [lo, a] = vesselProfile[i - 1],
    [hi, b] = vesselProfile[i]
  return a + ((b - a) * (y - lo)) / (hi - lo)
}

// The excavation account describes crushed jars. Each teaching break uses the same shell in both views.
function brokenWall(b: Builder, id: number, scale: number, shade: Color, field: boolean) {
  const rows = field ? 5 : 24,
    cols = field ? 4 : 14
  const heights = [0.34, 0.565, 0.735, 0.748, 0.485]
  const cut = tint(shade, 1.23),
    inside = tint(shade, 0.78)
  const phase = 0.94 + 0.45 * Math.sin(id * 1.42)
  const seam = (n: number, v: number) =>
    phase +
    (tau * (n - 0.5)) / heights.length +
    0.095 * Math.sin(13 * v + (n % heights.length) * 2.3 + id) * (0.25 + v)
  heights.forEach((height, k) => {
    const wall = (v: number, u: number, depth: number): P => {
      const chips = 0.023 * Math.sin(14 * u + id + 2 * k) + 0.012 * Math.sin(32 * u - k)
      const top = Math.min(0.714, height + chips + 0.023 * Math.sin(2.3 * id + k))
      const y = 0.015 + v * (top - 0.015)
      const s = (y - 0.015) / 0.699
      const a = seam(k, s) + (seam(k + 1, s) - seam(k, s)) * (0.012 + 0.976 * u)
      const r = wallRadius(y) * (1 + 0.053 * Math.cos(id * 2 + 5 * y) + 0.008 * Math.sin(7 * a)) - depth
      const slip = (0.024 + 0.027 * Math.sin(k + id)) * s * s
      const drop = 1 - (0.045 + 0.04 * Math.cos(k + id)) * s
      return [Math.cos(a) * (r + slip) * scale, y * drop * scale, Math.sin(a) * (r + slip) * scale]
    }
    const thickness = 0.022
    b.surface(rows, cols, (v, u) => wall(v, u, 0), shade, 2, false)
    b.surface(rows, cols, (v, u) => wall(v, 1 - u, thickness), inside, 2, false)
    for (const u of [0, 1]) {
      for (let i = 0; i < rows; i++) {
        const a = i / rows,
          c = (i + 1) / rows
        b.quad(wall(a, u, 0), wall(c, u, 0), wall(c, u, thickness), wall(a, u, thickness), cut, 2)
      }
    }
    for (let j = 0; j < cols; j++) {
      const a = j / cols,
        c = (j + 1) / cols
      b.quad(wall(1, a, 0), wall(1, a, thickness), wall(1, c, thickness), wall(1, c, 0), cut, 2)
      b.tri([0, 0.024 * scale, 0], wall(0, a, 0), wall(0, c, 0), inside, 2)
    }
  })
}
export function vesselModel(id: number, field = false) {
  const b = builder(),
    scale = catalog.jars[id].size
  const shade: Color = [
    [0.59, 0.405, 0.274],
    [0.48, 0.361, 0.265],
    [0.59, 0.435, 0.326],
    [0.48, 0.34, 0.235],
    [0.63, 0.451, 0.3],
    [0.51, 0.382, 0.286],
  ][id] as Color
  brokenWall(b, id, scale, shade, field)
  const fill = 0.3 * scale
  const mound = (r: number, a: number) => {
    const x = r * fill * Math.cos(a),
      z = r * fill * Math.sin(a)
    const clumps = (0.5 + 0.5 * Math.cos(82 * x + id) * Math.sin(75 * z + 0.6 * Math.cos(31 * x))) ** 2
    return scale * (0.315 + 0.071 * (1 - r * r) + 0.014 * Math.sin(3 * a + id) * r) + 0.006 * clumps
  }
  b.surface(
    field ? 4 : 24,
    field ? 18 : 96,
    (v, u) => {
      const r = v * 0.998 + 0.002,
        a = tau * (1 - u)
      return [r * fill * Math.cos(a), mound(r, a), r * fill * Math.sin(a)]
    },
    [0.18, 0.17, 0.151],
    7,
  )
  // Only surface grains are visible; the darker mound represents the fused material below.
  const grain = catalog.riceStudy.grain
  const surfaceCount = field ? 7 : Math.round(235 * (fill / 0.17) ** 2)
  for (let i = 0; i < surfaceCount; i++) {
    const a = i * 2.39996 + id,
      r = fill * Math.sqrt((i + 0.55 * seedValue(i + 3)) / surfaceCount) * 0.96
    const variation = 0.88 + 0.24 * seedValue(i + 27)
    const halfLength = (grain.lengthMm * variation) / 2000,
      halfWidth = (grain.widthMm * variation) / 2000
    kernel(
      b,
      [r * Math.cos(a), mound(r / fill, a) + halfWidth * 0.38, r * Math.sin(a)],
      [halfLength, halfWidth * 0.72, halfWidth],
      tau * seedValue(i + 18),
      false,
    )
  }
  return b.mesh()
}
function shadow() {
  const b = builder()
  // Rings give the software renderer enough samples for the same soft falloff as WebGL.
  b.surface(
    8,
    36,
    (radius, turn) => [0.42 * radius * Math.cos(tau * turn), 0.025, 0.35 * radius * Math.sin(tau * turn)],
    [0.19, 0.135, 0.094],
    5,
  )
  return b.mesh(0.48)
}
let cached: ReturnType<typeof build> | undefined
function build() {
  const b = builder()
  // The enlarged specimen is in millimetres. Thickness and surface features are teaching estimates.
  const grain = catalog.riceStudy.grain
  kernel(b, [0, 0, 0], [grain.lengthMm / 2, grain.widthMm * 0.36, grain.widthMm / 2], 0, true)
  return { room: room(), jars: catalog.jars.map((_, i) => vesselModel(i)), grain: b.mesh(), shadow: shadow() }
}
export const exhibits = () => (cached ??= build())
export interface DrawPart {
  mesh: Mesh
  origin: P
  rise: number
  opacity: number
  footprintScale?: number
}
export function composition(scale: Scale, id: number, restoration: number): DrawPart[] {
  const m = exhibits(),
    part = (mesh: Mesh, origin: P = [0, 0, 0], rise = 1, opacity = mesh.alpha) => ({
      mesh,
      origin,
      rise,
      opacity,
    })
  if (scale === 'grain') return [part(m.grain)]
  if (scale === 'jar') return [part(m.jars[id])]
  const parts: DrawPart[] = [part(m.room[0])]
  catalog.jars.forEach((j, i) => {
    parts.push(
      { ...part(m.shadow, [j.x + 0.047 * j.size, 0, j.z + 0.043 * j.size]), footprintScale: j.size },
      part(m.jars[i], [j.x, 0.023, j.z]),
    )
  })
  for (const mesh of m.room.slice(1)) {
    const f = Math.max(0, Math.min(1, (restoration - mesh.build!) / (1 - mesh.build!)))
    if (f > 0) parts.push(part(mesh, [0, 0, 0], 0.06 + 0.94 * f, mesh.alpha * Math.min(1, 3 * f)))
  }
  return parts
}
