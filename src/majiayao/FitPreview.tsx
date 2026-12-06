import { useLayoutEffect, useMemo, useRef } from 'react'
import type { Camera } from './render'
import { joinedGroup, projectPoint, transform, type Fit, type TableGroup } from './table'
import { stride, vessel, type Vec3 } from './vessel'

function silhouette(ids: number[], target: TableGroup, camera: Camera, w: number, h: number, dpr: number) {
  const { pose } = joinedGroup(target, ids)
  const origin = projectPoint(pose.offset, camera, w, h)
  const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  const [ax, ay, az] = axes.map((axis) => {
    const p = projectPoint(transform(axis, pose), camera, w, h)
    return [p[0] - origin[0], p[1] - origin[1]]
  })
  const path = new Path2D()
  const x = [0, 0, 0], y = [0, 0, 0]
  for (const id of ids) {
    const v = vessel().meshes[id].vertices
    for (let i = 0; i < v.length; i += 3 * stride) {
      for (let j = 0; j < 3; j++) {
        const k = i + j * stride
        x[j] = origin[0] + ax[0] * v[k] + ay[0] * v[k + 1] + az[0] * v[k + 2]
        y[j] = origin[1] + ax[1] * v[k] + ay[1] * v[k + 1] + az[1] * v[k + 2]
      }
      // 统一三角形绕序，取真实投影的并集。环耳的孔和凹形断缘也会出现在轮廓中。
      const second = (x[1] - x[0]) * (y[2] - y[0]) >= (y[1] - y[0]) * (x[2] - x[0]) ? 1 : 2
      path.moveTo(x[0], y[0])
      path.lineTo(x[second], y[second])
      path.lineTo(x[3 - second], y[3 - second])
      path.closePath()
    }
  }
  const mask = document.createElement('canvas')
  mask.width = Math.round(w * dpr)
  mask.height = Math.round(h * dpr)
  const ctx = mask.getContext('2d')!
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#384f48'
  ctx.fill(path)
  const plate = document.createElement('canvas')
  plate.width = mask.width
  plate.height = mask.height
  const pen = plate.getContext('2d')!
  const edge = Math.ceil(dpr * 1.5)
  for (const [dx, dy] of [[-edge, 0], [edge, 0], [0, -edge], [0, edge]]) pen.drawImage(mask, dx, dy)
  pen.globalCompositeOperation = 'destination-out'
  pen.drawImage(mask, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#c5e5d9'
  ctx.fillRect(0, 0, w, h)
  pen.globalCompositeOperation = 'source-over'
  pen.globalAlpha = 0.46
  pen.drawImage(mask, 0, 0)
  return plate
}

export function FitPreview({ fit, moving, camera, w, h }: {
  fit: Fit; moving: TableGroup; camera: Camera; w: number; h: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const dpr = Math.min(devicePixelRatio, 1.6)
  // 抓住的实物继续跟手。同一目标的落点只需绘制一次，两种渲染器共用这一层。
  const plate = useMemo(() => silhouette(moving.ids, fit.target, camera, w, h, dpr),
    [moving.ids, fit.target, camera, w, h, dpr])
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, plate.width, plate.height)
    ctx.drawImage(plate, 0, 0)
    ctx.scale(dpr, dpr)
    const path = new Path2D(), v = fit.seam.lines
    for (const group of [moving, fit.target]) {
      for (let i = 0; i < v.length; i += 3) {
        const p = projectPoint(transform([v[i], v[i + 1], v[i + 2]], group.pose), camera, w, h)
        if (i % 6 === 0) path.moveTo(p[0], p[1])
        else path.lineTo(p[0], p[1])
      }
    }
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#674620'
    ctx.lineWidth = 3.4
    ctx.stroke(path)
    ctx.strokeStyle = '#ffda86'
    ctx.lineWidth = 1.8
    ctx.stroke(path)
  }, [plate, moving, fit, camera, w, h, dpr])
  return <canvas ref={ref} width={plate.width} height={plate.height} className="mj-fit-preview" aria-hidden="true" />
}
