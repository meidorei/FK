import type { CaseData, Layer } from '../case'
import { BRUSH_STEPS, type Result } from '../investigation'
import { GRID_H, GRID_W } from './brush'
import type { Study } from '../model/photoStudy'

export type V3 = [number, number, number]
type Color = [number, number, number]
export interface Triangle {
  p: [V3, V3, V3]
  color: Color
}
export interface Thread {
  a: V3
  b: V3
  color: string
}
export interface Model {
  triangles: Triangle[]
  threads: Thread[]
}
const soil: Color[] = [
  [170, 132, 85],
  [154, 100, 65],
  [108, 87, 66],
]
export const initialAngle = Math.PI / 4
export const levelY = (layer: number) => 0.88 - (layer - 1) * 0.62
const baseY = -0.17
export const viewScale = (w: number, h: number) => Math.min(w / 8.6, h / 6.45)
export function project(p: V3, w: number, h: number, angle: number) {
  const [x, y, z] = p
  const s = Math.sin(angle),
    c = Math.cos(angle),
    size = viewScale(w, h)
  return {
    x: w / 2 + (s * x - c * z) * size,
    y: h / 2 - ((y - baseY) * Math.sqrt(2 / 3) - (c * x + s * z) / Math.sqrt(3)) * size,
  }
}
export const cameraY = baseY
function rand(n: number) {
  const t = Math.sin(n * 127.1 + 19.13) * 43758.5453
  return t - Math.floor(t)
}
const ripple = (x: number, z: number, k: number) =>
  0.05 * Math.sin(2 * x + z + k) + 0.035 * Math.cos(2.6 * z - x + k)
const shade = (c: Color, m: number): Color => c.map((v) => Math.min(255, Math.round(v * m))) as Color
function quad(faces: Triangle[], a: V3, b: V3, c: V3, d: V3, color: Color) {
  faces.push({ p: [a, b, c], color }, { p: [a, c, d], color })
}
function prism(
  faces: Triangle[],
  x: number,
  z: number,
  y: number,
  h: number,
  r: number,
  color: Color,
  seed: number,
) {
  const sides = 7
  const ring: V3[] = Array.from({ length: sides }, (_, i) => {
    const a = (2 * Math.PI * i) / sides,
      radius = r * (0.76 + rand(seed + i) * 0.32)
    return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]
  })
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % sides],
      a: V3 = [p[0], y + h, p[2]],
      b: V3 = [q[0], y + h, q[2]]
    quad(faces, p, q, b, a, shade(color, 0.74 + rand(seed + i) * 0.16))
    faces.push({ p: [a, b, [x, y + h * 1.1, z]], color: shade(color, 1 + rand(seed + i) * 0.1) })
  })
}
const overviewColors = new WeakMap<Study, ImageData[]>()
const X = 3.05,
  Z = 1.95
