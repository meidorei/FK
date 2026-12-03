import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { getSoilTexture } from './closeupPaint'
import { project, type V3 } from './terrain'
import './fieldCamera.css'

// Extend only the margins. At either end of a move the centre is the exact live view.
function groundPatch(source: HTMLCanvasElement, w: number, h: number) {
  const pad = Math.ceil(Math.min(w, h) * 0.15)
  const image = document.createElement('canvas')
  image.width = w + 2 * pad
  image.height = h + 2 * pad
  const ctx = image.getContext('2d')!
  ctx.translate(pad, pad)
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      ctx.save()
      ctx.translate(x < 0 ? 0 : x * w * 2, y < 0 ? 0 : y * h * 2)
      ctx.scale(x ? -1 : 1, y ? -1 : 1)
      ctx.drawImage(source, 0, 0, w, h)
      ctx.restore()
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [image.width, 0],
    [0, image.height],
  ]) {
    const feather = ctx.createLinearGradient(0, 0, x, y)
    const edge = pad / (x + y)
    feather.addColorStop(0, 'transparent')
    feather.addColorStop(edge, 'black')
    feather.addColorStop(1 - edge, 'black')
    feather.addColorStop(1, 'transparent')
    ctx.fillStyle = feather
    ctx.fillRect(0, 0, image.width, image.height)
  }
  return { image, pad }
}

let soilTile: Promise<HTMLCanvasElement> | undefined
function travelSoil() {
  return (soilTile ??= getSoilTexture().then((photo) => {
    const tile = document.createElement('canvas')
    tile.width = 1040
    tile.height = 700
    const ctx = tile.getContext('2d')!
    ctx.filter = 'saturate(.65) brightness(.88)'
    for (const x of [0, 1]) {
      for (const y of [0, 1]) {
        ctx.setTransform(x ? -1 : 1, 0, 0, y ? -1 : 1, x * tile.width, y * tile.height)
        ctx.drawImage(photo, 0, 0, tile.width / 2, tile.height / 2)
      }
    }
    return tile
  }))
}

type Patch = ReturnType<typeof groundPatch>
type Flight = {
  id: string
  from: V3
  to: V3
  distanceX: number
  distanceY: number
  duration: number
  start: Patch
  end?: Patch
  fraction: number
  position: V3
}
const ease = (t: number) => t * t * (3 - 2 * t)

export function useFieldCamera() {
  const overlay = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLCanvasElement | null>(null)
  const flight = useRef<Flight | undefined>(undefined)
  const soil = useRef<HTMLCanvasElement | null>(null)
  const frame = useRef(0)
  const [moving, setMoving] = useState(false)

  useEffect(() => {
    void travelSoil()
      .then((tile) => {
        soil.current = tile
      })
      .catch(() => {})
    return () => cancelAnimationFrame(frame.current)
  }, [])

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
    flight.current = undefined
    if (overlay.current && !overlay.current.hidden) overlay.current.hidden = true
    setMoving(false)
  }, [])

  const painted = useCallback(
    (id: string, canvas: HTMLCanvasElement) => {
      const f = flight.current
      if (f && f.id !== id) return
      surface.current = canvas
      const el = overlay.current
      if (!f || !el) return
      if (Math.abs(canvas.clientHeight - el.height) > 2 || Math.abs(canvas.clientWidth - el.width) > 2) {
        stop()
        return
      }
      f.end = groundPatch(canvas, el.width, el.height)
    },
    [stop],
  )
  const unavailable = useCallback(
    (id: string) => {
      if (flight.current?.id === id) stop()
    },
    [stop],
  )

  function travel(id: string, from: V3, to: V3, angle: number) {
    const el = overlay.current
    const previous = flight.current
    const source = previous ? el : surface.current
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    if (!source?.isConnected || !el || reducedMotion.matches) {
      stop()
      return
    }
    const ctx = el.getContext('2d')
    const box = source.getBoundingClientRect()
    if (!ctx || box.width < 2 || box.height < 2) {
      stop()
      return
    }
    const host = el.parentElement!.getBoundingClientRect()
    const w = Math.round(box.width),
      h = Math.round(box.height)
    // Grab the currently displayed frame before reusing the overlay for a new destination.
    const start = groundPatch(source, w, h)
    cancelAnimationFrame(frame.current)
    const origin = previous?.position ?? from
    const a = project(origin, 8.6, 6.45, angle),
      b = project(to, 8.6, 6.45, angle)
    const dx = b.x - a.x,
      dy = b.y - a.y
    const distance = Math.hypot(dx, dy)
    if (distance < 0.001) {
      stop()
      return
    }
    const magnification = Math.min(w, h * 1.35) * Math.min(0.72, 1.38 / distance)
    const f: Flight = {
      id,
      from: origin,
      to,
      position: origin,
      start,
      fraction: 0,
      distanceX: dx * magnification,
      distanceY: dy * magnification,
      duration: 430 + Math.min(240, distance * 75),
    }
    flight.current = f
    el.width = w
    el.height = h
    Object.assign(el.style, {
      left: box.left - host.left + 'px',
      top: box.top - host.top + 'px',
      width: (box.width / host.width) * 100 + '%',
      height: box.height + 'px',
    })
    ctx.drawImage(start.image, -start.pad, -start.pad)
    el.hidden = false
    setMoving(true)
    let last = performance.now()
    const pattern = soil.current && ctx.createPattern(soil.current, 'repeat')
    function tick(now: number) {
      if (flight.current !== f) return
      const limit = f.end ? 1 : 0.42
      f.fraction = Math.min(limit, f.fraction + Math.max(0, Math.min(64, now - last)) / f.duration)
      last = now
      if (f.end && (f.fraction === 1 || reducedMotion.matches)) {
        stop()
        return
      }
      const t = ease(f.fraction)
      f.position = f.from.map((n, i) => n + (f.to[i] - n) * t) as V3
      const x = f.distanceX * t,
        y = f.distanceY * t
      const g = ctx!
      g.save()
      g.translate(w / 2, h / 2)
      const zoom = 1 - 0.075 * Math.sin(t * Math.PI)
      g.scale(zoom, zoom)
      g.translate(-w / 2 - x, -h / 2 - y)
      g.fillStyle = pattern || '#79664e'
      g.fillRect(x - w, y - h, w * 3, h * 3)
      g.globalAlpha = 1 - ease(t)
      g.drawImage(start.image, -start.pad, -start.pad)
      if (f.end) {
        g.globalAlpha = ease(t)
        g.drawImage(f.end.image, f.distanceX - f.end.pad, f.distanceY - f.end.pad)
      }
      g.restore()
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  return { overlay, moving, travel, painted, unavailable }
}

export type GroundCamera = Pick<ReturnType<typeof useFieldCamera>, 'moving' | 'painted' | 'unavailable'>

export function FieldCameraFrame({
  camera,
  children,
}: {
  camera: ReturnType<typeof useFieldCamera>
  children: ReactNode
}) {
  return (
    <div className="field-camera" aria-busy={camera.moving}>
      <div inert={camera.moving}>{children}</div>
      <canvas ref={camera.overlay} className="field-camera-flight" aria-hidden="true" hidden />
    </div>
  )
}
