import { GRID_W, GRID_H, cluePoint, type Surface } from './brush'
import type { Layer, Specimen } from '../case'
import { getPhotoStudy } from '../model/photoStudy'
import { placeStudy } from './sherdPlacement'
export const WORLD_W = 900,
  WORLD_H = 600
function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function picture(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => no(Error('无法读取现场材质'))
    i.src = url
  })
}
const grounds = new Map<string, Promise<HTMLImageElement>>()
function load(url: string) {
  let p = grounds.get(url)
  if (!p) {
    p = picture(url)
    grounds.set(url, p)
  }
  return p
}
export const getSoilTexture = () => load('./art/soil.webp')
// World-space contact mask. The two radii cover the tight seam and softer occlusion around a broken edge.
function contactField(piece: HTMLCanvasElement, rect: Surface['rect']) {
  const c = canvas(WORLD_W / 2, WORLD_H / 2),
    ctx = c.getContext('2d', { willReadFrequently: true })!
  const core = canvas(c.width, c.height),
    coreCtx = core.getContext('2d')!
  coreCtx.drawImage(piece, rect.x * c.width, rect.y * c.height, rect.w * c.width, rect.h * c.height)
  const field = ctx.createImageData(c.width, c.height)
  for (const [channel, radius] of [1.7, 5.0].entries()) {
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.filter = 'blur(' + radius + 'px)'
    ctx.drawImage(core, 0, 0)
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data
    for (let i = 0; i < pixels.length; i += 4) {
      field.data[i + channel] = pixels[i + 3]
      field.data[i + 3] = 255
    }
  }
  ctx.putImageData(field, 0, 0)
  return c
}
export async function makeSurface(specimen: Specimen, surface: Surface) {
  const {
    id,
    spot: { layer },
  } = specimen
  const [soil, study] = await Promise.all([getSoilTexture(), getPhotoStudy(specimen)])
  const placement = placeStudy(study, surface.rect, WORLD_W, WORLD_H)
  return { ...prepareSoil(soil, id, layer, placement.image, placement.square), study, placement }
}
export async function makeTeachingBed(id: string, ceramic: HTMLCanvasElement, rect: Surface['rect']) {
  return prepareSoil(await getSoilTexture(), id, 1, ceramic, rect)
}
function prepareSoil(soil: HTMLImageElement, id: string, layer: Layer, ceramic: HTMLCanvasElement, rect: Surface['rect']) {
  const top = canvas(WORLD_W, WORLD_H),
    under = canvas(WORLD_W, WORLD_H),
    withSherd = canvas(WORLD_W, WORLD_H),
    loose = canvas(WORLD_W, WORLD_H)
  const tc = top.getContext('2d')!,
    uc = under.getContext('2d')!,
    base = withSherd.getContext('2d')!
  const seed = Number(id.slice(2)),
    flip = seed % 2 === 0
  tc.save()
  if (flip) {
    tc.translate(WORLD_W, 0)
    tc.scale(-1, 1)
  }
  tc.filter =
    'saturate(' + [0.75, 0.68, 0.45][layer - 1] + ') brightness(' + [0.93, 0.88, 0.77][layer - 1] + ')'
  tc.drawImage(soil, -(seed % 51), -(seed % 29), WORLD_W + 70, WORLD_H + 52)
  tc.restore()
  uc.fillStyle = '#584735'
  uc.fillRect(0, 0, WORLD_W, WORLD_H)
  uc.save()
  uc.globalAlpha = 0.76
  uc.filter = 'saturate(.59) brightness(.78)'
  uc.translate(WORLD_W, WORLD_H)
  uc.scale(-1, -1)
  uc.drawImage(soil, -140, -120, 1150, 820)
  uc.restore()
  base.drawImage(under, 0, 0)
  base.save()
  base.shadowColor = 'rgba(34,24,15,.73)'
  base.shadowBlur = 9
  base.shadowOffsetX = 9
  base.shadowOffsetY = 7
  base.drawImage(ceramic, rect.x * WORLD_W, rect.y * WORLD_H, rect.w * WORLD_W, rect.h * WORLD_H)
  base.shadowColor = 'rgba(35,25,17,.77)'
  base.shadowBlur = 3.5
  base.shadowOffsetX = 1.6
  base.shadowOffsetY = 2.0
  base.drawImage(ceramic, rect.x * WORLD_W, rect.y * WORLD_H, rect.w * WORLD_W, rect.h * WORLD_H)
  base.restore()
  const dirt = canvas(WORLD_W, WORLD_H),
    dirtCtx = dirt.getContext('2d')!
  dirtCtx.drawImage(top, 0, 0)
  dirtCtx.globalCompositeOperation = 'destination-in'
  dirtCtx.drawImage(ceramic, rect.x * WORLD_W, rect.y * WORLD_H, rect.w * WORLD_W, rect.h * WORLD_H)
  const residue = canvas(WORLD_W, WORLD_H),
    residueCtx = residue.getContext('2d')!
  const mask = canvas(360, 240),
    mc = mask.getContext('2d')!,
    ma = mc.createImageData(mask.width, mask.height)
  const relief = canvas(mask.width, mask.height),
    rc = relief.getContext('2d')!,
    shadows = rc.createImageData(relief.width, relief.height)
  // A fixed grain field makes neighbouring crumbs break away together along the wet/dry boundary.
  const grains = canvas(mask.width, mask.height),
    gc = grains.getContext('2d')!
  const sediment = gc.createImageData(mask.width, mask.height)
  // Compare local brightness on the registered clay, so silt persists inside photographed cord impressions.
  let impressions: Uint8ClampedArray | undefined
  if (id === 'JD00076') {
    gc.drawImage(ceramic, rect.x * mask.width, rect.y * mask.height, rect.w * mask.width, rect.h * mask.height)
    impressions = gc.getImageData(0, 0, mask.width, mask.height).data
  }
  const noise = new Uint8Array(mask.width * mask.height)
  const stainMask = canvas(mask.width, mask.height),
    stainCtx = stainMask.getContext('2d')!
  const stains = stainCtx.createImageData(mask.width, mask.height)
  let state = seed || 1
  for (let i = 0; i < noise.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    noise[i] = state >>> 24
  }
  const grainAt = (x: number, y: number, span: number) => {
    const ax = Math.floor(x / span),
      ay = Math.floor(y / span)
    const ix = x / span - ax,
      iy = y / span - ay
    const fx = ix * ix * (3 - 2 * ix),
      fy = iy * iy * (3 - 2 * iy)
    const at = (col: number, row: number) => noise[(col * 73 + row * 401) % noise.length]
    return (
      (at(ax, ay) * (1 - fx) + at(ax + 1, ay) * fx) * (1 - fy) +
      (at(ax, ay + 1) * (1 - fx) + at(ax + 1, ay + 1) * fx) * fy
    )
  }
  for (let y = 0, k = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++, k++) {
      sediment.data[k * 4] = grainAt(x, y, 11) * 0.46 + grainAt(x, y, 3) * 0.34 + noise[k] * 0.2
      sediment.data[k * 4 + 1] = noise[k]
      let groove = 0
      if (impressions && x >= 3 && x < mask.width - 3 && impressions[4 * k + 3] > 200) {
        groove = Math.max(0, (impressions[4 * (k - 3) + 1] + impressions[4 * (k + 3) + 1]) / 2 - impressions[4 * k + 1])
      }
      sediment.data[k * 4 + 2] = grainAt(x, y, 27)
      if (impressions) sediment.data[k * 4 + 2] = 0.27 * sediment.data[k * 4 + 2] + Math.min(185, groove * 5)
      sediment.data[k * 4 + 3] = 255
    }
  }
  gc.putImageData(sediment, 0, 0)
  const mx = Array.from({ length: mask.width }, (_, x) =>
    Math.max(0, Math.min(GRID_W - 1.001, ((x + 0.5) * GRID_W) / mask.width - 0.5)),
  )
  const my = Array.from({ length: mask.height }, (_, y) =>
    Math.max(0, Math.min(GRID_H - 1.001, ((y + 0.5) * GRID_H) / mask.height - 0.5)),
  )
  let previous: Uint8Array | undefined
  const material = loose.getContext('2d')!
  function maskSoil(depth: Uint8Array) {
    if (depth === previous) return
    previous = depth
    for (let y = 0, k = 0; y < mask.height; y++) {
      const gy = my[y],
        y0 = Math.floor(gy),
        fy = gy - y0,
        row = y0 * GRID_W
      for (let x = 0; x < mask.width; x++, k++) {
        const gx = mx[x],
          x0 = Math.floor(gx),
          fx = gx - x0,
          p = row + x0
        const d =
          (depth[p] * (1 - fx) + depth[p + 1] * fx) * (1 - fy) +
          (depth[p + GRID_W] * (1 - fx) + depth[p + GRID_W + 1] * fx) * fy
        const clump = sediment.data[k * 4] / 255,
          coarse = sediment.data[k * 4 + 2] / 255,
          grit = noise[k] / 255
        const cover = 1 - d / 255
        const silt = (clump - 0.5) * 98 + (grit - 0.5) * 18
        stains.data[k * 4 + 3] = (12 + 108 * cover) * (0.16 + 1.18 * clump * clump) * (0.55 + coarse)
          + (impressions ? Math.max(0, coarse - .26) * 165 * Math.min(1, (255 - d) / 55) : 0)
        const lifted = Math.min(1, Math.max(0, (d - 43 - silt) / 164))
        ma.data[k * 4 + 3] = 255 * lifted * lifted * (3 - 2 * lifted)
        const slope =
          (depth[p + 1] - depth[p]) * (1 - fy) +
          (depth[p + GRID_W + 1] - depth[p + GRID_W]) * fy +
          0.65 * ((depth[p + GRID_W] - depth[p]) * (1 - fx) + (depth[p + GRID_W + 1] - depth[p + 1]) * fx)
        const light = slope < 0
        shadows.data[k * 4] = light ? 240 : 47
        shadows.data[k * 4 + 1] = light ? 208 : 29
        shadows.data[k * 4 + 2] = light ? 151 : 18
        shadows.data[k * 4 + 3] = Math.min(85, Math.abs(slope) * 0.88) * (d > 238 ? 0.3 : 1)
      }
    }
    mc.putImageData(ma, 0, 0)
    rc.putImageData(shadows, 0, 0)
    stainCtx.putImageData(stains, 0, 0)
    residueCtx.globalCompositeOperation = 'copy'
    residueCtx.drawImage(dirt, 0, 0)
    residueCtx.globalCompositeOperation = 'destination-in'
    residueCtx.drawImage(stainMask, 0, 0, WORLD_W, WORLD_H)
    material.globalCompositeOperation = 'source-over'
    material.clearRect(0, 0, WORLD_W, WORLD_H)
    material.drawImage(top, 0, 0)
    material.globalCompositeOperation = 'destination-out'
    material.drawImage(mask, 0, 0, WORLD_W, WORLD_H)
    material.globalCompositeOperation = 'source-over'
  }
  return {
    top,
    under,
    contact: contactField(ceramic, rect),
    grains,
    paint(ctx: CanvasRenderingContext2D, depth: Uint8Array, taken: boolean) {
      maskSoil(depth)
      ctx.drawImage(taken ? under : withSherd, 0, 0)
      if (!taken) ctx.drawImage(residue, 0, 0)
      ctx.drawImage(loose, 0, 0)
      ctx.drawImage(relief, 0, 0, WORLD_W, WORLD_H)
    },
  }
}
export function guideMark(ctx: CanvasRenderingContext2D, s: Surface) {
  const [u, v] = cluePoint(s),
    x = u * WORLD_W,
    y = v * WORLD_H
  ctx.save()
  ctx.strokeStyle = '#fff3ca'
  ctx.lineWidth = 1.4
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.arc(x, y, 14, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(x - 13, y - 7)
  ctx.lineTo(x - 35, y - 29)
  ctx.lineTo(x - 115, y - 29)
  ctx.stroke()
  ctx.fillStyle = 'rgba(40,32,22,.83)'
  ctx.fillRect(x - 116, y - 51, 84, 22)
  ctx.fillStyle = '#fff2d0'
  ctx.font = '13px sans-serif'
  ctx.fillText('疑似陶片断缘', x - 112, y - 35)
  ctx.restore()
}