function buildSoilBlock(
  layer: Layer,
  lastLayer: Layer,
  earth: (x: number, z: number) => V3,
  columns: number,
  rows: number,
): Model {
  const triangles: Triangle[] = [],
    threads: Thread[] = []
  const top = levelY(layer)
  const corners = [
    [-X, -Z],
    [X, -Z],
    [X, Z],
    [-X, Z],
  ]
  for (let k = layer; k <= lastLayer; k++) {
    for (let side = 0; side < 4; side++) {
      const [ax, az] = corners[side],
        [bx, bz] = corners[(side + 1) % 4]
      const vertex = (t: number, v: number): V3 => {
        const x = ax + (bx - ax) * t,
          z = az + (bz - az) * t
        const y1 = levelY(k) + ripple(x, z, k),
          y2 = levelY(k + 1) + ripple(x, z, k + 1)
        return [x, y1 + (y2 - y1) * v, z]
      }
      for (let i = 0; i < 28; i++)
        for (let j = 0; j < 5; j++) {
          const a = vertex(i / 28, j / 5),
            b = vertex((i + 1) / 28, j / 5)
          const col = shade(
            soil[k - 1],
            (side % 2 ? 0.94 : 0.79) * (0.95 + rand(i * 19 + j * 3 + k) * 0.045) * (j === 4 ? 0.88 : 1),
          )
          quad(triangles, a, b, vertex((i + 1) / 28, (j + 1) / 5), vertex(i / 28, (j + 1) / 5), col)
        }
    }
  }
  for (let i = 0; i < 64; i++)
    for (let j = 0; j < 42; j++) {
      const x = ((i / 64) * 2 - 1) * X,
        z = ((j / 42) * 2 - 1) * Z,
        dx = (2 * X) / 64,
        dz = (2 * Z) / 42
      const a = earth(x, z),
        b = earth(x + dx, z),
        c = earth(x + dx, z + dz),
        d = earth(x, z + dz)
      const tone = 0.99 + 0.045 * Math.sin(x * 2 + z * 3) + rand(i * 23 + j * 17) * 0.028
      triangles.push(
        { p: [a, d, c], color: shade(soil[layer - 1], tone) },
        { p: [a, c, b], color: shade(soil[layer - 1], tone * 1.01) },
      )
    }
  for (let i = 0; i < 95; i++) {
    const x = (rand(i * 9 + 1) * 2 - 1) * X,
      z = (rand(i * 7 + 3) * 2 - 1) * Z,
      r = 0.012 + 0.038 * rand(i + 4)
    prism(triangles, x, z, earth(x, z)[1], r * 0.53, r, shade(soil[layer - 1], 0.72 + rand(i * 7) * 0.58), i)
  }
  corners.forEach(([x, z], i) => {
    const y = earth(x, z)[1]
    prism(triangles, x, z, y, 0.39, 0.036, [151, 112, 69], 10 + i)
    prism(triangles, x, z, y + 0.28, 0.085, 0.038, [228, 207, 161], 20 + i)
    const [xx, zz] = corners[(i + 1) % 4]
    threads.push({ a: [x, y + 0.25, z], b: [xx, earth(xx, zz)[1] + 0.25, zz], color: '#ded2aa' })
  })
  for (let i = 1; i < columns; i++) {
    const x = ((i / columns) * 2 - 1) * X
    threads.push({ a: [x, earth(x, -Z)[1] + 0.1, -Z], b: [x, earth(x, Z)[1] + 0.1, Z], color: '#c7b28e' })
  }
  for (let i = 1; i < rows; i++) {
    const z = ((i / rows) * 2 - 1) * Z
    threads.push({ a: [-X, earth(-X, z)[1] + 0.1, z], b: [X, earth(X, z)[1] + 0.1, z], color: '#c7b28e' })
  }
  // A field brush with a turned wooden handle, ferrule and individual bristle tufts.
  const tool = (u: number, v: number, h: number): V3 => {
    const x = -0.88 + u * 0.95 - v * 0.3,
      z = 1.39 + u * 0.3 + v * 0.95
    return [x, top + ripple(x, z, layer) + 0.074 + h, z]
  }
  const shaft = (a: number, b: number, r1: number, r2: number, color: Color) => {
    for (let i = 0; i < 10; i++) {
      const t = (i * Math.PI) / 5,
        n = ((i + 1) * Math.PI) / 5
      quad(
        triangles,
        tool(a, Math.cos(t) * r1, Math.sin(t) * r1),
        tool(b, Math.cos(t) * r2, Math.sin(t) * r2),
        tool(b, Math.cos(n) * r2, Math.sin(n) * r2),
        tool(a, Math.cos(n) * r1, Math.sin(n) * r1),
        shade(color, 0.87 + 0.15 * Math.sin(t)),
      )
    }
  }
  shaft(-0.8, -0.71, 0.03, 0.058, [134, 88, 43])
  shaft(-0.71, -0.15, 0.058, 0.075, [159, 108, 55])
  shaft(-0.15, 0.11, 0.075, 0.11, [180, 156, 106])
  shaft(-0.14, -0.12, 0.081, 0.081, [220, 199, 148])
  shaft(0.11, 0.16, 0.11, 0.11, [118, 92, 58])
  shaft(0.16, 0.44, 0.105, 0.145, [188, 153, 95])
  for (let i = 0; i < 29; i++) {
    const t = i * 2.4,
      r = Math.sqrt((i + 1) / 30) * 0.11
    threads.push({
      a: tool(0.15, r * Math.cos(t), r * Math.sin(t)),
      b: tool(0.45 + rand(i) * 0.04, 1.4 * r * Math.cos(t), 1.4 * r * Math.sin(t)),
      color: i % 3 ? '#b19972' : '#dec291',
    })
  }
  // Alternating scale divisions are part of the teaching scene.
  for (let i = 0; i < 10; i++) {
    const x = 1.04 + i * 0.105,
      z = 1.7
    const point = (dx: number, dz: number): V3 => [x + dx, earth(x + dx, z + dz)[1] + 0.047, z + dz]
    quad(
      triangles,
      point(0, 0),
      point(0.105, 0),
      point(0.105, 0.09),
      point(0, 0.09),
      i % 2 ? [72, 66, 52] : [223, 211, 177],
    )
  }
  return { triangles, threads }
}

