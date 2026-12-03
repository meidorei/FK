import type { Specimen } from '../case'
import type { Pottery } from './pottery'
import { specimenMesh, specimenNormals } from './specimenMesh'

export interface Study {
  mesh: Pottery
  normals: Float32Array
  front: HTMLCanvasElement
  back: HTMLCanvasElement
  halfWidth: number
  halfHeight: number
}
export function studyScale(study: Study, width: number, height: number) {
  // Leave room for the fixed presentation roll and wall thickness in both initial and flipped views.
  return Math.min(
    (width * 0.43) / (study.halfWidth + 0.16 * study.halfHeight),
    (height * 0.45) / (study.halfHeight + 0.17 * study.halfWidth + 0.025),
  )
}
const side = 512,
  extent = 450,
  directions = 128
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(Error('原照片轮廓无法读取'))
    img.src = src
  })
}
function photograph(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const zoom = extent / Math.max(image.width, image.height)
  const width = image.width * zoom,
    height = image.height * zoom
  ctx.drawImage(image, (side - width) / 2, (side - height) / 2, width, height)
  const matte = ctx.getImageData(0, 0, side, side)
  return { canvas, ctx, matte, width, height }
}
// Geometric edges come from the unmodified alpha mask. Extend real clay colours under the texture filter.
function padColor(matte: ImageData) {
  const out = new Uint8ClampedArray(matte.data),
    n = side * side
  const queue = new Int32Array(n),
    filled = new Uint8Array(n)
  let head = 0,
    tail = 0
  for (let i = 0; i < n; i++) {
    if (matte.data[i * 4 + 3] < 230) continue
    filled[i] = 1
    queue[tail++] = i
  }
  function fill(i: number, from: number) {
    if (filled[i]) return
    filled[i] = 1
    queue[tail++] = i
    const to = i * 4,
      source = from * 4
    out[to] = out[source]
    out[to + 1] = out[source + 1]
    out[to + 2] = out[source + 2]
  }
  while (head < tail) {
    const i = queue[head++],
      x = i % side
    out[i * 4 + 3] = 255
    if (x) fill(i - 1, i)
    if (x + 1 < side) fill(i + 1, i)
    if (i >= side) fill(i - side, i)
    if (i + side < n) fill(i + side, i)
  }
  return new ImageData(out, side, side)
}
function outline(matte: ImageData) {
  let sx = 0,
    sy = 0,
    area = 0
  for (let y = 0; y < side; y += 3)
    for (let x = 0; x < side; x += 3)
      if (matte.data[4 * (y * side + x) + 3] >= 128) {
        sx += x
        sy += y
        area++
      }
  const cx = sx / area,
    cy = sy / area
  const radii = Array.from({ length: directions }, (_, i) => {
    const theta = (i * Math.PI * 2) / directions,
      dx = Math.cos(theta),
      dy = Math.sin(theta)
    let last = 1
    for (let r = 1; r < side; r += 1.5) {
      const x = Math.round(cx + dx * r),
        y = Math.round(cy + dy * r)
      if (x < 0 || x >= side || y < 0 || y >= side) break
      if (matte.data[4 * (y * side + x) + 3] >= 128) last = r
    }
    return last
  })
  return { cx, cy, radii, area }
}
// Match the two photographed outlines after turning the piece over. Ink and surface marks follow the photo.
function registerInterior(front: ImageData, back: ImageData) {
  const a = outline(front),
    b = outline(back)
  const wrap = (i: number) => (i + 2 * directions) % directions
  const reflected = (i: number, rotation: number) => wrap(directions / 2 - i + rotation)
  const ratio = Math.sqrt(b.area / a.area)
  let turn = 0,
    least = Infinity
  for (let rotation = 0; rotation < directions; rotation++) {
    let error = 0
    for (let i = 0; i < directions; i++) error += (b.radii[reflected(i, rotation)] - a.radii[i] * ratio) ** 2
    if (error < least) {
      least = error
      turn = rotation
    }
  }
  const rates = a.radii.map((_, i) => {
    let sum = 0
    for (let k = -2; k <= 2; k++) sum += b.radii[reflected(i + k, turn)] / a.radii[wrap(i + k)]
    return sum / 5
  })
  const angle = (turn * 2 * Math.PI) / directions,
    ca = Math.cos(angle),
    sa = Math.sin(angle)
  const source = padColor(back).data,
    result = new ImageData(side, side)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const dx = x - a.cx,
        dy = y - a.cy
      const at = ((Math.atan2(dy, dx) * directions) / (2 * Math.PI) + directions) % directions
      const k = Math.floor(at),
        t = at - k
      const scale = rates[k] * (1 - t) + rates[wrap(k + 1)] * t
      const bx = Math.max(0, Math.min(side - 1.001, b.cx + (-ca * dx - sa * dy) * scale))
      const by = Math.max(0, Math.min(side - 1.001, b.cy + (-sa * dx + ca * dy) * scale))
      const ix = Math.floor(bx),
        iy = Math.floor(by),
        u = bx - ix,
        v = by - iy
      const dst = 4 * (y * side + x),
        src = 4 * (iy * side + ix)
      for (let c = 0; c < 3; c++) {
        const row = src + c
        result.data[dst + c] =
          (source[row] * (1 - u) + source[row + 4] * u) * (1 - v) +
          (source[row + side * 4] * (1 - u) + source[row + side * 4 + 4] * u) * v
      }
      result.data[dst + 3] = 255
    }
  return result
}

async function build(s: Pick<Specimen, 'id' | 'part'>): Promise<Study> {
  const [outer, inner] = await Promise.all(
    ['exterior', 'interior'].map(async (face) =>
      photograph(await loadImage('./cases/h690/surface/' + s.id + '-' + face + '.webp')),
    ),
  )
  const mesh = specimenMesh(outer.matte, s.part === 'Rim', s.id)
  inner.ctx.putImageData(registerInterior(outer.matte, inner.matte), 0, 0)
  outer.ctx.putImageData(padColor(outer.matte), 0, 0)
  return {
    mesh,
    normals: specimenNormals(mesh),
    front: outer.canvas,
    back: inner.canvas,
    halfWidth: outer.width / side,
    halfHeight: outer.height / side,
  }
}
const cache = new Map<string, Promise<Study>>()
export function getPhotoStudy(s: Pick<Specimen, 'id' | 'part'>): Promise<Study> {
  const known = cache.get(s.id)
  if (known) return known
  const work = build(s)
  cache.set(s.id, work)
  if (cache.size > 3) cache.delete(cache.keys().next().value!)
  work.catch(() => {
    if (cache.get(s.id) === work) cache.delete(s.id)
  })
  return work
}
