import type { Frame } from './render'
import { basis, identity, projectPoint, transform } from './table'
import { rotate, stride, type MeshCollection, type Vec3 } from './vessel'

// Rasterise into a shared depth buffer so overlapping handles, walls and other
// groups have the same visibility as the pick ray, even without WebGL.
export function softwarePottery(canvas: HTMLCanvasElement, atlas: HTMLCanvasElement, model: MeshCollection) {
  const ctx = canvas.getContext('2d')!
  const texture = atlas.getContext('2d')!.getImageData(0, 0, atlas.width, atlas.height)
  let image: ImageData, depth: Float32Array
  return {
    mode: 'software',
    draw({ camera, parts, lines = [] }: Frame) {
      const w = canvas.width,
        h = canvas.height,
        scale = camera.scale * h
      if (!image || image.width !== w || image.height !== h) {
        image = ctx.createImageData(w, h)
        depth = new Float32Array(w * h)
      }
      image.data.fill(0)
      depth.fill(-Infinity)
      const pixels = image.data,
        tex = texture.data,
        tw = texture.width,
        th = texture.height
      for (const part of parts) {
        const pose = part.pose ?? identity,
          r = basis(pose.yaw, pose.pitch, pose.roll)
        const axes = [0, 3, 6].map((i) => rotate([r[i], r[i + 1], r[i + 2]], camera.yaw, camera.pitch))
        const [ax, ay, az] = axes,
          origin = projectPoint(pose.offset, camera, w, h)
        const key = axes.map(([x, y, z]) => (-0.59 * x + 0.65 * y + 0.72 * z) / Math.hypot(0.59, 0.65, 0.72))
        const fill = axes.map(([x, y, z]) => 0.8 * x + 0.2 * y - 0.5 * z)
        for (const id of part.ids) {
          const v = model.meshes[id].vertices,
            x = [0, 0, 0],
            y = [0, 0, 0],
            z = [0, 0, 0],
            lighting = [0, 0, 0]
          for (let i = 0; i < v.length; i += 3 * stride) {
            for (let j = 0; j < 3; j++) {
              const k = i + j * stride,
                a = v[k],
                b = v[k + 1],
                c = v[k + 2]
              x[j] = origin[0] + scale * (ax[0] * a + ay[0] * b + az[0] * c)
              y[j] = origin[1] - scale * (ax[1] * a + ay[1] * b + az[1] * c)
              z[j] = origin[2] + ax[2] * a + ay[2] * b + az[2] * c
              const nx = v[k + 3], ny = v[k + 4], nz = v[k + 5]
              const main = Math.max(0, key[0] * nx + key[1] * ny + key[2] * nz)
              const bounce = Math.max(0, fill[0] * nx + fill[1] * ny + fill[2] * nz)
              lighting[j] = 0.65 + 0.45 * main + 0.085 * bounce
            }
            const left = Math.max(0, Math.ceil(Math.min(...x) - 0.5)),
              right = Math.min(w - 1, Math.floor(Math.max(...x) - 0.5))
            const top = Math.max(0, Math.ceil(Math.min(...y) - 0.5)),
              bottom = Math.min(h - 1, Math.floor(Math.max(...y) - 0.5))
            if (left > right || top > bottom) continue
            const dx1 = x[1] - x[0],
              dx2 = x[2] - x[0],
              dy1 = y[1] - y[0],
              dy2 = y[2] - y[0]
            const det = dx1 * dy2 - dy1 * dx2
            if (Math.abs(det) < 0.00001) continue
            const mat = v[i + 8]
            for (let py = top; py <= bottom; py++)
              for (let px = left; px <= right; px++) {
                const rx = px + 0.5 - x[0],
                  ry = py + 0.5 - y[0]
                const b = (rx * dy2 - ry * dx2) / det,
                  c = (ry * dx1 - rx * dy1) / det,
                  a = 1 - b - c
                if (a < 0 || b < 0 || c < 0) continue
                const d = a * z[0] + b * z[1] + c * z[2],
                  index = py * w + px
                if (d <= depth[index]) continue
                depth[index] = d
                let red, green, blue
                if (mat === 0 || mat >= 3) {
                  let u = a * v[i + 6] + b * v[i + stride + 6] + c * v[i + stride * 2 + 6],
                    t = a * v[i + 7] + b * v[i + stride + 7] + c * v[i + stride * 2 + 7]
                  const along = u
                  if (mat === 3) [u, t] = [0.32 + 0.15 * t, 0.06 + 0.14 * u]
                  const sample =
                    (Math.min(th - 1, Math.max(0, Math.floor((1 - t) * th))) * tw +
                      Math.floor((u - Math.floor(u)) * tw)) *
                    4
                  red = tex[sample]
                  green = tex[sample + 1]
                  blue = tex[sample + 2]
                  if (mat === 3 && Math.min(along, 1 - along) < .24) {
                    const local = (k: number) => a*v[i+k]+b*v[i+stride+k]+c*v[i+2*stride+k]
                    const rootU = Math.atan2(local(0), local(2)) / (2*Math.PI)
                    const row = Math.min(th-1, Math.max(0, Math.floor((.5-.5*local(1))*th)))
                    const at = 4*(row*tw+Math.floor((rootU-Math.floor(rootU))*tw))
                    const f = Math.max(0, Math.min(1, (Math.min(along,1-along)-.06)/.18))
                    const mix = f*f*(3-2*f)
                    red = tex[at]+mix*(red-tex[at])
                    green = tex[at+1]+mix*(green-tex[at+1])
                    blue = tex[at+2]+mix*(blue-tex[at+2])
                  }
                  if (mat === 4) {
                    const grit = .88 + .13 * Math.sin((u * 2171 + t * 1487) * 2)
                    red *= grit * .95
                    green *= grit * .91
                    blue *= grit * .86
                  }
                } else {
                  const grain = (((px * 31) ^ (py * 43)) & 15) - 7
                  red = (mat === 2 ? 163 : 134) + grain
                  green = (mat === 2 ? 120 : 89) + grain
                  blue = (mat === 2 ? 87 : 61) + grain
                }
                const n = index * 4
                const light = a * lighting[0] + b * lighting[1] + c * lighting[2]
                pixels[n] = red * light
                pixels[n + 1] = green * light
                pixels[n + 2] = blue * light
                pixels[n + 3] = 255
              }
          }
        }
        for (const seam of lines) {
          if (!part.ids.includes(seam.a) && !part.ids.includes(seam.b)) continue
          const v = seam.lines
          const point = (i: number) =>
            projectPoint(transform([v[i], v[i + 1], v[i + 2]] as Vec3, pose), camera, w, h)
          for (let i = 0; i < v.length; i += 6) {
            const a = point(i),
              b = point(i + 3),
              steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])))
            for (let j = 0; j <= steps; j++) {
              const t = j / steps,
                x = Math.floor(a[0] + (b[0] - a[0]) * t),
                y = Math.floor(a[1] + (b[1] - a[1]) * t)
              if (x < 0 || y < 0 || x >= w || y >= h) continue
              const idx = y * w + x,
                z = a[2] + (b[2] - a[2]) * t + 0.012
              if (z < depth[idx]) continue
              depth[idx] = z
              pixels.set([255, 217, 143, 255], idx * 4)
            }
          }
        }
      }
      ctx.putImageData(image, 0, 0)
    },
    dispose() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}