export function gridGround(x: number, z: number): V3 {
  const inset = Math.min(1, (X - Math.abs(x)) * 3, (Z - Math.abs(z)) * 3)
  return [x, levelY(2) + ripple(x, z, 2) - 0.12 * Math.max(0, inset), z]
}
export function buildSurveyGrid() {
  return buildSoilBlock(2, 2, gridGround, 4, 3)
}
export function surveyPoint(column: number, row: number): V3 {
  return gridGround((((column + 0.5) / 4) * 2 - 1) * X, (((row + 0.5) / 3) * 2 - 1) * Z)
}
export function buildModel(
  data: CaseData,
  result: Result,
  layer: Layer,
  studies: ReadonlyMap<string, Study>,
): Model {
  const top = levelY(layer)
  const activeSpots = data.specimens.filter((s) => s.spot.layer === layer)
  const earth = (x: number, z: number): V3 => {
    let y = top + ripple(x, z, layer)
    for (const s of activeSpots) {
      const find = result.finds[s.id],
        fraction = find.progress / BRUSH_STEPS
      if (find.depth) {
        const u = (x - s.spot.x) / 1.55 + 0.51,
          v = (z - s.spot.z) / 1.04 + 0.51
        if (u > 0 && u < 1 && v > 0 && v < 1) {
          const gx = Math.min(GRID_W - 1.001, Math.max(0, u * GRID_W - 0.5)),
            gy = Math.min(GRID_H - 1.001, Math.max(0, v * GRID_H - 0.5))
          const ix = Math.floor(gx),
            iy = Math.floor(gy),
            p = iy * GRID_W + ix,
            fx = gx - ix,
            fy = gy - iy,
            d = find.depth
          const depth =
            (d[p] * (1 - fx) + d[p + 1] * fx) * (1 - fy) +
            (d[p + GRID_W] * (1 - fx) + d[p + GRID_W + 1] * fx) * fy
          y -= (0.22 * depth) / 255
        }
        continue
      }
      const mound = Math.max(0, 1 - ((x - s.spot.x) ** 2 + (z - s.spot.z) ** 2) / 0.34)
      y -= 0.24 * fraction * mound * mound
    }
    return [x, y, z]
  }
  const { triangles, threads } = buildSoilBlock(layer, 3, earth, 3, 1)
  for (const s of activeSpots) {
    const study = studies.get(s.id),
      find = result.finds[s.id]
    if (!study || find.taken || !find.progress) continue
    const rect = data.surfaces[s.id].rect,
      unit = (rect.w * 1.55) / (2 * study.halfWidth)
    const { vertices, indices } = study.mesh,
      count = vertices.length / 4
    const position: V3[] = [],
      aboveSoil = new Float32Array(count)
    let peak = -Infinity
    for (let i = 2; i < vertices.length; i += 4) peak = Math.max(peak, vertices[i])
    const originY = top + ripple(s.spot.x, s.spot.z, layer) - 0.086 - peak * unit
    for (let j = 0; j < count; j++) {
      const i = j * 4
      const x = s.spot.x + vertices[i] * unit,
        z = s.spot.z - vertices[i + 1] * unit
      const y = originY + vertices[i + 2] * unit
      position.push([x, y, z])
      aboveSoil[j] = y - earth(x, z)[1]
    }
    // At trench scale a triangle is usually smaller than a screen pixel. Sample its actual photographic colour.
    let images = overviewColors.get(study)
    if (!images) {
      images = [study.front, study.back].map((face) =>
        face.getContext('2d')!.getImageData(0, 0, face.width, face.height),
      )
      overviewColors.set(study, images)
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      if (Math.max(aboveSoil[a], aboveSoil[b], aboveSoil[c]) < -0.008) continue
      const face = vertices[a * 4 + 3],
        photo = images[face === 1 ? 1 : 0]
      const localX = (vertices[a * 4] + vertices[b * 4] + vertices[c * 4]) / 3
      const localY = (vertices[a * 4 + 1] + vertices[b * 4 + 1] + vertices[c * 4 + 1]) / 3
      const px = Math.floor((0.5 + 0.5 * localX) * photo.width),
        py = Math.floor((0.5 - 0.5 * localY) * photo.height)
      const n = (py * photo.width + px) * 4
      const clearance = (aboveSoil[a] + aboveSoil[b] + aboveSoil[c]) / 3
      const dust = 0.04 + 0.41 * Math.max(0, 1 - Math.max(0, clearance) / 0.065)
      const light = face === 2 ? 0.8 : 0.97
      const color = soil[layer - 1].map((d, k) =>
        Math.round(light * (photo.data[n + k] * (1 - dust) + d * dust)),
      ) as Color
      triangles.push({ p: [position[a], position[b], position[c]], color })
    }
  }
  return { triangles, threads }
}
export function paintSection(
  ctx: CanvasRenderingContext2D,
  model: Model,
  w: number,
  h: number,
  angle: number,
) {
  ctx.clearRect(0, 0, w, h)
  const depth = (p: V3) => Math.cos(angle) * p[0] + Math.sin(angle) * p[2] + p[1] / Math.sqrt(2)
  const ordered = model.triangles
    .map((t) => ({ t, depth: t.p.reduce((v, p) => v + depth(p), 0) }))
    .sort((a, b) => a.depth - b.depth)
  for (const { t } of ordered) {
    const pts = t.p.map((p) => project(p, w, h, angle))
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    ctx.lineTo(pts[1].x, pts[1].y)
    ctx.lineTo(pts[2].x, pts[2].y)
    ctx.closePath()
    ctx.fillStyle = 'rgb(' + t.color.join(',') + ')'
    ctx.fill()
    ctx.strokeStyle = ctx.fillStyle
    ctx.lineWidth = 0.55
    ctx.stroke()
  }
  model.threads.forEach((line) => {
    const a = project(line.a, w, h, angle),
      b = project(line.b, w, h, angle)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = line.color
    ctx.lineWidth = 1
    ctx.stroke()
  })
}
