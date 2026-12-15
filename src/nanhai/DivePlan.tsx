import { useLayoutEffect, useRef, useState } from 'react'
import { loose, pin, readingFor, ropeFoot, type Work } from './fieldwork'
import { water, type DiveLog, type Pose, type SiteId, type Station } from './dive'
import { fromLine, lineEnds } from './baseline'

// Both the slate and the archive use the same local, orthographic plan in metres.
export function DivePlan({ log, pose, work, target }: { log: DiveLog; pose?: Pose; work: Work; target?: Station }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = !!pose
  const [height, setHeight] = useState(264)
  useLayoutEffect(() => {
    if (!live) return
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width && contentRect.height)
        setHeight(Math.round((540 * contentRect.height) / contentRect.width))
    })
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [live])
  useLayoutEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext('2d')!
    const w = 540,
      h = height
    c.width = w
    c.height = h
    ctx.fillStyle = '#dce3d6'
    ctx.fillRect(0, 0, w, h)
    // North runs to the right on this landscape field slate, east runs down.
    // Fit the entire swimming area, including the marker at the outer limits.
    const scale = pose ? Math.min((w - 36) / 7.5, (h - 36) / 5) : 58,
      px = (z: number) => w / 2 + (z - 1.75) * scale,
      py = (x: number) => h / 2 + x * scale
    ctx.lineWidth = 1
    ctx.strokeStyle = '#647b6733'
    ctx.beginPath()
    for (let n = -16; n <= 20; n++) {
      ctx.moveTo(px(n / 2), 0)
      ctx.lineTo(px(n / 2), h)
      ctx.moveTo(0, py(n / 2))
      ctx.lineTo(w, py(n / 2))
    }
    ctx.stroke()
    ctx.textBaseline = 'middle'
    ctx.font = '19px "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#334e43'
    ctx.strokeStyle = '#526b59'
    ctx.lineWidth = 2
    const line = work.baseline
    if (pose && !line) {
      const x = px(ropeFoot.north),
        y = py(ropeFoot.east)
      ctx.fillStyle = '#91632d'
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillText('导向绳', x + 12, y)
      ctx.fillStyle = '#334e43'
    }
    if (line?.b) {
      ctx.beginPath()
      ctx.moveTo(px(line.a.north), py(line.a.east))
      ctx.lineTo(px(line.b.north), py(line.b.east))
      ctx.stroke()
    }
    for (const [p, label] of lineEnds(line)) {
      ctx.fillRect(px(p.north) - 4, py(p.east) - 4, 8, 8)
      ctx.fillText(label, px(p.north) + (p === line?.b ? 10 : -40), py(p.east) + (p === line?.b ? 20 : -20))
    }
    for (const s of water.sites) {
      const reading = readingFor(work, log, s.id as SiteId)
      if (!reading) continue
      const foot = fromLine(line, reading.chainage),
        site = fromLine(line, reading.chainage, reading.side === '东' ? reading.offset : -reading.offset)
      const z = px(site.north),
        x = py(site.east)
      ctx.strokeStyle = '#8a5a36'
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      ctx.moveTo(px(foot.north), py(foot.east))
      ctx.lineTo(z, x)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#7a512e'
      ctx.beginPath()
      ctx.arc(z, x, 5, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillText(s.id === 'rim' ? '瓷沿断口' : '断木', z + 9, x)
    }
    for (const [seen, point, name] of [
      [work.loose, loose, '散片'],
      [work.pin, pin, '钢钎'],
    ] as const) {
      if (!seen) continue
      ctx.fillStyle = '#416455'
      ctx.fillRect(px(point.north) - 3, py(point.east) - 3, 6, 6)
      ctx.fillText(name, px(point.north) + 8, py(point.east) + (point === pin ? 10 : -10))
    }
    if (pose) {
      if (target) {
        ctx.beginPath()
        ctx.arc(px(target.north), py(target.east), 14, 0, 2 * Math.PI)
        ctx.strokeStyle = '#fff6d9'
        ctx.lineWidth = 7
        ctx.stroke()
        ctx.strokeStyle = '#98521c'
        ctx.lineWidth = 3
        ctx.stroke()
      }
      const x = px(pose.z),
        y = py(pose.x)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(pose.yaw)
      ctx.fillStyle = '#14575226'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 52, -0.55, 0.55)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#145752'
      ctx.strokeStyle = '#f3f5e5'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(15, 0)
      ctx.lineTo(-11, 10)
      ctx.lineTo(-6, 0)
      ctx.lineTo(-11, -10)
      ctx.closePath()
      ctx.stroke()
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = '#435d4e'
    ctx.font = 'bold 19px monospace'
    ctx.fillText('N →', w - 68, 30)
    ctx.fillRect(18, h - 28, scale, 2)
    ctx.fillRect(18, h - 34, 2, 8)
    ctx.fillRect(18 + scale, h - 34, 2, 8)
    ctx.fillText('1 m', 23, h - 44)
  }, [height, log, pose, work, target])
  return (
    <canvas
      ref={canvas}
      className="nh-dive-plan"
      role="img"
      aria-label={
        pose ? '基线测绘图，三角表示潜水员，发现点来自亲手登记' + (target ? '，圆圈指向' + target.name : '')
          : '原位测绘图，按登记的里程、垂距和方位绘制'
      }
    />
  )
}
