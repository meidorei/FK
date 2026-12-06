import {
  bodyCentre,
  camera,
  clamp,
  focalRatio,
  visibility,
  water,
  type Pose,
  type Station,
  type WorldPoint,
} from './dive'

import { face, fog, seeded, type Color, type Face, type Tape, type Vec } from './diveMesh'
import { instruments, staticEquipment, tapeFaces } from './instruments'
import { visibleBaseline, type Work } from './fieldwork'
import { lineEnds } from './baseline'
const contacts: Array<[number, number, number, number]> = []
function pebble(
  mesh: Face[],
  x: number,
  z: number,
  radius: number,
  height: number,
  color: Color,
  rand: () => number,
) {
  const base: Vec[] = [],
    belt: Vec[] = [],
    top: Vec[] = []
  const sides = radius > 0.15 ? 15 : 7
  contacts.push([x, z, radius * 1.55, radius * 1.15])
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides,
      r = radius * (0.9 + rand() * 0.16)
    base.push([x + r * Math.cos(a), 0.002, z + r * Math.sin(a) * 0.76])
    belt.push([x + r * 0.9 * Math.cos(a), height * (0.4 + rand() * 0.14), z + r * 0.67 * Math.sin(a)])
    top.push([x + r * 0.52 * Math.cos(a), height * (0.86 + rand() * 0.14), z + r * 0.42 * Math.sin(a)])
  }
  mesh.push(face(top, color))
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    mesh.push(
      face([base[i], base[j], belt[j], belt[i]], color),
      face([belt[i], belt[j], top[j], top[i]], color),
    )
  }
}
function wood(mesh: Face[], s: Station, rand: () => number) {
  const plank = (u: number, v: number, h: number): Vec => [s.east + u, h, s.north + 0.14 * u + v]
  // The centre of the west break is the named measuring point; the far end returns into the bed.
  const rows: Vec[][] = []
  for (let row = 0; row <= 12; row++) {
    const v = -0.1 + row * 0.024
    const left =
      row === 6 ? -0.34 : -0.3 - 0.085 * Math.sin(row * 0.27) - rand() * 0.026 - (row === 3 ? 0.041 : 0)
    const right = 0.23 + 0.16 * Math.sin(row * 0.22) + rand() * 0.021
    const ridge = 0.035 + 0.105 * Math.sin((Math.PI * row) / 12)
    rows.push([
      plank(left, v, 0.012 + 0.088 * Math.sin((Math.PI * row) / 12)),
      plank(left * 0.62, v, ridge * 0.76),
      plank(-0.04, v, ridge),
      plank(right * 0.8, v, ridge * 0.86),
      plank(right, v, 0.008),
    ])
  }
  for (let row = 0; row < 12; row++) {
    const a = rows[row][0],
      b = rows[row + 1][0]
    const end = face([[a[0], 0.001, a[2]], a, b, [b[0], 0.001, b[2]]], [86 + (row % 3) * 6, 69, 49])
    end.material = 7
    mesh.push(end)
  }
  for (const edge of [rows[0], rows[12]])
    for (let j = 0; j < 4; j++) {
      const a = edge[j],
        b = edge[j + 1],
        side = face([a, b, [b[0], 0.001, b[2]], [a[0], 0.001, a[2]]], [80, 70, 54])
      side.material = 1
      mesh.push(side)
    }
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 4; x++) {
      const k = rand() * 11
      const f = face(
        [rows[y][x], rows[y][x + 1], rows[y + 1][x + 1], rows[y + 1][x]],
        [107 + k, 85 + k * 0.85, 56 + k * 0.66],
      )
      f.timber = s
      mesh.push(f)
    }
  for (let i = 0; i < 22; i++) {
    const v = rand() * 0.24 - 0.08,
      x = rand() * 0.36 - 0.25
    const h = 0.036 + 0.105 * Math.sin((Math.PI * (v + 0.1)) / 0.288)
    mesh.push(
      face(
        [plank(x, v, h), plank(x + 0.14 + rand() * 0.1, v + 0.002, h - 0.008), plank(x, v + 0.003, h)],
        [52, 46, 35],
      ),
    )
  }
  contacts.push([s.east, s.north + 0.04, 0.61, 0.24])
}
function rim(mesh: Face[], s: Station) {
  // Irregular broken arc of a ceramic rim, emerging through the mud. Profiles are in metres.
  const profile = [
    [0.172, 0.003],
    [0.202, 0.088],
    [0.199, 0.1],
    [0.187, 0.096],
    [0.16, 0.017],
  ]
  const colors: Color[] = [
    [163, 165, 133],
    [219, 216, 180],
    [193, 202, 171],
    [134, 152, 129],
  ]
  contacts.push([s.east, s.north, 0.29, 0.27])
  const ring = (a: number, p: number): Vec => [
    s.east + profile[p][0] * Math.cos(a),
    Math.max(0.002, profile[p][1] + 0.035 * Math.sin(a)),
    s.north + profile[p][0] * Math.sin(a),
  ]
  for (let i = 0; i < 22; i++) {
    const a = (i - 22) * 0.18
    for (let j = 0; j < 4; j++)
      mesh.push(face([ring(a, j), ring(a + 0.18, j), ring(a + 0.18, j + 1), ring(a, j + 1)], colors[j]))
  }
  for (const end of [0, -22 * 0.18])
    mesh.push({
      ...face(
        profile.map((_, i) => ring(end, i)),
        [193, 169, 133],
      ),
      material: 8,
    })
}
function verticalRope(mesh: Face[], x: number, z: number) {
  const point = (i: number, j: number): Vec => {
    const y = 0.16 + i * 0.09,
      a = (j * Math.PI) / 3 + i * 0.18
    return [x + 0.027 * Math.sin(y * 1.25) + 0.015 * Math.cos(a), y, z + 0.015 * Math.sin(a)]
  }
  for (let i = 0; i < 44; i++)
    for (let j = 0; j < 6; j++) {
      const c: Color = (i + j) % 5 === 0 ? [108, 99, 61] : [207, 174, 93]
      mesh.push(face([point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)], c))
    }
}
function createSite() {
  const mesh: Face[] = [],
    rand = seeded(1943)
  for (let i = 0; i < 118; i++) {
    const x = rand() * 8 - 4,
      z = rand() * 11 - 3,
      radius = 0.012 + rand() ** 3 * 0.09
    if (Math.abs(x) < 0.22 || water.sites.some((s) => Math.hypot(x - s.east, z - s.north) < 0.55)) continue
    const k = rand() * 34
    pebble(mesh, x, z, radius, radius * 0.38, [96 + k, 99 + k, 77 + k], rand)
  }
  pebble(mesh, -0.12, 0, 0.1, 0.14, [90, 95, 78], rand)
  verticalRope(mesh, -0.12, 0)
  for (const s of water.sites) {
    if (s.id === 'timber') wood(mesh, bodyCentre(s), rand)
    else {
      const start = mesh.length
      rim(mesh, bodyCentre(s))
      for (const f of mesh.slice(start)) f.material ??= 2
    }
  }
  return mesh
}
export const world = [...createSite(), ...staticEquipment()]
const textureSize = 512
function makeMud() {
  const rand = seeded(841),
    size = textureSize,
    tile = new Uint8Array(size * size)
  const grids = [8, 32, 128].map((n) => ({ n, v: Float32Array.from({ length: n * n }, () => rand()) }))
  function sample(g: (typeof grids)[number], x: number, y: number) {
    const u = (x * g.n) / size,
      v = (y * g.n) / size,
      i = Math.floor(u),
      j = Math.floor(v)
    const a = u - i,
      b = v - j,
      mask = g.n - 1
    const at = (dx: number, dy: number) => g.v[((j + dy) & mask) * g.n + ((i + dx) & mask)]
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const coarse = sample(grids[0], x, y),
        fine = sample(grids[1], x, y)
      const ripple = Math.cos((Math.PI * 2 * (x * 2 + y * 9)) / size + coarse * 4 + fine * 0.7)
      tile[y * size + x] =
        79 + coarse * 28 + fine * 33 + sample(grids[2], x, y) * 26 + ripple * 9 + rand() * 24
    }
  return tile
}
let mud: Uint8Array | undefined
// Bake local contact darkening onto the seabed, in the same metre coordinates as the meshes.
const shadowWidth = 512,
  shadowHeight = 640
