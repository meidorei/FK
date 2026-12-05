import { useLayoutEffect, useRef } from 'react'
import type { Sample } from '../excavation/brush'
import { groundY } from './siteMesh'
import { screenPoint, type SiteCamera } from './siteRenderer'
import { loci, worldPoint, type Area, type Locus } from './landscape'
import { matchesTopic, type HouseTopic } from './HouseBrowser'

export function HouseOverlay({
  area,
  camera,
  highlight,
  topic,
}: {
  area: Area
  camera: SiteCamera
  highlight?: string
  topic: HouseTopic
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = canvas.current,
      ctx = el?.getContext('2d')
    if (!el || !ctx || camera.w < 2 || camera.h < 2) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(camera.w * ratio),
      h = Math.round(camera.h * ratio)
    if (el.width !== w || el.height !== h) {
      el.width = w
      el.height = h
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, camera.w, camera.h)
    const project = (l: Locus, point: Sample) => {
      const [x, z] = worldPoint(l, point)
      return screenPoint([x, groundY(x, z) + 0.11, z], camera)
    }
    function trace(l: Locus, points: Sample[], close = false) {
      ctx!.beginPath()
      points.forEach((point, i) => {
        const [x, y] = project(l, point)
        if (!i) ctx!.moveTo(x, y)
        else ctx!.lineTo(x, y)
      })
      if (close) ctx!.closePath()
    }
    // Subsurface plans are independent reference lines; drawing them never changes the excavated soil.
    const sites = loci
      .filter((l) => l.area === area)
      .sort(
        (a, b) =>
          Number(!!a.under) - Number(!!b.under) || Number(a.id === highlight) - Number(b.id === highlight),
      )
    for (const l of sites) {
      const active = l.id === highlight,
        matching = matchesTopic(l, topic)
      ctx.globalAlpha = active || topic === '全部房址' || matching ? 1 : 0.24
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = active ? 3 : matching && topic !== '全部房址' ? 2.6 : 1.45
      ctx.setLineDash(l.under ? [3, 2.5] : [])
      const stone = l.shape.startsWith('stone')
      ctx.strokeStyle = active
        ? '#fff6ce'
        : l.under
          ? '#594658'
          : l.shape === 'wall'
            ? '#514837'
            : l.id.startsWith('H')
              ? '#73452e'
              : stone
                ? '#324c4a'
                : '#654c35'
      if (l.shape === 'wall') {
        // WA has a recorded gap between the eighth and ninth vertices.
        const runs = l.id === 'WA' ? [l.trace.slice(0, 8), l.trace.slice(8)] : [l.trace]
        for (const run of runs) {
          trace(l, run)
          ctx.stroke()
          ctx.save()
          ctx.setLineDash([1, 3])
          ctx.lineWidth = 2
          ctx.strokeStyle = '#d8c5a1'
          ctx.stroke()
          ctx.restore()
        }
        continue
      }
      trace(l, l.boundary, !l.open)
      if (!l.open && !l.under) {
        ctx.fillStyle = active
          ? '#f8e9ba94'
          : stone
            ? '#9aa99b65'
            : l.id.startsWith('H')
              ? '#9b785135'
              : '#d6b78865'
        ctx.fill()
      }
      ctx.stroke()
      if (l.under) continue
      const inner = l.features.find((f) => f.key === 'innerWall')
      if (inner) {
        ctx.lineWidth = 1
        trace(l, inner.points, !l.open)
        ctx.stroke()
      }
      const entrance = l.features.find((f) => f.key === 'threshold')
      if (entrance) {
        ctx.lineWidth = 2.4
        ctx.strokeStyle = '#6a5239'
        trace(l, entrance.points)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    ctx.setLineDash([])
  }, [area, camera, highlight, topic])
  return <canvas ref={canvas} aria-hidden="true" className="house-overlay" />
}
