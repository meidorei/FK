// Offline authoring with an existing sharp installation. The website serves only the resulting assets.
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const sharp = require(process.argv[2] ? resolve(process.argv[2]) : 'sharp')
const dir = fileURLToPath(new URL('../public/cases/h690/', import.meta.url))
const data = JSON.parse(await readFile(join(dir, 'case.json'), 'utf8')),
  output = {}
await mkdir(join(dir, 'surface'), { recursive: true })
for (const s of data.specimens) {
  for (const face of ['exterior', 'interior']) {
    const {
      data: rgb,
      info: { width: w, height: h },
    } = await sharp(join(dir, s[face])).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const active = new Uint8Array(w * h),
      queue = new Int32Array(w * h)
    const start = Math.round(h * 0.035),
      end = Math.round(h * 0.738)
    for (let y = start; y < end; y++) {
      const paper = [0, 0, 0]
      for (const x of [0.05, 0.1, 0.16, 0.84, 0.9, 0.95]) {
        const i = (y * w + Math.floor(w * x)) * 3
        for (let c = 0; c < 3; c++) paper[c] += rgb[i + c] / 6
      }
      const background = (paper[0] + 2 * paper[1] + paper[2]) / 4
      const cast = (paper[0] - paper[2]) / background
      for (let x = Math.floor(w * 0.055); x < w * 0.945; x++) {
        const n = y * w + x,
          i = n * 3
        const light = (rgb[i] + 2 * rgb[i + 1] + rgb[i + 2]) / 4
        const contrast = background - light
        // Paper shadows keep the cool cast of the mount. Pale clay can be brighter than the paper.
        const warmth = 180 * ((rgb[i] - rgb[i + 2]) / Math.max(40, light) - cast)
        if (
          warmth > 13 ||
          (warmth > 7 && contrast > 12) ||
          (background > 235 && contrast > 35 && rgb[i] + 6 >= rgb[i + 2])
        )
          active[n] = 1
      }
    }
    // Discard isolated JPEG colour specks before tracing the connected specimen.
    const filtered = await sharp(active, { raw: { width: w, height: h, channels: 1 } })
      .median(3)
      .greyscale()
      .raw()
      .toBuffer()
    active.set(filtered)
    let best = new Int32Array(0)
    for (let n = 0; n < active.length; n++) {
      if (active[n] !== 1) continue
      let head = 0,
        tail = 1
      queue[0] = n
      active[n] = 2
      while (head < tail) {
        const p = queue[head++]
        for (const q of [p - 1, p + 1, p - w, p + w])
          if (q >= 0 && q < active.length && active[q] === 1) {
            active[q] = 2
            queue[tail++] = q
          }
      }
      if (tail > best.length) best = queue.slice(0, tail)
    }
    if (best.length < 600) throw Error('Review silhouette: ' + s.id + ' ' + face)
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0
    const mask = new Uint8Array(w * h)
    for (const p of best) {
      mask[p] = 1
      const x = p % w,
        y = Math.floor(p / w)
      x0 = Math.min(x, x0)
      x1 = Math.max(x, x1)
      y0 = Math.min(y, y0)
      y1 = Math.max(y, y1)
    }
    // Restore bright inclusions surrounded by clay while keeping the photographic cast shadow out.
    let fh = 0,
      ft = 1
    queue[0] = 0
    mask[0] = 2
    while (fh < ft) {
      const p = queue[fh++],
        x = p % w
      for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < mask.length && mask[q] === 0) {
          mask[q] = 2
          queue[ft++] = q
        }
    }
    for (let p = 0; p < mask.length; p++) mask[p] = mask[p] === 2 ? 0 : 1
    const cw = x1 - x0 + 1,
      ch = y1 - y0 + 1,
      rgba = Buffer.alloc(cw * ch * 4)
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const p = (y + y0) * w + x + x0,
          n = (y * cw + x) * 4
        for (let c = 0; c < 3; c++) rgba[n + c] = rgb[p * 3 + c]
        rgba[n + 3] = mask[p] ? 255 : 0
      }
    const filename = 'surface/' + s.id + '-' + face + '.webp'
    await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } })
      .webp({ quality: 93, alphaQuality: 100 })
      .toFile(join(dir, filename))
    if (face === 'exterior') {
      // Surface world is 3:2. Size is a teaching scale, never a measured dimension.
      const scale = Math.min((0.46 * 900) / cw, (0.54 * 600) / ch),
        dw = (cw * scale) / 900,
        dh = (ch * scale) / 600
      const rect = { x: 0.51 - dw / 2, y: 0.51 - dh / 2, w: dw, h: dh }
      const footprint = []
      for (let y = 0; y < 48; y++)
        for (let x = 0; x < 72; x++) {
          const u = ((x + 0.5) / 72 - rect.x) / dw,
            v = ((y + 0.5) / 48 - rect.y) / dh
          if (
            u >= 0 &&
            u < 1 &&
            v >= 0 &&
            v < 1 &&
            mask[(y0 + Math.floor(v * ch)) * w + x0 + Math.floor(u * cw)]
          )
            footprint.push(y * 72 + x)
        }
      if (footprint.length < 45) throw Error('Small footprint ' + s.id)
      output[s.id] = { rect, footprint }
    }
  }
}
await writeFile(join(dir, 'surface-map.json'), JSON.stringify(output))
console.log('Prepared ' + Object.keys(output).length + ' footprints and 30 transparent observation textures.')
