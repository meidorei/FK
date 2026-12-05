import type { Mesh, V3 } from './siteMesh'
import type { FindKind } from './landscape'
import measurements from '../../public/cases/dazuizi/specimens.json' with { type: 'json' }

const tau = Math.PI * 2
type Point = (v: number, a: number) => V3
type Paint = number | ((v: number, a: number, p: V3) => number)
type Profile = [radius: number, height: number][]
const cache = new Map<string, Mesh>()
const wave = (x: number, y: number, z: number) =>
  (Math.sin(x * 9.1 + z * 5.7 + y) +
    0.5 * Math.cos(z * 15.1 - x * 4.4 + y * 6.3) +
    0.24 * Math.sin(x * 31 - z * 23 + y * 11)) /
  1.74
const tint = (c: number, light: number) =>
  (Math.min(255, Math.round((c >> 16) * light)) << 16) |
  (Math.min(255, Math.round(((c >> 8) & 255) * light)) << 8) |
  Math.min(255, Math.round((c & 255) * light))
function mix(a: number, b: number, t: number) {
  const channel = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}
const clay = 0xb77858,
  grey = 0x918a79
function surface(mesh: Mesh, rows: number, sides: number, at: Point, paint: Paint) {
  const points: V3[][] = [],
    colors: number[][] = []
  for (let j = 0; j <= rows; j++) {
    const v = j / rows
    const ring: V3[] = [],
      color: number[] = []
    for (let i = 0; i < sides; i++) {
      const a = (tau * i) / sides,
        p = at(v, a),
        da = 0.003,
        dv = 0.0007
      const left = at(v, a - da),
        right = at(v, a + da)
      const lo = at(Math.max(0, v - dv), a),
        hi = at(Math.min(1, v + dv), a)
      const ax = hi[0] - lo[0],
        ay = hi[1] - lo[1],
        az = hi[2] - lo[2]
      const bx = right[0] - left[0],
        by = right[1] - left[1],
        bz = right[2] - left[2]
      const nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx
      const length = Math.hypot(nx, ny, nz) || 1
      const incidence = (-0.48 * nx + 0.8 * ny + 0.36 * nz) / length
      const light = (0.78 + 0.32 * incidence + 0.06 * Math.max(0, ny / length)) * (1 + 0.045 * wave(...p))
      ring.push(p)
      color.push(tint(typeof paint === 'number' ? paint : paint(v, a, p), light))
    }
    points.push(ring)
    colors.push(color)
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides,
        a = points[j],
        b = points[j + 1],
        c = colors[j],
        d = colors[j + 1]
      mesh.push(
        { p: [a[i], b[i], b[k]], color: c[i], vertexColors: [c[i], d[i], d[k]] },
        { p: [a[i], b[k], a[k]], color: c[i], vertexColors: [c[i], d[k], c[k]] },
      )
    }
}
function profileAt(profile: Profile, v: number): [number, number] {
  const f = v * (profile.length - 1),
    j = Math.min(profile.length - 2, Math.floor(f)),
    t = f - j
  const radius = profile[j][0] * (1 - t) + profile[j + 1][0] * t
  return [radius <= 0.00101 ? 0 : radius, profile[j][1] * (1 - t) + profile[j + 1][1] * t]
}
const irregular = (a: number) =>
  Math.sin(3 * a + 0.4) * 0.48 + Math.sin(5 * a - 1.3) * 0.29 + Math.sin(9 * a + 0.8) * 0.16