function bedShadows() {
  const grid = new Uint8Array(shadowWidth * shadowHeight)
  for (const [x, z, rx, rz] of contacts) {
    const cx = (x + 4) * 64,
      cy = (z + 3) * 64,
      wx = rx * 64,
      wz = rz * 64
    for (let y = Math.max(0, Math.floor(cy - wz)); y < Math.min(shadowHeight, cy + wz + 1); y++)
      for (let i = Math.max(0, Math.floor(cx - wx)); i < Math.min(shadowWidth, cx + wx + 1); i++) {
        const rr = ((i - cx) / wx) ** 2 + ((y - cy) / wz) ** 2,
          index = y * shadowWidth + i
        grid[index] = Math.max(grid[index], Math.round(95 * Math.max(0, 1 - rr) ** 2))
      }
  }
  return grid
}
const shadows = bedShadows()
function woodMaterial() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 190
  const g = c.getContext('2d')!,
    img = g.createImageData(c.width, c.height),
    r = seeded(725)
  for (let y = 0, index = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++, index += 4) {
      const strand = y + 3.4 * Math.sin(x * 0.012 + y * 0.059) + 1.5 * Math.sin(x * 0.026 + y * 0.19)
      const groove = (0.5 + 0.5 * Math.sin(strand * 1.14)) ** 4
      const pore = 25 * groove + 14 * (0.5 + 0.5 * Math.cos(strand * 0.54 + x * 0.009)) ** 3
      const dust = (texAt(x, y) - 135) * 0.43
      const tone = 137 - pore + 11 * Math.sin(strand * 0.11) + dust + r() * 13
      img.data[index] = tone
      img.data[index + 1] = tone * 0.82 + 4
      img.data[index + 2] = tone * 0.62 + 7
      img.data[index + 3] = 255
    }
  g.putImageData(img, 0, 0)
  for (let i = 0; i < 65; i++) {
    const x = r() * 490,
      y = r() * 188,
      length = 9 + r() ** 2 * 94
    g.strokeStyle = 'rgba(38,40,27,' + (0.18 + r() * 0.44) + ')'
    g.lineWidth = 0.6 + r() * 1.3
    g.beginPath()
    g.moveTo(x, y)
    g.bezierCurveTo(x + length * 0.3, y - 2.2, x + length * 0.72, y + 1.5, x + length, y + r() * 3 - 1)
    g.stroke()
  }
  return c
  function texAt(x: number, y: number) {
    return mud![((y & 511) << 9) + (x & 511)]
  }
}
interface Projected {
  x: number
  y: number
  d: number
}
function timberGrain(
  ctx: CanvasRenderingContext2D,
  material: HTMLCanvasElement,
  f: Face,
  screen: Projected[],
  alpha: number,
) {
  const s = f.timber!
  const uv = f.points.map(([x, , z]) => [
    (x - s.east + 0.5) * 512,
    (z - s.north - (x - s.east) * 0.14 + 0.13) * 512,
  ])
  // Map each triangle separately so the grain stays fixed to the timber as the observer turns.
  for (let i = 1; i < uv.length - 1; i++) {
    const a = uv[0],
      b = uv[i],
      c = uv[i + 1],
      p = screen[0],
      q = screen[i],
      r = screen[i + 1]
    const u = b[0] - a[0],
      v = b[1] - a[1],
      s1 = c[0] - a[0],
      t = c[1] - a[1],
      det = u * t - v * s1
    if (Math.abs(det) < 0.001) continue
    const ax = ((q.x - p.x) * t - (r.x - p.x) * v) / det,
      ay = ((q.y - p.y) * t - (r.y - p.y) * v) / det
    const bx = ((r.x - p.x) * u - (q.x - p.x) * s1) / det,
      by = ((r.y - p.y) * u - (q.y - p.y) * s1) / det
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(q.x, q.y)
    ctx.lineTo(r.x, r.y)
    ctx.closePath()
    ctx.clip()
    ctx.globalAlpha = alpha
    ctx.transform(ax, ay, bx, by, p.x - ax * a[0] - bx * a[1], p.y - ay * a[0] - by * a[1])
    ctx.drawImage(material, 0, 0)
    ctx.restore()
  }
}
const motes = (() => {
  const rand = seeded(435)
  return Array.from({ length: 440 }, () => [rand() * 7 - 3.5, rand() * 3, rand() * 9 - 2.8, rand()] as const)
})()
export function softwareRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const layer = document.createElement('canvas'),
    ground = layer.getContext('2d', { alpha: false })!
  const tex = (mud ??= makeMud())
  const grainMap = woodMaterial()
  let pixels: ImageData
  function seabed(p: Pose, w: number, h: number) {
    const rw = Math.max(2, Math.min(610, Math.round(w * 0.75))),
      rh = Math.max(2, Math.round((h * rw) / w))
    if (layer.width !== rw || layer.height !== rh || !pixels) {
      layer.width = rw
      layer.height = rh
      pixels = ground.createImageData(rw, rh)
    }
    const out = pixels.data,
      lens = rh * focalRatio,
      sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw)
    const sp = Math.sin(p.pitch),
      cp = Math.cos(p.pitch),
      vis = visibility(p)
    for (let y = 0, index = 0; y < rh; y++) {
      const up = (rh * 0.5 - y) / lens,
        vertical = sp + up * cp
      const d = vertical < -0.001 ? -p.h / vertical : 40
      const along = d * (cp - up * sp),
        dx = ((d * cos) / lens) * 128,
        dz = ((-d * sin) / lens) * 128
      let tx = (p.x + along * sin) * 128 - rw * 0.5 * dx,
        tz = (p.z + along * cos) * 128 - rw * 0.5 * dz
      const transmission = vertical < 0 ? Math.exp(-Math.max(0, d - 0.28) / (vis * 0.72)) : 0
      const back = clamp(0.55 + up * 0.32, 0.16, 1)
      const cold = [fog[0] + 6 * back, fog[1] + 13 * back, fog[2] + 12 * back]
      const beamY = (y / rh - 0.54) * 1.8
      for (let x = 0; x < rw; x++, index += 4, tx += dx, tz += dz) {
        const beamX = (((x / rw - (p.sideLight ? 0.24 : 0.46)) * w) / h) * 1.55
        const beam = p.lamp ? 0.38 + 1.35 / (1 + beamX * beamX * 1.4 + beamY * beamY) : 0.37
        const grain = tex[((Math.floor(tz) & 511) << 9) + (Math.floor(tx) & 511)]
        const ix = Math.floor(tx / 2) + 256,
          iz = Math.floor(tz / 2) + 192
        const shadow =
          ix >= 0 && ix < shadowWidth && iz >= 0 && iz < shadowHeight ? shadows[iz * shadowWidth + ix] : 0
        const light = grain * beam * (1 - shadow / 255),
          t = transmission,
          inv = 1 - t
        out[index] = cold[0] * inv + light * 0.86 * t
        out[index + 1] = cold[1] * inv + light * 0.84 * t
        out[index + 2] = cold[2] * inv + light * 0.65 * t
        out[index + 3] = 255
      }
    }
    ground.putImageData(pixels, 0, 0)
    ctx.drawImage(layer, 0, 0, w, h)
  }
  return function draw(p: Pose, work: Work, tape: Tape | null, time: number, rise: number) {
    const w = canvas.width,
      h = canvas.height,
      lens = h * focalRatio,
      view = camera(p),
      vis = visibility(p)
    const reach = p.sideLight ? 0.69 : 0.12
    const lampX = p.x - Math.cos(p.yaw) * reach,
      lampY = p.h + (p.sideLight ? -0.2 : 0.12),
      lampZ = p.z + Math.sin(p.yaw) * reach
    seabed(p, w, h)
    function screen(point: Vec) {
      const v = view(point)
      return { x: w / 2 + (lens * v.across) / v.depth, y: h / 2 - (lens * v.up) / v.depth, d: v.depth }
    }
    const faces = [...world, ...instruments(work, p, rise), ...tapeFaces(tape)]
    const visible = faces
      .map((f) => ({ f, d: view(f.center).depth }))
      .filter((o) => o.d > 0.035 && o.d < vis * 2.35)
    visible.sort((a, b) => b.d - a.d)
    for (const { f, d } of visible) {
      const points = f.points.map(screen)
      if (
        points.some((v) => v.d < 0.035) ||
        points.every((v) => v.x < 0) ||
        points.every((v) => v.x > w) ||
        points.every((v) => v.y < 0) ||
        points.every((v) => v.y > h)
      )
        continue
      const t = Math.exp(-Math.max(0, d - 0.25) / (vis * 0.74)),
        v = screen(f.center)
      const off = ((v.x - w * (p.sideLight ? 0.24 : 0.46)) / h) ** 2 + ((v.y - h * 0.54) / h) ** 2
      const [cx, cy, cz] = f.center,
        [nx, ny, nz] = f.normal
      const side = nx * (p.x - cx) + ny * (p.h - cy) + nz * (p.z - cz) < 0 ? -1 : 1
      const lx = lampX - cx,
        ly = lampY - cy,
        lz = lampZ - cz
      const incidence = Math.max(0, (side * (nx * lx + ny * ly + nz * lz)) / (Math.hypot(lx, ly, lz) || 1))
      const light = p.lamp ? 0.48 + (0.34 + 0.76 * incidence) / (1 + off * 3.1) : 0.37 * f.shade
      const rgb = f.color.map((c, i) => Math.round(c * light * t + fog[i] * (1 - t)))
      ctx.fillStyle = 'rgb(' + rgb.join(',') + ')'
      ctx.beginPath()
      points.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)))
      ctx.closePath()
      ctx.fill()
      if (f.timber && d < vis * 1.55) timberGrain(ctx, grainMap, f, points, t * (p.lamp ? 0.92 : 0.26))
    }
    for (const [end, label] of lineEnds(visibleBaseline(work))) {
      const v = screen([end.east, 0.17, end.north])
      if (v.d < 0.18 || v.d > vis * 1.08 || Math.cos(p.yaw) < 0.1) continue
      const size = Math.min(h * 0.12, (lens * 0.06) / v.d),
        opacity = Math.exp(-v.d / (vis * 1.9))
      ctx.globalAlpha = opacity
      ctx.fillStyle = '#aaa88b'
      ctx.fillRect(v.x - size * 2.4, v.y - size * 0.72, size * 4.8, size * 1.37)
      ctx.font = 'bold ' + size + 'px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#303b30'
      ctx.fillText(label, v.x, v.y)
    }
    ctx.globalAlpha = 1
    for (const [x, y, z, seed] of motes) {
      const v = screen([
        x + 0.08 * Math.sin(time * 0.24 + seed * 20),
        y + 0.04 * Math.cos(time * 0.27 + seed * 9),
        z,
      ])
      if (v.d < 0.12 || v.d > vis * 1.4 || v.x < 0 || v.x > w || v.y < 0 || v.y > h) continue
      ctx.fillStyle = 'rgba(210,222,192,' + (p.lamp ? 0.15 : 0.055) * (1 + 0.8 * p.silt) * (0.4 + seed) + ')'
      ctx.beginPath()
      ctx.arc(v.x, v.y, clamp((lens * 0.0019) / v.d, 0.55, 3), 0, Math.PI * 2)
      ctx.fill()
    }
    const edge = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      h * 0.26,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.55,
    )
    edge.addColorStop(0, 'rgba(4,23,25,0)')
    edge.addColorStop(1, 'rgba(4,20,22,0.49)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, w, h)
  }
}
