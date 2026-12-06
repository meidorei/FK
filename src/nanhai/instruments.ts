import {
  basket,
  box,
  boundary,
  loose,
  patch,
  pin,
  pinTip,
  scaleEnds,
  placedScale,
  frameCorners,
  visibleBaseline,
  sectionZ,
  tray,
  wallPoint,
  xyz,
  type Work,
} from './fieldwork'
import {
  bone,
  black,
  brass,
  face,
  seeded,
  strip,
  type Color,
  type Face,
  type Tape,
  type Vec,
} from './diveMesh'
import type { Pose } from './dive'
import {
  bedDistance,
  fromLine,
  lineEnds,
  lineLength,
  reelPoint,
  type Baseline,
  type BedPoint,
} from './baseline'

const steel: Color = [109, 131, 128],
  rust: Color = [120, 83, 55],
  cord: Color = [185, 146, 78]
const clay: Color = [129, 116, 87],
  ochre: Color = [166, 144, 110],
  sand: Color = [110, 116, 99]
function plate(out: Face[], pts: Vec[], color: Color, material = 0) {
  const f = face(pts, color)
  f.material = material
  out.push(f)
}
function rod(out: Face[], a: Vec, b: Vec, r: number, color: Color, material = 3, endRadius = r, sides = 8) {
  const d = b.map((n, i) => n - a[i]),
    length = Math.hypot(...d)
  if (!length) return
  const dx = d[0] / length,
    dy = d[1] / length,
    dz = d[2] / length
  const flat = Math.hypot(dx, dz),
    ux = flat ? dz / flat : 1,
    uz = flat ? -dx / flat : 0
  const vx = dy * uz,
    vy = dz * ux - dx * uz,
    vz = -dy * ux
  function circle(c: Vec, radius: number, i: number): Vec {
    const angle = (Math.PI * 2 * i) / sides,
      co = Math.cos(angle) * radius,
      si = Math.sin(angle) * radius
    return [c[0] + co * ux + si * vx, c[1] + si * vy, c[2] + co * uz + si * vz]
  }
  for (let i = 0; i < sides; i++)
    plate(
      out,
      [circle(a, r, i), circle(b, endRadius, i), circle(b, endRadius, i + 1), circle(a, r, i + 1)],
      color,
      material,
    )
  plate(
    out,
    Array.from({ length: sides }, (_, i) => circle(b, endRadius, i)),
    color,
    material,
  )
}
function container(
  out: Face[],
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  closed: boolean,
) {
  const corners = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ]
  const at = (i: number, top: boolean): Vec => [
    x + corners[i % 4][0] * (top ? 1 : 0.87),
    y + (top ? h : 0),
    z + corners[i % 4][1] * (top ? 1 : 0.87),
  ]
  plate(
    out,
    corners.map((_, i) => at(i, false)),
    [77, 95, 83],
  )
  for (let i = 0; i < 4; i++) {
    plate(out, [at(i, false), at(i + 1, false), at(i + 1, true), at(i, true)], [94, 116, 102])
    rod(out, at(i, true), at(i + 1, true), 0.006, [176, 177, 141])
  }
  if (closed) {
    plate(
      out,
      corners.map((_, i) => at(i, true)),
      [140, 153, 130],
    )
    out.push(strip(x - w * 0.7, z, x + w * 0.6, z, y + h + 0.002, 0.057, bone))
    for (let i = 0; i < 3; i++)
      out.push(
        strip(
          x - w * 0.52,
          z - 0.012 + i * 0.011,
          x + w * (i === 2 ? 0.05 : 0.39),
          z - 0.012 + i * 0.011,
          y + h + 0.0025,
          0.003,
          black,
        ),
      )
  }
}
function sherd(out: Face[], x: number, y: number, z: number) {
  const outline = [
    [-0.084, -0.043],
    [-0.041, -0.072],
    [0.019, -0.059],
    [0.081, -0.025],
    [0.068, 0.034],
    [0.008, 0.076],
    [-0.069, 0.043],
  ]
  const pts: Vec[] = outline.map(([dx, dz]) => [x + dx, y + 0.02 + 2.25 * dx * dx + 0.14 * dz, z + dz])
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length]
    plate(out, [[x, y + 0.012, z], a, b], [167 + i * 2, 196 + i, 161], 2)
    plate(out, [a, b, [b[0], b[1] - 0.014, b[2]], [a[0], a[1] - 0.014, a[2]]], [196, 170, 135], 8)
  }
}
export function staticEquipment() {
  const out: Face[] = []
  const rand = seeded(90671)
  // Short adjacent runs of mostly buried planking give the port board a hull context.
  for (let band = 0; band < 3; band++) {
    const nodes: Vec[][] = []
    for (let i = 0; i <= 20; i++) {
      const u = i / 20,
        x = 0.85 + u * 1.53 + band * 0.045
      const z = 1.73 + band * 0.115 + u * 0.24 + 0.018 * Math.sin(u * 5 + band)
      const hump = Math.sin(Math.PI * u) ** 0.8 * (0.05 + 0.021 * band)
      const edge = 0.02 + 0.093 * Math.sin(Math.PI * u) ** 0.65
      nodes.push([
        [x, 0.004 + hump * 0.7, z],
        [x + 0.013, hump + 0.008, z + edge * 0.5],
        [x, 0.003 + hump * 0.65, z + edge],
      ])
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 2; j++)
        plate(
          out,
          [nodes[i][j], nodes[i + 1][j], nodes[i + 1][j + 1], nodes[i][j + 1]],
          [93 + band * 3, 79 + band * 2, 58],
          1,
        )
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * 4.3 - 2.1,
      z = rand() * 5.6 - 0.55
    if (Math.abs(x) < 0.18 || Math.hypot(x + 0.83, z - 3.26) < 0.52 || Math.hypot(x - 1.05, z - 1.62) < 0.47)
      continue
    const r = 0.012 + rand() ** 2 * 0.041,
      a = rand() * 6.28,
      points: Vec[] = []
    for (let j = 0; j < 7; j++) {
      const t = a + j * 0.31,
        k = r * (0.86 + rand() * 0.23)
      points.push([x + Math.cos(t) * k, 0.003 + Math.sin((j * Math.PI) / 6) * r * 0.2, z + Math.sin(t) * k])
    }
    for (let j = 0; j < 6; j++)
      plate(out, [[x, 0.003, z], points[j], points[j + 1]], [144 + j * 2, 143 + j, 119], 5)
  }
  // The angle and visible length are teaching geometry. Only the contact with the port board is documented.
  rod(out, xyz(pin), pinTip, 0.016, steel, 3, 0.014, 12)
  rod(out, [1.139, 0.14, 1.685], [1.149, 0.159, 1.691], 0.017, rust)
  rod(out, [1.282, 0.438, 1.775], [1.295, 0.454, 1.781], 0.018, [151, 144, 116])
  for (let i = 0; i < 7; i++) {
    const y = 0.48 + i * 0.53
    rod(out, [-0.148, y, -0.016], [-0.09, y + 0.044, 0.015], 0.026, cord, 4)
    rod(out, [-0.078, y + 0.034, 0.004], [-0.155, y + 0.071, -0.012], 0.021, cord, 4, 0.011)
  }
  // The retained north wall. The two materials share a wavy geometric contact.
  for (let i = 0; i < 24; i++) {
    const a = i / 24,
      b = (i + 1) / 24
    plate(
      out,
      [
        wallPoint({ u: a, v: 0 }),
        wallPoint({ u: b, v: 0 }),
        wallPoint({ u: b, v: boundary(b) }),
        wallPoint({ u: a, v: boundary(a) }),
      ],
      ochre,
      5,
    )
    plate(
      out,
      [
        wallPoint({ u: a, v: boundary(a) }),
        wallPoint({ u: b, v: boundary(b) }),
        wallPoint({ u: b, v: 1 }),
        wallPoint({ u: a, v: 1 }),
      ],
      sand,
      6,
    )
    const x = patch.left + a * (patch.right - patch.left),
      x2 = patch.left + b * (patch.right - patch.left)
    plate(
      out,
      [
        [x, patch.top, sectionZ],
        [x2, patch.top, sectionZ],
        [x2, 0.009, patch.back + 0.31],
        [x, 0.009, patch.back + 0.31],
      ],
      clay,
      5,
    )
  }
  for (let i = 0; i < 110; i++) {
    const u = rand(),
      v = boundary(u) + 0.035 + rand() * 0.31
    const [x, y, z] = wallPoint({ u, v }),
      size = 0.0012 + rand() * 0.003
    plate(
      out,
      [
        [x - size, y, z - 0.0006],
        [x, y + size, z - 0.001],
        [x + size * 1.4, y, z - 0.001],
        [x, y - size * 0.6, z - 0.001],
      ],
      [172, 165, 133],
      6,
    )
  }
  return out
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}
const bedMeshes = new WeakMap<number[], Face[]>()
function sediment(cells: number[]) {
  const existing = bedMeshes.get(cells)
  if (existing) return existing
  const cleared = new Set(cells),
    out: Face[] = []
  const dx = (patch.right - patch.left) / patch.cols,
    dz = (patch.back - patch.front) / patch.rows
  const lastRow = patch.rows - 2
  const cut = (col: number, row: number) =>
    Number(
      cleared.has(
        Math.max(0, Math.min(lastRow, row)) * patch.cols + Math.max(0, Math.min(patch.cols - 1, col)),
      ),
    )
  function surface(x: number, z: number): Vec {
    const nearBreak = Math.exp(-(((x + 0.61) / 0.105) ** 2 + ((z - 3.29) / 0.14) ** 2))
    const deposit = Math.max(
      0.016,
      0.11 + 0.024 * Math.sin(x * 15 + z * 19) + 0.016 * Math.cos(z * 25) - 0.09 * nearBreak,
    )
    const bank = mix(deposit, patch.top, smooth((z - sectionZ + dz) / dz))
    // A firm lip holds both scale ends in their recorded plane before and after brushing.
    const front = smooth((z - patch.front) / 0.065)
    const intact = mix(scaleEnds[0][1] - 0.004, bank, front)
    const shore =
      smooth((z - patch.front + 0.12) / 0.069) *
      smooth((x - patch.left + 0.073) / 0.073) *
      smooth((patch.right + 0.073 - x) / 0.073)
    // The log records grid squares. Interpolate their centres to form the sloping edges of the cut.
    const gx = (x - patch.left) / dx - 0.5 + 0.08 * Math.sin(z * 46 + x * 17)
    const gz = (z - patch.front) / dz - 0.5 + 0.07 * Math.sin(x * 44 - z * 13)
    const col = Math.floor(gx),
      row = Math.floor(gz),
      u = smooth(gx - col),
      v = smooth(gz - row)
    const brushed = mix(
      mix(cut(col, row), cut(col + 1, row), u),
      mix(cut(col, row + 1), cut(col + 1, row + 1), u),
      v,
    )
    const floor = 0.008 + 0.003 * Math.sin(x * 36 + z * 21)
    return [x, mix(0, mix(intact, floor, brushed * front), shore), z]
  }
  const cols = patch.cols * 3 + 6,
    rows = (patch.rows - 1) * 3 + 4
  let prev: Vec[] = []
  for (let r = 0; r <= rows; r++) {
    const z = mix(patch.front - 0.12, sectionZ, r / rows)
    const next = Array.from({ length: cols + 1 }, (_, c) =>
      surface(mix(patch.left - 0.074, patch.right + 0.074, c / cols), z),
    )
    if (r) for (let c = 0; c < cols; c++) plate(out, [prev[c], next[c], next[c + 1], prev[c + 1]], clay, 5)
    prev = next
  }
  bedMeshes.set(cells, out)
  return out
}
function fieldBasket(out: Face[], rise: number, filled: boolean, tubes: number) {
  if (rise > 2.8) return
  const x = basket.east,
    z = basket.north,
    base = 0.012 + rise
  const point = (a: number, y: number): Vec => [
    x + (0.205 + y * 0.22) * Math.cos(a),
    base + y,
    z + (0.155 + y * 0.21) * Math.sin(a),
  ]
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      b = ((i + 1) * Math.PI) / 8
    rod(out, point(a, 0), point(a, 0.245), 0.006, steel, 3, 0.006, 5)
    for (const y of [0, 0.07, 0.14, 0.235])
      rod(out, point(a, y), point(b, y), y > 0.2 ? 0.009 : 0.004, steel, 3, undefined, 5)
    plate(out, [[x, base, z], point(a, 0), point(b, 0)], [83, 101, 88], 3)
  }
  for (const a of [0, Math.PI]) rod(out, point(a, 0.235), [x, base + 0.47, z], 0.008, cord, 4)
  rod(out, [x, base + 0.47, z], [-0.14, base + 0.66, z - 0.06], 0.009, cord, 4)
  if (filled) {
    container(out, x, base + 0.015, z, 0.12, 0.079, 0.115, true)
    for (let i = 0; i < tubes; i++) {
      const sx = x - 0.034 + i * 0.045
      rod(out, [sx, base + 0.142, z - 0.034], [sx, base + 0.142, z + 0.058], 0.011, [157, 143, 106])
      rod(out, [sx, base + 0.142, z + 0.048], [sx, base + 0.142, z + 0.061], 0.012, bone)
    }
  }
}
function surveyTape(out: Face[], line: Baseline | null, pose: Pose) {
  const reel = (end: BedPoint) => {
    const core: Vec = [end.east, 0.095, end.north]
    rod(out, [core[0], 0.028, core[2]], core, 0.075, brass, 3, 0.075, 14)
    rod(out, [core[0], 0.097, core[2]], [core[0], 0.107, core[2]], 0.087, steel, 3, 0.087, 14)
    rod(out, [core[0], 0.108, core[2]], [core[0], 0.123, core[2]], 0.028, black)
  }
  if (!line) {
    reel({ east: 0.12, north: -0.18 })
    return
  }
  const towards = line.b ?? reelPoint(pose)
  const laid = { a: line.a, b: towards }
  const length = line.b ? lineLength : Math.min(lineLength, bedDistance(line.a, towards))
  for (let i = 0; i / 10 < length - 0.001; i++) {
    const a = fromLine(laid, i / 10),
      b = fromLine(laid, Math.min(length, (i + 1) / 10))
    out.push(strip(a.east, a.north, b.east, b.north, 0.077, 0.048, brass))
    const left = fromLine(laid, i / 10, -0.024),
      right = fromLine(laid, i / 10, i % 5 ? 0.002 : 0.024)
    out.push(strip(left.east, left.north, right.east, right.north, 0.079, i % 5 ? 0.009 : 0.015, black))
  }
  for (const [end] of lineEnds(line)) {
    rod(out, [end.east, 0.003, end.north], [end.east, 0.133, end.north], 0.012, steel)
    rod(out, [end.east - 0.038, 0.127, end.north], [end.east + 0.038, 0.127, end.north], 0.015, bone)
  }
  if (!line.b) reel(fromLine(laid, length))
}
export function instruments(w: Work, p: Pose, rise: number) {
  const out: Face[] = [...sediment(w.cells)]
  surveyTape(out, visibleBaseline(w), p)
  fieldBasket(out, rise, w.recovery === 'inBasket' || w.recovery === 'sent', w.tubes.length)
  if (w.frame) {
    const corners = frameCorners(w.frameAt)
    corners.forEach((pt, i) => rod(out, pt, corners[(i + 1) % 4], 0.009, [164, 165, 134]))
  }
  if (w.scale) {
    const [left, right] = placedScale(w.scaleAt),
      y = left[1],
      z = left[2]
    const scaleWidth = 0.046
    for (let i = 0; i < 10; i++) {
      const x = mix(left[0], right[0], i / 10)
      out.push(strip(x, z, x + 0.05, z, y, scaleWidth, i % 2 ? black : bone))
      for (let j = 1; j < 5; j++) {
        const tick = x + j * 0.01
        out.push(strip(tick, z - scaleWidth / 2, tick, z - 0.011, y + 0.0005, 0.0015, i % 2 ? bone : black))
      }
    }
  }
  if (w.recovery === 'bed' || w.recovery === 'supported' || w.recovery === 'lifted') {
    const lift = w.recovery === 'lifted' ? 0.16 : 0
    sherd(out, loose.east, 0.036 + lift, loose.north)
    if (w.checked) {
      const x = w.recovery === 'bed' ? tray.east + (loose.east - tray.east) * w.slide : loose.east
      container(out, x, 0.016 + lift, tray.north, 0.133, 0.101, 0.019, false)
    }
    if (w.checked) container(out, box.east, 0.012, box.north, 0.12, 0.086, 0.075, false)
  }
  if (w.recovery === 'packed') {
    const f = 0.4,
      r = 0.22,
      down = -0.205
    const along = f * Math.cos(p.pitch) - down * Math.sin(p.pitch)
    container(
      out,
      p.x + Math.sin(p.yaw) * along + Math.cos(p.yaw) * r,
      p.h + f * Math.sin(p.pitch) + down * Math.cos(p.pitch),
      p.z + Math.cos(p.yaw) * along - Math.sin(p.yaw) * r,
      0.078,
      0.056,
      0.053,
      true,
    )
  }
  for (const tube of w.tubes) {
    const a = wallPoint(tube.point)
    rod(out, [a[0], a[1], a[2] + 0.001], [a[0], a[1], a[2] - 0.008], 0.009, [59, 56, 43], 5)
    if (!tube.label)
      rod(out, [a[0], a[1], a[2] - 0.008], [a[0], a[1] + 0.008, a[2] - 0.078], 0.012, [179, 189, 159])
  }
  return out
}
export function tapeFaces(tape: Tape | null) {
  const out: Face[] = []
  if (tape)
    for (let i = 0; i < 16; i++) {
      const a = i / 16,
        b = (i + 1) / 16,
        s = tape.site
      out.push(
        strip(
          mix(tape.anchor.east, s.east, a),
          mix(tape.anchor.north, s.north, a),
          mix(tape.anchor.east, s.east, b),
          mix(tape.anchor.north, s.north, b),
          0.119,
          0.024,
          i % 2 ? bone : [181, 129, 83],
        ),
      )
    }
  return out
}