function turned(profile: Profile, rz = 1, rough = 0.014): Point {
  return (v, a) => {
    const [r, y] = profileAt(profile, v),
      rr = r * (1 + rough * irregular(a))
    return [rr * Math.cos(a), y + rough * 0.32 * r * Math.sin(3 * a - 0.3), rr * Math.sin(a) * rz]
  }
}
function whorl(mesh: Mesh, kind: FindKind, n: number) {
  const thin = kind === 'largeSpindle',
    h = thin ? (2 * 0.5) / 6.4 : kind === 'spindle' ? 2 / 3.9 : 0.58
  const profile: Profile = [
    [0.17, 0],
    [0.56, 0.006],
    [0.92, 0.033],
    [0.982, 0.13],
    [1, 0.48],
    [0.986, 0.79],
    [0.93, 0.94],
    [0.59, 0.994],
    [thin ? 0.226 : 0.245, 1],
    [thin ? 0.19 : 0.222, 0.85],
    [thin ? 0.152 : 0.142, 0.48],
    [thin ? 0.125 : 0.19, 0.11],
    [thin ? 0.12 : 0.22, 0.024],
    [thin ? 0.12 : 0.222, 0],
    [0.17, 0],
  ]
  // The two bores of F8 meet inside the disk. F27 tapers from one side.
  if (!thin) profile[0][0] = profile[profile.length - 1][0] = 0.222
  else profile[0][0] = profile[profile.length - 1][0] = 0.12
  const base = kind === 'spindleClay' ? clay : thin ? 0x9b8c77 : 0x87877c
  surface(
    mesh,
    (profile.length - 1) * 2,
    n,
    (v, a) => {
      const [r, y] = profileAt(profile, v)
      const delta = Math.atan2(Math.sin(a - 0.6), Math.cos(a - 0.6))
      const chip = thin
        ? 0.3 * Math.max(0, 1 - Math.abs(delta) / 0.43) * (1 + 0.13 * Math.cos(delta * 23))
        : 0
      const edge = Math.max(0, (r - 0.58) / 0.42)
      const rr = r * (1 + 0.009 * irregular(a)) - chip * edge
      return [rr * Math.cos(a), h * y + 0.008 * edge * irregular(a + 1), rr * Math.sin(a)]
    },
    (v, a, p) =>
      tint(
        base,
        (v > 0.6 && v < 0.94 ? 0.84 : 1) + 0.05 * wave(p[0] * 2, p[1], p[2]) + 0.015 * Math.sin(a * 12),
      ),
  )
}
function sinker(mesh: Mesh, n: number) {
  const h = (2 * 3.5) / 3.2
  const profile: Profile = [
    [0.001, 0],
    [0.17, 0.016],
    [0.3, 0.043],
    [0.52, 0.16],
    [0.76, 0.31],
    [0.97, 0.455],
    [1, 0.5],
    [0.965, 0.55],
    [0.75, 0.71],
    [0.5, 0.85],
    [0.28, 0.956],
    [0.15, 0.985],
    [0.001, 1],
  ]
  const groove = (a: number, y: number) => {
    const longitudinal = Math.exp(-((Math.cos(a) * 11) ** 2))
    const transverse = Math.exp(-(((y - 0.5) / 0.039) ** 2))
    return Math.max(longitudinal, transverse)
  }
  surface(
    mesh,
    (profile.length - 1) * 4,
    n * 2,
    (v, a) => {
      const [r, y] = profileAt(profile, v),
        cut = groove(a, y)
      const rr = r * (1 - 0.09 * cut + 0.018 * irregular(a))
      return [rr * Math.cos(a), h * (y - 0.011 * cut * Math.cos(Math.PI * y)), rr * Math.sin(a)]
    },
    (v, a, p) => tint(0xb56b4d, 1 - 0.28 * groove(a, profileAt(profile, v)[1]) + 0.045 * wave(...p)),
  )
}
// Normalized cross sections. The measured axes are calibrated after tessellation.
const stoneSections: Partial<Record<FindKind, [height: number, width: number, roughness: number]>> = {
  doubleSocket: [0.7, 0.45, 0.115],
  socket: [0.67, 0.75, 0.115],
  redPalette: [(2 * 1.6) / 19.6, 0.66, 0.085],
  whitePalette: [0.14, 0.66, 0.085],
  diskStone: [0.8, 6.5 / 7.5, 0.034],
  roller: [11 / 7, 1, 0.034],
  pestle: [0.86, 8.2 / 11.3, 0.055],
  ball: [1.84, 1, 0.055],
  disk: [0.29, 0.99, 0.035],
  whetstone: [0.27, 0.64, 0.085],
  sinkerStone: [0.56, 0.64, 0.074],
}
function slab(mesh: Mesh, kind: FindKind, n: number) {
  const dual = kind === 'doubleSocket',
    single = kind === 'socket',
    red = kind === 'redPalette',
    palette = red || kind === 'whitePalette'
  const disk = kind === 'diskStone',
    roller = kind === 'roller',
    pestle = kind === 'pestle',
    ball = kind === 'ball'
  const [h, width, rough] = stoneSections[kind] ?? [0.49, 0.75, 0.055]
  const profile: Profile =
    ball || pestle
      ? [
          [0.001, 0.005],
          [0.36, 0.025],
          [0.68, 0.1],
          [0.91, 0.24],
          [1, 0.46],
          [0.94, 0.69],
          [0.72, 0.87],
          [0.43, 0.96],
          [0.001, 1],
        ]
      : [
          [0.001, 0.02],
          [0.32, 0.018],
          [0.68, 0],
          [0.86, 0.035],
          [0.95, 0.13],
          [1, 0.45],
          [0.97, 0.77],
          [0.9, 0.92],
          [0.67, 1],
          [0.34, 0.99],
          [0.001, 0.98],
        ]
  const at: Point = (v, a) => {
    const [r, t] = profileAt(profile, v),
      xx = r * Math.cos(a),
      zz = r * Math.sin(a)
    const rad = 1 + rough * irregular(a) + rough * 0.16 * Math.sin(3 * a + 4 * t)
    const cup = (cx: number) =>
      Math.exp(-(((xx - cx) / (dual ? 0.226 : 0.35)) ** 2 + (zz / (dual ? 0.47 : 0.42)) ** 2) * 1.28)
    const depress = dual ? cup(-0.38) + cup(0.37) : single || roller || disk ? cup(0) : 0
    const bottomDip = (disk ? 0.34 : roller ? 0.2 : 0) * depress * Math.max(0, 1 - 2 * t)
    const topDip =
      (dual ? 0.41 : single ? 0.39 : disk ? 0.34 : roller ? 0.2 : 0) * depress * Math.max(0, 2 * t - 1)
    return [xx * rad, h * (t + bottomDip - topDip + 0.018 * r * irregular(a + 1)), zz * rad * width]
  }
  surface(mesh, (profile.length - 1) * 4, n, at, (v, _a, p) => {
    const stone = kind === 'disk' ? 0x987f68 : pestle ? 0xa09780 : palette ? 0x918b7a : 0x908877
    if (palette && v > 0.66) {
      const rr = Math.hypot((p[0] + 0.055) / 0.47, (p[2] - 0.018) / 0.35)
      const mottling = wave(2.3 * p[0], 0.4, 3 * p[2])
      const coverage =
        Math.min(1, Math.max(0, (1.04 - rr + 0.17 * mottling) * 5.5)) * (0.78 + 0.21 * mottling)
      return mix(stone, red ? 0xad4c37 : 0xe6dac2, coverage)
    }
    const spall = pestle && p[0] > 0.64 && wave(p[0] * 2, 0.5, p[2] * 2) > 0.06
    return tint(spall ? 0xb3a58c : stone, 1 + 0.055 * wave(...p))
  })
}
function vesselStand(mesh: Mesh, segments: number) {
  const height = 1.38,
    waist = 0.74,
    holeHeight = 0.169,
    sides = segments * 2
  const halfSteps = Math.max(3, Math.round(sides * 0.053)),
    angularRadius = (tau * halfSteps) / sides
  const outside: Profile = [
    [1, 0],
    [0.996, 0.045],
    [0.84, 0.3],
    [0.64, 0.6],
    [0.586, 0.69],
    [0.602, 0.704],
    [0.651, 0.73],
    [0.651, 0.755],
    [0.608, 0.781],
    [0.591, 0.795],
    [0.68, 0.95],
    [0.83, 1.15],
    [0.958, 1.3],
    [0.967, 1.365],
    [0.95, height],
  ]
  const inside: Profile = [
    [0.905, 0],
    [0.89, 0.07],
    [0.69, 0.39],
    [0.525, 0.68],
    [0.525, 0.78],
    [0.54, 0.83],
    [0.7, 1.06],
    [0.873, 1.32],
    [0.9, height],
  ]
  function radius(path: Profile, y: number) {
    const end = path.findIndex(([, at]) => at >= y)
    if (end <= 0) return end < 0 ? path[path.length - 1][0] : path[0][0]
    const [r1, y1] = path[end - 1],
      [r2, y2] = path[end]
    return r1 + ((r2 - r1) * (y - y1)) / (y2 - y1)
  }
  function ring(r: number, y: number, a: number): V3 {
    const rr = r * (1 + 0.012 * irregular(a))
    return [rr * Math.cos(a), y + 0.002 * r * Math.sin(a * 3), rr * Math.sin(a)]
  }
  // Each contour follows the true opening. Coincident vertices outside it join
  // the upper and lower walls, while the inner and outer lips close its edge.
  const halfHole = (a: number) => {
    const fromCentre = Math.asin(Math.cos(a)) / angularRadius
    return holeHeight * Math.sqrt(Math.max(0, 1 - fromCentre * fromCentre))
  }
  for (const profile of [outside, inside]) {
    const outer = profile === outside
    for (const upper of [false, true]) {
      const knots = upper
        ? [waist, ...profile.map((p) => p[1]).filter((y) => y > waist)]
        : [...profile.map((p) => p[1]).filter((y) => y < waist), waist]
      surface(
        mesh,
        (knots.length - 1) * 2,
        sides,
        (v, a) => {
          const k = (outer ? v : 1 - v) * (knots.length - 1),
            i = Math.min(knots.length - 2, Math.floor(k))
          const linear = knots[i] + (knots[i + 1] - knots[i]) * (k - i)
          const edge = halfHole(a)
          const y = upper ? Math.max(waist + edge, linear) : Math.min(waist - edge, linear)
          return ring(radius(profile, y), y, a)
        },
        outer ? clay : 0x92583d,
      )
    }
  }
  for (const y of [0, height])
    surface(
      mesh,
      2,
      sides,
      (v, a) =>
        ring(radius(inside, y) + (radius(outside, y) - radius(inside, y)) * (y === 0 ? v : 1 - v), y, a),
      0xc18a65,
    )
  for (const centre of [Math.PI / 2, (3 * Math.PI) / 2])
    for (const sign of [-1, 1]) {
      for (let step = -halfSteps; step < halfSteps; step++) {
        const a = centre + (tau * step) / sides,
          b = centre + (tau * (step + 1)) / sides
        const lip = (angle: number, path: Profile) => {
          const y = waist + sign * halfHole(angle)
          return ring(radius(path, y), y, angle)
        }
        const p = lip(a, outside),
          q = lip(b, outside),
          r = lip(b, inside),
          t = lip(a, inside)
        mesh.push({ p: [p, q, r], color: 0x995f43 }, { p: [p, r, t], color: 0x995f43 })
      }
    }
}
function ceramic(mesh: Mesh, kind: FindKind, n: number) {
  if (kind === 'stand') {
    vesselStand(mesh, n)
    return
  }
  const plate = kind === 'plate',
    jug = kind === 'pitcher',
    jar = kind === 'jar'
  const shapes: Record<string, Profile> = {
    plate: [
      [0.001, 0.025],
      [0.4, 0.018],
      [0.443, 0],
      [0.448, 0.098],
      [0.4, 0.17],
      [0.59, 0.32],
      [0.86, 0.57],
      [0.96, 0.81],
      [0.95, 0.91],
      [1, 0.94],
      [1, 1.018],
      [0.91, 1.033],
      [0.88, 0.94],
      [0.86, 0.89],
      [0.77, 0.68],
      [0.55, 0.39],
      [0.32, 0.25],
      [0.001, 0.23],
    ],
    bowl: [
      [0.001, 0.025],
      [0.39, 0.005],
      [0.49, 0.055],
      [0.55, 0.2],
      [0.72, 0.4],
      [0.89, 0.61],
      [0.977, 0.78],
      [1, 0.84],
      [0.97, 0.87],
      [0.91, 0.84],
      [0.87, 0.73],
      [0.69, 0.49],
      [0.48, 0.25],
      [0.32, 0.15],
      [0.001, 0.125],
    ],
    basin: [
      [0.001, 0.02],
      [0.49, 0],
      [0.53, 0.1],
      [0.78, 0.38],
      [0.96, 0.59],
      [1, 0.62],
      [0.99, 0.686],
      [0.91, 0.68],
      [0.86, 0.59],
      [0.72, 0.42],
      [0.47, 0.17],
      [0.001, 0.13],
    ],
    cup: [
      [0.001, 0.02],
      [0.44, 0],
      [0.49, 0.06],
      [0.52, 0.27],
      [0.61, 0.73],
      [0.73, 1.11],
      [0.75, 1.17],
      [0.69, 1.19],
      [0.66, 1.12],
      [0.56, 0.77],
      [0.46, 0.31],
      [0.38, 0.14],
      [0.001, 0.13],
    ],
    dish: [
      [0.001, 0.04],
      [0.58, 0],
      [0.64, 0.065],
      [0.36, 0.18],
      [0.265, 0.48],
      [0.28, 0.64],
      [0.61, 0.7],
      [0.94, 0.86],
      [1, 0.99],
      [0.96, 1.04],
      [0.88, 0.98],
      [0.65, 0.86],
      [0.43, 0.79],
      [0.001, 0.76],
    ],
  }
  const closed: Profile = [
    [0.001, 0.02],
    [0.42, 0],
    [0.5, 0.06],
    [0.59, 0.21],
    [0.84, 0.43],
    [0.98, 0.71],
    [1, 0.93],
    [0.94, 1.1],
    [0.76, 1.31],
    [0.49, 1.44],
    [0.4, 1.53],
    [jug ? 0.36 : 0.5, jug ? 1.79 : 1.55],
    [jug ? 0.46 : 0.59, jug ? 1.86 : 1.6],
    [jug ? 0.47 : 0.6, jug ? 1.93 : 1.66],
    [jug ? 0.38 : 0.5, jug ? 1.94 : 1.67],
    [jug ? 0.31 : 0.43, jug ? 1.78 : 1.54],
    [0.35, 1.49],
    [0.69, 1.26],
    [0.87, 1.02],
    [0.85, 0.72],
    [0.72, 0.5],
    [0.47, 0.23],
    [0.001, 0.15],
  ]
  const profile = jug || jar ? closed : (shapes[kind] ?? shapes.bowl)
  surface(mesh, (profile.length - 1) * 2, n, turned(profile, plate ? 6.5 / 12.4 : 1), (v, _a, p) =>
    tint(clay, (v > 0.72 ? 0.85 : 1) + 0.041 * Math.sin(p[1] * 37) + 0.033 * wave(...p)),
  )
}
function tool(mesh: Mesh, kind: FindKind, n: number) {
  if (kind === 'awl') {
    const profile: Profile = [
      [0.001, 0],
      [0.073, 0.045],
      [0.108, 0.21],
      [0.103, 0.52],
      [0.075, 1.28],
      [0.045, 1.82],
      [0.009, 2.17],
      [0.001, 2.2],
    ]
    surface(
      mesh,
      profile.length * 3,
      n / 2,
      (v, a) => {
        const [r, h] = profileAt(profile, v)
        return [h - 1.1, 0.11 + r * 0.8 * Math.cos(a), r * Math.sin(a) + 0.024 * Math.sin(h * 1.9)]
      },
      0xcaba96,
    )
  } else if (kind === 'axe') {
    const profile: Profile = [
      [0.001, 0.02],
      [0.79, 0.04],
      [0.98, 0.24],
      [1, 0.53],
      [0.97, 0.75],
      [0.75, 0.95],
      [0.001, 1],
    ]
    surface(
      mesh,
      24,
      n,
      (v, a) => {
        const [r, h] = profileAt(profile, v)
        const x = r * Math.cos(a)
        return [x, 0.28 * h * (1.15 - 0.77 * x), r * Math.sin(a) * (0.52 + 0.16 * x)]
      },
      0x848678,
    )
  } else if (kind === 'sherd') {
    const profile: Profile = [
      [0.8, 0],
      [0.88, 0.03],
      [0.98, 0.36],
      [1, 0.54],
      [0.91, 0.55],
      [0.89, 0.36],
      [0.8, 0.1],
      [0.8, 0],
    ]
    const section = (v: number, a: number): V3 => {
      const [r, h] = profileAt(profile, v)
      return [r * Math.cos(a), h * (0.86 + 0.15 * Math.sin(6 * a) + 0.07 * Math.cos(11 * a)), r * Math.sin(a)]
    }
    // A sherd retains a curved wall, two fractured ends and a visible ceramic core.
    const begin = 0.21,
      end = 2.66
    const step = 18
    for (let i = 0; i < step; i++)
      for (let j = 0; j < profile.length - 1; j++) {
        const a = begin + ((end - begin) * i) / step,
          b = begin + ((end - begin) * (i + 1)) / step,
          v = j / (profile.length - 1),
          w = (j + 1) / (profile.length - 1)
        const p = section(v, a),
          q = section(v, b),
          r = section(w, a),
          s = section(w, b),
          col = j === 3 ? 0xce9470 : j > 3 ? 0x965e42 : clay
        mesh.push({ p: [p, q, s], color: col }, { p: [p, s, r], color: col })
      }
    for (const a of [begin, end])
      for (let j = 1; j < profile.length - 2; j++)
        mesh.push({
          p: [
            section(0, a),
            section(j / (profile.length - 1), a),
            section((j + 1) / (profile.length - 1), a),
          ],
          color: 0xca9372,
        })
  } else slab(mesh, kind, n)
}
export function portableMesh(kind: FindKind, field = false): Mesh {
  const key = kind + String(field),
    cached = cache.get(key)
  if (cached) return cached
  const mesh: Mesh = [],
    n = field ? 24 : 64
  if (['spindle', 'largeSpindle', 'spindleClay'].includes(kind)) whorl(mesh, kind, n)
  else if (kind === 'sinker') sinker(mesh, n)
  else if (['jar', 'pitcher', 'bowl', 'basin', 'cup', 'dish', 'stand', 'plate'].includes(kind))
    ceramic(mesh, kind, n)
  else tool(mesh, kind, n)
  // Keep actual measured spans across specimen views and field levels of detail.
  const record = measurements.records.find((r) => r.id.endsWith('/' + kind))
  const bounds = meshBounds(mesh),
    width = bounds.max[0] - bounds.min[0],
    height = bounds.max[1] - bounds.min[1]
  const scale = 2 / width
  const sy = record?.heightCm && record.acrossCm ? (2 * record.heightCm) / record.acrossCm / height : scale
  const sz =
    record?.widthCm && record.acrossCm
      ? (2 * record.widthCm) / record.acrossCm / (bounds.max[2] - bounds.min[2])
      : scale
  const cx = (bounds.min[0] + bounds.max[0]) / 2,
    cz = (bounds.min[2] + bounds.max[2]) / 2
  const seen = new Set<V3>()
  for (const face of mesh)
    for (const p of face.p)
      if (!seen.has(p)) {
        seen.add(p)
        p[0] = (p[0] - cx) * scale
        p[1] = (p[1] - bounds.min[1]) * sy
        p[2] = (p[2] - cz) * sz
      }
  cache.set(key, mesh)
  return mesh
}
export function meshBounds(mesh: Mesh) {
  const min: V3 = [Infinity, Infinity, Infinity],
    max: V3 = [-Infinity, -Infinity, -Infinity]
  for (const f of mesh)
    for (const p of f.p)
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], p[i])
        max[i] = Math.max(max[i], p[i])
      }
  return { min, max }
}
