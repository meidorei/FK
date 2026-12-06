import type { Find } from './catalog'
import { cellPoint, height, origin, width } from './sediment'

type Brush = CanvasRenderingContext2D
type Ring = readonly [number, number]
const tau = Math.PI * 2
const profiles: Record<string, Ring[]> = {
  bowls: [
    [16, 0],
    [19, 5],
    [24, 7],
    [36, 15],
    [48, 26],
    [54, 36],
    [55, 39],
  ],
  jar: [
    [29, 0],
    [34, 6],
    [50, 17],
    [60, 43],
    [61, 69],
    [52, 89],
    [29, 102],
    [26, 112],
    [31, 115],
    [30, 119],
  ],
  bottle: [
    [23, 0],
    [29, 5],
    [39, 24],
    [42, 45],
    [35, 67],
    [18, 82],
    [11, 91],
    [10, 140],
    [15, 143],
    [15, 148],
  ],
}
function rgb(base: readonly number[], light: number) {
  return 'rgb(' + base.map((c) => Math.min(255, Math.round(c * light))).join(',') + ')'
}
function ellipse(
  ctx: Brush,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, tau)
  ctx.fillStyle = fill
  ctx.fill()
}
function ceramic(ctx: Brush, profile: Ring[], base: number[]) {
  // Shared revolved vessel surfaces for the excavation, cargo tray and investigation record.
  const faces: { depth: number; path: Path2D; fill: string }[] = []
  const project = (r: number, h: number, t: number) =>
    [r * Math.cos(t), -h + r * 0.29 * Math.sin(t)] as const
  for (let i = 1; i < profile.length; i++) {
    const [r0, h0] = profile[i - 1],
      [r1, h1] = profile[i]
    for (let j = 0; j < 72; j++) {
      const a = (tau * j) / 72,
        b = (tau * (j + 1)) / 72,
        mid = (a + b) / 2
      const slope = Math.atan2(r1 - r0, h1 - h0)
      const light =
        0.82 +
        0.2 * Math.cos(mid + 2.52) * Math.cos(slope) -
        0.13 * Math.sin(slope) +
        0.055 * Math.cos(mid * 2 + 0.5)
      const path = new Path2D()
      path.moveTo(...project(r0, h0, a))
      path.lineTo(...project(r0, h0, b))
      path.lineTo(...project(r1, h1, b))
      path.lineTo(...project(r1, h1, a))
      path.closePath()
      faces.push({
        depth: (Math.sin(mid) * (r0 + r1)) / 2 + (h0 + h1) * 0.145,
        path,
        fill: rgb(base, light),
      })
    }
  }
  for (const f of faces.sort((a, b) => a.depth - b.depth)) {
    ctx.strokeStyle = f.fill
    ctx.lineWidth = 0.65
    ctx.stroke(f.path)
    ctx.fillStyle = f.fill
    ctx.fill(f.path)
  }
  const [r, h] = profile[profile.length - 1]
  ellipse(ctx, 0, -h, r, r * 0.29, rgb(base, 1.13))
  const interior = ctx.createLinearGradient(-r, -h - r * 0.29, r * 0.4, -h + r * 0.29)
  interior.addColorStop(0, rgb(base, 0.42))
  interior.addColorStop(0.44, rgb(base, 0.74))
  interior.addColorStop(1, rgb(base, 1.03))
  ellipse(ctx, 0, -h, r * 0.91, r * 0.245, interior)
}
export function drawFind(ctx: Brush, shape: string, x: number, y: number, scale: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.save()
  ctx.filter = 'blur(7px)'
  ellipse(ctx, 10, shape === 'pin' ? 10 : 43, shape === 'pin' ? 75 : 54, 14, '#181a13a8')
  ctx.restore()
  if (shape === 'pin') {
    ctx.rotate(-0.61)
    ellipse(ctx, -90, 7, 18, 9, '#211d15')
    const steel = ctx.createLinearGradient(0, -7, 0, 8)
    steel.addColorStop(0, '#a7a191')
    steel.addColorStop(0.24, '#b2ae99')
    steel.addColorStop(0.5, '#77796d')
    steel.addColorStop(0.75, '#565346')
    steel.addColorStop(1, '#363930')
    ctx.beginPath()
    ctx.moveTo(-99, 2)
    ctx.lineTo(-83, -5)
    ctx.lineTo(97, -7)
    ctx.lineTo(105, -5)
    ctx.lineTo(107, 4)
    ctx.lineTo(-82, 7)
    ctx.closePath()
    ctx.fillStyle = steel
    ctx.fill()
    ctx.fillStyle = '#8b725a'
    ctx.fillRect(56, -5, 4, 10)
    ctx.fillRect(-61, -3, 7, 7)
    ellipse(ctx, 104, -0.5, 3, 5, '#676960')
  } else if (shape === 'weight') {
    ctx.rotate(-0.15)
    const rock = ctx.createRadialGradient(-20, -25, 2, 7, 1, 84)
    rock.addColorStop(0, '#aaa894')
    rock.addColorStop(0.58, '#827f6d')
    rock.addColorStop(1, '#4e5147')
    ctx.beginPath()
    ctx.moveTo(-70, 10)
    ctx.bezierCurveTo(-68, -21, -32, -44, 6, -42)
    ctx.bezierCurveTo(38, -42, 78, -18, 77, 10)
    ctx.bezierCurveTo(75, 36, 33, 49, 2, 47)
    ctx.bezierCurveTo(-39, 48, -71, 34, -70, 10)
    ctx.closePath()
    ctx.fillStyle = rock
    ctx.fill()
    ctx.save()
    ctx.clip()
    for (let i = 0; i < 330; i++)
      ellipse(
        ctx,
        (hash(i, 3) - 0.5) * 153,
        (hash(i, 5) - 0.5) * 97,
        0.6 + hash(i, 6) * 1.8,
        0.9,
        i % 3 ? '#363b2b24' : '#dad6bc48',
      )
    ctx.restore()
    ellipse(ctx, -9, 1, 18, 13, '#b5ab8c')
    ellipse(ctx, -9, -1, 15, 11, '#3c3b2f')
    ellipse(ctx, -7, 2, 10, 6, '#645a49')
  } else if (shape === 'bowls') {
    ctx.scale(1.16, 1.16)
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.translate((i % 2) * 1.3, 45 - i * 11)
      ceramic(ctx, profiles.bowls, [204 - i * 2, 209 - i, 181 + i])
      ctx.restore()
    }
  } else {
    ctx.translate(0, shape === 'bottle' ? 72 : 55)
    ceramic(ctx, profiles[shape], shape === 'jar' ? [163, 143, 103] : [154, 182, 170])
  }
  ctx.restore()
}

