import type { Mesh, V3 } from './siteMesh'
import { screenPoint, type SiteCamera } from './siteRenderer'

/** Orthographic barycentric picking uses the same depth order in both renderers. */
export function pickSpecimen(mesh: Mesh, camera: SiteCamera, x: number, y: number) {
  let point: V3 | undefined,
    depth = -Infinity
  for (const face of mesh) {
    const [p, q, r] = face.p,
      a = screenPoint(p, camera),
      b = screenPoint(q, camera),
      c = screenPoint(r, camera)
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      cx = c[0] - a[0],
      cy = c[1] - a[1],
      det = bx * cy - by * cx
    if (Math.abs(det) < 1e-8) continue
    const dx = x - a[0],
      dy = y - a[1],
      u = (dx * cy - dy * cx) / det,
      v = (bx * dy - by * dx) / det
    if (u < 0 || v < 0 || u + v > 1) continue
    const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])
    if (z <= depth) continue
    depth = z
    point = [
      p[0] + u * (q[0] - p[0]) + v * (r[0] - p[0]),
      p[1] + u * (q[1] - p[1]) + v * (r[1] - p[1]),
      p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2]),
    ]
  }
  return { point, depth }
}
