import type { Pottery } from './pottery'

// Average area-weighted face normals within each surface; the duplicated rim never smooths into the clay wall.
export function specimenNormals({ vertices, indices }: Pottery) {
  const normals = new Float32Array((vertices.length / 4) * 3)
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 4,
      b = indices[t + 1] * 4,
      c = indices[t + 2] * 4
    const ux = vertices[b] - vertices[a],
      uy = vertices[b + 1] - vertices[a + 1],
      uz = vertices[b + 2] - vertices[a + 2]
    const vx = vertices[c] - vertices[a],
      vy = vertices[c + 1] - vertices[a + 1],
      vz = vertices[c + 2] - vertices[a + 2]
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    for (let k = 0; k < 3; k++) {
      const n = indices[t + k] * 3
      normals[n] += nx
      normals[n + 1] += ny
      normals[n + 2] += nz
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const norm = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= norm
    normals[i + 1] /= norm
    normals[i + 2] /= norm
  }
  return normals
}

// Clip a regular triangular surface against the photograph's matte. Concave edges retain their own outline.
export function specimenMesh(matte: Pick<ImageData, 'width' | 'data'>, isRim: boolean, id = ''): Pottery {
  const foldedRim = id === 'JD02017'
  const cordBody = id === 'JD00076'
  const side = matte.width,
    step = foldedRim || cordBody ? 4 : 6,
    half = side / 2
  const columns = Math.ceil((side - 1) / step) + 1
  const vertices: number[] = [],
    indices: number[] = []
  const opaque = (x: number, y: number) => matte.data[4 * (Math.round(y) * side + Math.round(x)) + 3] >= 128
  const xAt = (i: number) => Math.min(side - 1, (i % columns) * step)
  const yAt = (i: number) => Math.min(side - 1, Math.floor(i / columns) * step)
  const top = new Float32Array(side).fill(side)
  if (isRim) {
    for (let x = 0; x < side; x++)
      for (let y = 0; y < side; y++)
        if (opaque(x, y)) {
          top[x] = y
          break
        }
    // Fit the surviving middle arc; the broken ends are not part of the vessel lip.
    const left = top.findIndex((y) => y < side)
    let right = side - 1
    while (right > left && top[right] >= side) right--
    const center = (left + right) / 2,
      span = (right - left) * 0.32
    const median = (x: number) =>
      [...top.slice(Math.round(x) - 3, Math.round(x) + 4)].sort((a, b) => a - b)[3]
    const a = median(center - span),
      b = median(center),
      c = median(center + span)
    for (let x = 0; x < side; x++) {
      const t = (x - center) / (span || 1)
      top[x] = b + 0.5 * (c - a) * t + (0.5 * (a + c) - b) * t * t
    }
  }
  function pair(px: number, py: number) {
    const x = (px + 0.5) / half - 1,
      y = 1 - (py + 0.5) / half
    const wall = foldedRim ? 0.11 - 0.21 * x * x + 0.055 * y - 0.035 * x * y
      : cordBody ? 0.105 - 0.15 * (x + 0.36 * y) ** 2 - 0.055 * y * y
      : 0.09 - 0.11 * x * x - 0.042 * y * y + 0.022 * x * y
    // The photographed lip is raised on the exterior. Wall thickness and curvature are teaching estimates.
    const lipDistance = ((py - top[Math.round(px)]) / half - 0.049) / 0.078
    const lip = isRim ? (foldedRim ? 0.094 : 0.045) * Math.exp(-lipDistance * lipDistance) : 0
    const thickness = foldedRim ? 0.056 + 0.017 * (1 - y) + lip * 0.3
      : cordBody ? 0.08 + 0.014 * Math.sin(2.2 * x - y) : 0.075 + 0.009 * Math.cos(x * 3 - y * 2)
    // Use high-pass photographic contrast as shallow relief, not as a measured depth map.
    const luminance = (dx: number, dy: number) => {
      const k = 4 * (Math.max(0, Math.min(side - 1, Math.round(py + dy))) * side +
        Math.max(0, Math.min(side - 1, Math.round(px + dx))))
      return matte.data[k + 3] < 128 ? 0 : (matte.data[k] * .30 + matte.data[k + 1] * .59 + matte.data[k + 2] * .11) / 255
    }
    const relief = cordBody ? Math.max(-.012, Math.min(.012,
      .085 * (luminance(0, 0) - (luminance(5, 2) + luminance(-5, -2)) / 2))) : 0
    const at = vertices.length / 4
    vertices.push(x, y, wall + lip + relief, 0, x, y, wall - thickness, 1)
    return at
  }
  const inside = new Uint8Array(columns * columns),
    corners = new Int32Array(inside.length).fill(-1)
  for (let i = 0; i < inside.length; i++) inside[i] = Number(opaque(xAt(i), yAt(i)))
  function corner(i: number) {
    if (corners[i] < 0) corners[i] = pair(xAt(i), yAt(i))
    return corners[i]
  }
  const crossings = new Map<number, number>(),
    rimPairs = new Map<number, number>()
  function cut(a: number, b: number) {
    const key = Math.min(a, b) * inside.length + Math.max(a, b)
    const known = crossings.get(key)
    if (known !== undefined) return known
    let lo = 0,
      hi = 1
    const ax = xAt(a),
      ay = yAt(a),
      dx = xAt(b) - ax,
      dy = yAt(b) - ay
    for (let i = 0; i < 6; i++) {
      const t = (lo + hi) / 2
      if (opaque(ax + t * dx, ay + t * dy) === !!inside[a]) lo = t
      else hi = t
    }
    const t = (lo + hi) / 2,
      at = pair(ax + dx * t, ay + dy * t)
    crossings.set(key, at)
    return at
  }
  // The preserved lip rounds into the inside wall. Only the upper arc traced in the E3 photo gets this finish.
  function lipAmount(at: number) {
    if (!foldedRim) return 0
    const x = vertices[at * 4], y = vertices[at * 4 + 1]
    const px = Math.max(0, Math.min(side-1,Math.round((1+x)*half-.5)))
    const distance = Math.abs((1-y)*half-.5-top[px])
    return Math.min(1, Math.max(0, (9-distance)/5), Math.max(0,(.78-Math.abs(x))*18))
  }
  function rim(at: number, rounded: boolean) {
    const key = at * 2 + Number(rounded)
    const known = rimPairs.get(key)
    if (known !== undefined) return known
    const i = at * 4,
      v = vertices.length / 4
    const bands = rounded ? 5 : 1
    for (let j = 0; j <= bands; j++) {
      const t = j / bands, wave = Math.PI * t
      const depth = rounded ? .5 - .5 * Math.cos(wave) : t
      vertices.push(vertices[i], vertices[i+1] + (rounded ? .016 * lipAmount(at) * Math.sin(wave) : 0),
        vertices[i+2] + depth * (vertices[i+6]-vertices[i+2]), rounded ? 3 : 2)
    }
    rimPairs.set(key, v)
    return v
  }
  function faces(a: number, b: number, c: number) {
    indices.push(a, b, c, a + 1, c + 1, b + 1)
  }
  function triangle(a: number, b: number, c: number) {
    const n = inside[a] + inside[b] + inside[c]
    if (!n) return
    if (n === 3) {
      faces(corner(a), corner(b), corner(c))
      return
    }
    const clipped: number[] = [],
      boundary: number[] = []
    const nodes = [a, b, c]
    for (let i = 0; i < 3; i++) {
      const start = nodes[i],
        end = nodes[(i + 1) % 3]
      if (inside[start]) clipped.push(corner(start))
      if (inside[start] !== inside[end]) {
        const p = cut(start, end)
        clipped.push(p)
        if (inside[start]) boundary[0] = p
        else boundary[1] = p
      }
    }
    faces(clipped[0], clipped[1], clipped[2])
    if (clipped.length === 4) faces(clipped[0], clipped[2], clipped[3])
    const rounded = lipAmount(boundary[0]) > 0 || lipAmount(boundary[1]) > 0
    const u = rim(boundary[0], rounded), v = rim(boundary[1], rounded)
    for (let j=0; j<(rounded ? 5 : 1); j++) indices.push(u+j,u+j+1,v+j+1,u+j,v+j+1,v+j)
  }
  for (let y = 0; y < columns - 1; y++)
    for (let x = 0; x < columns - 1; x++) {
      const a = y * columns + x
      triangle(a, a + columns, a + 1)
      triangle(a + 1, a + columns, a + columns + 1)
    }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}
