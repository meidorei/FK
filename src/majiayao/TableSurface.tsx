import { useLayoutEffect, useRef } from 'react'
import type { Camera } from './render'
import { outline, projectPoint, transform, type TableGroup } from './table'
import type { Vec3 } from './vessel'

type Point = [number, number]
function hull(points: Point[]) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const p of list) {
      while (out.length >= 2) {
        const a = out[out.length - 2],
          b = out[out.length - 1]
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
export function tableBounds(group: TableGroup, camera: Camera, w: number, h: number) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const id of group.ids)
    for (const point of outline(id)) {
      const [x, y] = projectPoint(transform(point, group.pose), camera, w, h)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  return { left, right, top, bottom }
}
export function TableSurface({
  groups,
  camera,
  w,
  h,
}: {
  groups: TableGroup[]
  camera: Camera
  w: number
  h: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!,
      dpr = Math.min(devicePixelRatio, 1.5)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const floor = (p: Vec3) => projectPoint(p, camera, w, h)
    const line = (a: Vec3, b: Vec3) => {
      const from = floor(a),
        to = floor(b)
      ctx.moveTo(from[0], from[1])
      ctx.lineTo(to[0], to[1])
    }
    // Fine divisions correspond to five centimetres on the 34 cm teaching vessel.
    for (const major of [false, true]) {
      ctx.beginPath()
      for (let i = -45; i <= 45; i++) {
        if ((i % 2 === 0) !== major) continue
        const v = (i * 5) / 17
        line([v, 0, -14], [v, 0, 14])
        line([-14, 0, v], [14, 0, v])
      }
      ctx.lineWidth = major ? 0.8 : 0.5
      ctx.strokeStyle = major ? 'rgba(57,48,32,0.13)' : 'rgba(57,48,32,0.075)'
      ctx.stroke()
    }
    for (const group of groups) {
      const skins = group.ids.map((id) => outline(id).map((p) => transform(p, group.pose)))
      for (const contact of [false, true]) {
        ctx.beginPath()
        for (const skin of skins) {
          const receiver = contact ? skin.filter((p) => p[1] < 0.18) : skin
          if (receiver.length < 3) continue
          const shadow = hull(
            receiver.map((p) => {
              const a = contact ? 0.09 : 0.36
              const [x, y] = floor([p[0] + p[1] * a, 0, p[2] + p[1] * a * 0.55])
              return [x, y]
            }),
          )
          shadow.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
          ctx.closePath()
        }
        ctx.filter = 'blur(' + (contact ? 2 : 6) * dpr + 'px)'
        ctx.fillStyle = contact ? 'rgba(39,31,22,.40)' : 'rgba(41,31,23,.29)'
        ctx.fill()
      }
    }
    ctx.filter = 'none'
  }, [groups, camera, w, h])
  return <canvas ref={ref} className="mj-mat" aria-hidden="true" />
}
