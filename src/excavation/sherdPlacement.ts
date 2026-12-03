import type { Study } from '../model/photoStudy'
import type { Surface } from './brush'

// Use one scale on all three axes. The drawing and height profile below are orthographic projections of the study mesh.
export function placeStudy(study: Study, rect: Surface['rect'], width: number, height: number) {
  const { vertices, indices } = study.mesh
  const unit = Math.min((rect.w * width) / (2 * study.halfWidth), (rect.h * height) / (2 * study.halfHeight))
  const square = {
    x: rect.x + rect.w / 2 - unit / width,
    y: rect.y + rect.h / 2 - unit / height,
    w: (2 * unit) / width,
    h: (2 * unit) / height,
  }
  let peak = -Infinity,
    lowestFront = Infinity
  for (let n = 0; n < vertices.length; n += 4) {
    peak = Math.max(peak, vertices[n + 2])
    if (vertices[n + 3] === 0) lowestFront = Math.min(lowestFront, vertices[n + 2])
  }
  const base = -1.6 - peak * unit
  const cutDepth = Math.max(26, Math.ceil(19 - (base + lowestFront * unit)))
  const size = study.front.width
  const image = document.createElement('canvas'),
    profile = document.createElement('canvas')
  image.width = image.height = profile.width = profile.height = size
  const ctx = image.getContext('2d')!,
    pc = profile.getContext('2d')!
  const shaded = ctx.createImageData(size, size),
    levels = pc.createImageData(size, size)
  const albedo = study.front.getContext('2d')!.getImageData(0, 0, size, size).data
  const lightAt = new Float32Array(vertices.length / 4)
  for (let v = 0; v < lightAt.length; v++) {
    const n = v * 3,
      normals = study.normals
    const sun =
      (-0.78 * normals[n] + 0.54 * normals[n + 1] + 0.82 * normals[n + 2]) / Math.hypot(0.78, 0.54, 0.82)
    lightAt[v] = 0.62 + 0.55 * Math.max(0, sun)
  }
  for (let tri = 0; tri < indices.length; tri += 3) {
    const a = indices[tri] * 4,
      b = indices[tri + 1] * 4,
      c = indices[tri + 2] * 4
    const face = vertices[a + 3]
    if (face > 1) continue
    const ax = ((1 + vertices[a]) * size) / 2,
      ay = ((1 - vertices[a + 1]) * size) / 2
    const bx = ((1 + vertices[b]) * size) / 2,
      by = ((1 - vertices[b + 1]) * size) / 2
    const cx = ((1 + vertices[c]) * size) / 2,
      cy = ((1 - vertices[c + 1]) * size) / 2
    const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(area) < 1e-8) continue
    const minX = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      maxX = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
    const minY = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      maxY = Math.min(size - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
    const za = vertices[a + 2],
      zb = vertices[b + 2],
      zc = vertices[c + 2]
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const wa = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / area
        const wb = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / area
        const wc = 1 - wa - wb
        if (Math.min(wa, wb, wc) < -0.00001) continue
        const i = (y * size + x) * 4,
          z = base + unit * (wa * za + wb * zb + wc * zc)
        levels.data[i + face] = Math.round(((z + 96) * 255) / 128)
        levels.data[i + 3] = 255
        if (face === 0) {
          const light = wa * lightAt[a / 4] + wb * lightAt[b / 4] + wc * lightAt[c / 4]
          shaded.data[i] = albedo[i] * light
          shaded.data[i + 1] = albedo[i + 1] * light
          shaded.data[i + 2] = albedo[i + 2] * light
          shaded.data[i + 3] = 255
        }
      }
  }
  pc.putImageData(levels, 0, 0)
  ctx.putImageData(shaded, 0, 0)
  function heights(u: number, v: number) {
    const x = Math.floor(((u - square.x) / square.w) * size),
      y = Math.floor(((v - square.y) / square.h) * size)
    if (x < 0 || x >= size || y < 0 || y >= size) return null
    const i = (y * size + x) * 4
    if (!levels.data[i + 3]) return null
    return { top: (levels.data[i] * 128) / 255 - 96, bottom: (levels.data[i + 1] * 128) / 255 - 96 }
  }
  return { square, unit, base, cutDepth, image, profile, heights }
}
