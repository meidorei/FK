export type Point = [number, number, number]
export interface Pottery {
  vertices: Float32Array
  indices: Uint16Array
}
const contour = [
  [-0.9, -0.62],
  [-0.78, -0.9],
  [-0.38, -0.96],
  [0.03, -0.88],
  [0.36, -0.75],
  [0.63, -0.47],
  [0.83, -0.32],
  [0.96, 0.02],
  [0.89, 0.33],
  [0.94, 0.68],
  [0.82, 0.83],
  [0.58, 0.87],
  [0.17, 0.74],
  [-0.12, 0.81],
  [-0.31, 0.73],
  [-0.72, 0.78],
  [-0.86, 0.57],
  [-0.83, 0.26],
  [-0.99, -0.05],
  [-0.94, -0.39],
]
function hash(n: number) {
  const k = Math.sin(n * 43.73 + 13.6) * 43758.55
  return k - Math.floor(k)
}
// A curved vessel-wall segment. Both surfaces and the chipped connecting edge have their own geometry.
export function makePottery(shape: number[][] = contour): Pottery {
  const rim: Point[] = [],
    vertices: number[] = [],
    indices: number[] = []
  for (let j = 0; j < shape.length; j++) {
    const a = shape[j],
      b = shape[(j + 1) % shape.length]
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 25)
    for (let k = 0; k < count; k++) {
      const t = k / count,
        n = rim.length,
        jitter = (hash(n + 1) - 0.5) * (shape === contour ? 0.034 : 0.008)
      rim.push([(a[0] * (1 - t) + b[0] * t) * (1 + jitter), (a[1] * (1 - t) + b[1] * t) * (1 + jitter), 0])
    }
  }
  const count = rim.length,
    rings = 27
  const zOf = (x: number, y: number) =>
    0.23 - 0.36 * x * x - 0.08 * y * y + 0.075 * x * y + 0.035 * Math.sin(x * 3 + y * 2)
  function vertex(x: number, y: number, z: number, kind: number) {
    vertices.push(x, y, z, kind)
    return vertices.length / 4 - 1
  }
  function tri(a: number, b: number, c: number, reverse = false) {
    indices.push(a, reverse ? c : b, reverse ? b : c)
  }
  const edges: number[][] = []
  for (let face = 0; face < 2; face++) {
    const sign = face === 0 ? 1 : -1,
      center = vertex(0, 0, zOf(0, 0) + sign * 0.097, face)
    let last: number[] = []
    for (let j = 1; j <= rings; j++) {
      const row: number[] = [],
        r = j / rings
      for (let i = 0; i < count; i++) {
        const x = rim[i][0] * r,
          y = rim[i][1] * r
        const wear = (hash(i + 100) - 0.5) * 0.035 * Math.pow(r, 10)
        const thickness = 0.094 + 0.016 * Math.cos(x * 4 - y * 2) + wear
        const id = vertex(x * (face ? 0.988 : 1), y * (face ? 0.99 : 1), zOf(x, y) + sign * thickness, face)
        row.push(id)
      }
      for (let i = 0; i < count; i++) {
        const n = (i + 1) % count
        if (j === 1) tri(center, row[i], row[n], !!face)
        else {
          tri(last[i], row[i], row[n], !!face)
          tri(last[i], row[n], last[n], !!face)
        }
      }
      last = row
    }
    edges.push(last)
  }
  let previous: number[] = []
  for (let k = 0; k <= 4; k++) {
    const row: number[] = []
    for (let i = 0; i < count; i++) {
      const a = edges[0][i] * 4,
        b = edges[1][i] * 4,
        t = k / 4,
        chip = k === 0 || k === 4 ? 0 : hash(i * 7 + k) * 0.032 - 0.009
      row.push(
        vertex(
          vertices[a] * (1 - t) + vertices[b] * t + rim[i][0] * chip,
          vertices[a + 1] * (1 - t) + vertices[b + 1] * t + rim[i][1] * chip,
          vertices[a + 2] * (1 - t) + vertices[b + 2] * t,
          2,
        ),
      )
    }
    if (k)
      for (let i = 0; i < count; i++) {
        const n = (i + 1) % count
        tri(previous[i], row[i], row[n])
        tri(previous[i], row[n], previous[n])
      }
    previous = row
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}