function hash(x: number, y: number) {
  let n = Math.imul(x + 91, 374761393) + Math.imul(y + 47, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
function noise(x: number, y: number, span: number) {
  const gx = Math.floor(x / span),
    gy = Math.floor(y / span)
  let fx = x / span - gx,
    fy = y / span - gy
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const top = hash(gx, gy) * (1 - fx) + hash(gx + 1, gy) * fx
  const bottom = hash(gx, gy + 1) * (1 - fx) + hash(gx + 1, gy + 1) * fx
  return top * (1 - fy) + bottom * fy
}
function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}
function mud(seed: number, top: boolean) {
  const canvas = surface(),
    ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const n =
        noise(x + seed, y, 65) * 32 +
        noise(x, y + seed, 15) * 18 +
        noise(x + seed, y, 4) * 16 +
        hash(x + seed, y) * 30
      const shade = n - Math.hypot((x - 310) * 0.07, (y - 140) * 0.09)
      const i = (y * width + x) * 4
      pixels.data[i] = (top ? 73 : 57) + shade
      pixels.data[i + 1] = (top ? 66 : 55) + shade * 0.93
      pixels.data[i + 2] = (top ? 50 : 45) + shade * 0.76
      pixels.data[i + 3] = 255
    }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 560; i++) {
    const x = hash(i, seed) * width,
      y = hash(i, seed + 1) * height,
      r = 0.4 + hash(i, seed + 2) ** 4 * 3
    ellipse(ctx, x + 0.6, y + 0.9, r * 1.5, r, '#292c2466')
    ellipse(ctx, x, y, r * 1.5, r, i % 7 ? '#98927e88' : '#ccc3a1ab')
  }
  return canvas
}
function timber(ctx: Brush, x: number, y: number, w: number, h: number, angle: number, seed: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.shadowColor = '#1c1d17ad'
  ctx.shadowBlur = 11
  ctx.shadowOffsetY = 6
  const stain = ctx.createLinearGradient(0, 0, 0, h)
  stain.addColorStop(0, '#878066')
  stain.addColorStop(0.12, '#685c46')
  stain.addColorStop(0.55, '#554936')
  stain.addColorStop(0.92, '#685940')
  stain.addColorStop(1, '#302e23')
  ctx.fillStyle = stain
  ctx.fillRect(0, 0, w, h)
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  for (let i = 0; i < 110; i++) {
    const line = hash(i, seed) * h,
      x0 = hash(i, 1) * w * 0.8 - 10
    ctx.beginPath()
    ctx.moveTo(x0, line)
    ctx.bezierCurveTo(x0 + 61, line - 5, x0 + 95, line + 6, x0 + 130 + hash(i, 2) * 150, line - 2)
    ctx.lineWidth = 0.4 + hash(i, 3) * 1.3
    ctx.strokeStyle = i % 3 ? '#b19a702e' : '#191f1c80'
    ctx.stroke()
  }
  ctx.restore()
}
export function buildSurface(f: Find) {
  const seed = Number(f.code.slice(1)) * 17
  const base = mud(seed, false),
    ctx = base.getContext('2d')!
  if (f.station === 'port') {
    timber(ctx, -38, 219, 870, 65, -0.12, 4)
    timber(ctx, -38, 292, 870, 49, -0.12, 3)
  } else if (f.station !== 'silt') {
    timber(ctx, 52, 340, 800, 34, -0.18, 5)
    timber(ctx, 94, -75, 610, 25, 1.4, 2)
    timber(ctx, 608, -85, 590, 35, 1.43, 7)
  }
  drawFind(ctx, f.shape, origin.x, origin.y, 1.12)
  const cover = mud(seed + 101, true),
    overlay = cover.getContext('2d')!
  overlay.globalCompositeOperation = 'destination-in'
  overlay.save()
  overlay.translate(origin.x, origin.y)
  overlay.scale(1.38, 0.82)
  const edge = overlay.createRadialGradient(0, 0, 80, 0, 0, 176)
  edge.addColorStop(0, '#000')
  edge.addColorStop(0.42, '#000')
  edge.addColorStop(1, 'transparent')
  overlay.fillStyle = edge
  overlay.fillRect(-width, -height, width * 2, height * 2)
  overlay.restore()
  return { base, cover, mask: surface() }
}
export function drawSurface(
  ctx: Brush,
  tiles: ReturnType<typeof buildSurface>,
  f: Find,
  cells: readonly number[],
) {
  const mask = tiles.mask.getContext('2d')!
  mask.globalCompositeOperation = 'source-over'
  mask.clearRect(0, 0, width, height)
  mask.drawImage(tiles.cover, 0, 0)
  mask.globalCompositeOperation = 'destination-out'
  function reveal(x: number, y: number, r: number) {
    const feather = mask.createRadialGradient(x, y, r * 0.3, x, y, r)
    feather.addColorStop(0, '#000')
    feather.addColorStop(0.63, '#000e')
    feather.addColorStop(1, 'transparent')
    ellipse(mask, x, y, r, r, feather)
  }
  const tip =
    f.shape === 'pin' ? { x: 47, y: -32 } : f.shape === 'bottle' ? { x: 0, y: -54 } : { x: -22, y: -20 }
  reveal(origin.x + tip.x, origin.y + tip.y, 30)
  for (const cell of cells) {
    const p = cellPoint(cell)
    reveal(p.x, p.y, 28)
  }
  ctx.drawImage(tiles.base, 0, 0)
  ctx.drawImage(tiles.mask, 0, 0)
}
