import { studyScale, type Study } from './photoStudy'

// Draw the same two-sided study mesh when the browser cannot create a WebGL context.
export function studyCanvas(canvas: HTMLCanvasElement, study: Study) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const { vertices, indices } = study.mesh
  const photos = [study.front, study.back].map((side) =>
    side.getContext('2d')!.getImageData(0, 0, side.width, side.height),
  )
  const count = vertices.length / 4
  const screenX = new Float32Array(count),
    screenY = new Float32Array(count)
  const viewZ = new Float32Array(count),
    light = new Float32Array(count)
  const reciprocalW = new Float32Array(count)
  let frame = ctx.createImageData(1, 1),
    depth = new Float32Array(1)
  const tiltCos = Math.cos(-0.17),
    tiltSin = Math.sin(-0.17)

  function render(yaw: number, pitch: number, zoom: number) {
    if (!ctx || !canvas.clientWidth || !canvas.clientHeight) return
    const resolution = Math.min(1.35, devicePixelRatio, 860 / canvas.clientWidth)
    const w = Math.max(1, Math.round(canvas.clientWidth * resolution))
    const h = Math.max(1, Math.round(canvas.clientHeight * resolution))
    if (frame.width !== w || frame.height !== h) {
      canvas.width = w
      canvas.height = h
      frame = ctx.createImageData(w, h)
      depth = new Float32Array(w * h)
    }
    frame.data.fill(0)
    depth.fill(-Infinity)
    const size = studyScale(study, w, h) * zoom
    const ca = Math.cos(yaw),
      sa = Math.sin(yaw),
      cb = Math.cos(pitch),
      sb = Math.sin(pitch)
    for (let i = 0; i < count; i++) {
      const n = i * 4,
        x = vertices[n],
        y = vertices[n + 1],
        z = vertices[n + 2]
      const x1 = ca * x + sa * z,
        z1 = -sa * x + ca * z,
        y1 = cb * y - sb * z1
      viewZ[i] = sb * y + cb * z1
      const iw = 1 / (1 - viewZ[i] * 0.07)
      reciprocalW[i] = iw
      screenX[i] = w / 2 + size * (tiltCos * x1 - tiltSin * y1) * iw
      screenY[i] = h / 2 - size * (tiltSin * x1 + tiltCos * y1) * iw
      const j = i * 3,
        nx = study.normals[j],
        ny = study.normals[j + 1],
        nz = study.normals[j + 2]
      const rx = ca * nx + sa * nz,
        rz = -sa * nx + ca * nz,
        ry = cb * ny - sb * rz
      const normalZ = sb * ny + cb * rz
      const incidence =
        (-0.55 * (tiltCos * rx - tiltSin * ry) + 0.7 * (tiltSin * rx + tiltCos * ry) + 0.67 * normalZ) /
        Math.hypot(0.55, 0.7, 0.67)
      light[i] = 0.71 + 0.42 * Math.max(0, incidence * (normalZ < 0 ? -1 : 1))
    }
    for (let tri = 0; tri < indices.length; tri += 3) {
      const a = indices[tri],
        b = indices[tri + 1],
        c = indices[tri + 2]
      const ax = screenX[a],
        ay = screenY[a],
        bx = screenX[b],
        by = screenY[b],
        cx = screenX[c],
        cy = screenY[c]
      const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
      if (Math.abs(area) < 0.0001) continue
      const xmin = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
        xmax = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
      const ymin = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
        ymax = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
      const side = vertices[4 * a + 3],
        tex = photos[side === 1 ? 1 : 0]
      const texScale = side === 2 ? 0.496 : 0.5
      const da = (by - cy) / area,
        db = (cy - ay) / area
      for (let y = ymin; y <= ymax; y++) {
        let wa = ((by - cy) * (xmin + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / area
        let wb = ((cy - ay) * (xmin + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / area
        for (let x = xmin; x <= xmax; x++, wa += da, wb += db) {
          const wc = 1 - wa - wb
          if (wa < -0.00001 || wb < -0.00001 || wc < -0.00001) continue
          const pa = wa * reciprocalW[a],
            pb = wb * reciprocalW[b],
            pc = wc * reciprocalW[c]
          const z = pa * viewZ[a] + pb * viewZ[b] + pc * viewZ[c],
            cell = y * w + x
          if (z <= depth[cell]) continue
          depth[cell] = z
          const den = 1 / (pa + pb + pc)
          const diffuse = (pa * light[a] + pb * light[b] + pc * light[c]) * den
          const localX = (pa * vertices[4 * a] + pb * vertices[4 * b] + pc * vertices[4 * c]) * den
          const localY =
            (pa * vertices[4 * a + 1] + pb * vertices[4 * b + 1] + pc * vertices[4 * c + 1]) * den
          const tx = Math.max(
            0,
            Math.min(tex.width - 1, Math.round((0.5 + localX * texScale) * (tex.width - 1))),
          )
          const ty = Math.max(
            0,
            Math.min(tex.height - 1, Math.round((0.5 - localY * texScale) * (tex.height - 1))),
          )
          const source = (ty * tex.width + tx) * 4,
            target = cell * 4
          const grit = side === 2 ? 0.91 + 0.1 * Math.sin(localY * 184 + localX * 82) : 1
          frame.data[target] = tex.data[source] * diffuse * grit * (side === 2 ? 0.95 : 1)
          frame.data[target + 1] = tex.data[source + 1] * diffuse * grit * (side === 2 ? 0.91 : 1)
          frame.data[target + 2] = tex.data[source + 2] * diffuse * grit * (side === 2 ? 0.86 : 1)
          frame.data[target + 3] = 255
        }
      }
    }
    ctx.putImageData(frame, 0, 0)
  }
  return {
    render,
    dispose() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}
