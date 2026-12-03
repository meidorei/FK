import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointer,
  type RefObject,
} from 'react'
import { useSurfaceDrag } from '../useSurfaceDrag'
import type { Specimen } from '../case'
import { type Find, type Action } from '../investigation'
import { Icon } from '../icons'
import {
  initialDepth,
  cluePoint,
  strokeField,
  exposurePercent,
  guidedTrail,
  type Surface,
  type Sample,
  type BrushSize,
} from './brush'
import { WORLD_W, WORLD_H, makeSurface, guideMark } from './closeupPaint'
import { createGroundRelief } from './groundRelief'
import type { GroundCamera } from './FieldCamera'

interface Props {
  s: Specimen
  surface: Surface
  find: Find
  closed: boolean
  act: (a: Action) => Promise<void>
  capture: RefObject<(() => string) | null>
  onReveal: () => void
  camera: GroundCamera
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export function Closeup({ s, surface, find, closed, act, capture, onReveal, camera }: Props) {
  const { moving, painted, unavailable } = camera
  const canvas = useRef<HTMLCanvasElement>(null),
    box = useRef<HTMLDivElement>(null)
  const [material, setMaterial] = useState<Awaited<ReturnType<typeof makeSurface>>>(),
    [loadError, setLoadError] = useState(false)
  const [relief, setRelief] = useState<ReturnType<typeof createGroundRelief>>(null),
    [oblique, setOblique] = useState(false)
  const [viewport, setViewport] = useState({ w: 640, h: 420 }),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState<Sample>([0, 0])
  const [hand, setHand] = useState(false),
    [size, setSize] = useState<BrushSize>('broad')
  const persisted = useMemo(
    () => find.depth ?? initialDepth(surface, find.progress),
    [find.depth, find.progress, surface],
  )
  const [live, setLive] = useState(persisted),
    liveRef = useRef(live),
    pending = useRef(0)
  const gesture = useRef<{ hadCover: boolean; base: Uint8Array; points: Sample[]; size: BrushSize } | null>(
    null,
  )
  const panning = useRef<{ x: number; y: number; origin: Sample } | null>(null)
  const frame = useRef(0),
    revealRequest = useRef(0),
    mounted = useRef(false)
  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      revealRequest.current++
    }
  }, [])
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    // The brush consumes the gesture. Keep a following tap on the toolbar independent of it.
    const consumeTouch = (event: TouchEvent) => event.preventDefault()
    el.addEventListener('touchstart', consumeTouch, { passive: false })
    return () => el.removeEventListener('touchstart', consumeTouch)
  }, [])
  useEffect(() => {
    let alive = true
    makeSurface(s, surface)
      .then((m) => {
        if (alive) setMaterial(m)
      })
      .catch(() => {
        if (alive) {
          setLoadError(true)
          unavailable(s.id)
        }
      })
    return () => {
      alive = false
    }
  }, [s, surface, unavailable])
  useEffect(() => {
    if (!material) return
    let scene: ReturnType<typeof createGroundRelief> = null
    try {
      scene = createGroundRelief(material)
    } catch (error) {
      console.warn('土面已切换为俯视模式', error)
    }
    setRelief(scene)
    const lose = () => {
      setRelief(null)
      setOblique(false)
    }
    scene?.canvas.addEventListener('webglcontextlost', lose)
    return () => {
      scene?.canvas.removeEventListener('webglcontextlost', lose)
      scene?.dispose()
    }
  }, [material, surface])
  useLayoutEffect(() => {
    if (!gesture.current && !pending.current) {
      liveRef.current = persisted
      setLive(persisted)
    }
  }, [persisted])
  useLayoutEffect(() => {
    const b = box.current
    if (!b) return
    const fit = () => setViewport({ w: b.clientWidth, h: b.clientHeight })
    const o = new ResizeObserver(fit)
    fit()
    o.observe(b)
    return () => o.disconnect()
  }, [])
  const { w, h } = viewport
  const pitch = relief && oblique ? Math.PI * 0.3 : 0,
    tilt = Math.cos(pitch),
    scale = Math.max(w / WORLD_W, (h + (oblique ? 24 : 0)) / (WORLD_H * tilt)) * zoom
  const ox = (w - WORLD_W * scale) / 2 + pan[0],
    oy = (h - WORLD_H * scale * tilt) / 2 + pan[1]
  const percent = exposurePercent(live, surface)
  const getPoint = (x: number, y: number): Sample => {
    const u = clamp((x - ox) / (WORLD_W * scale), 0, 1)
    const flatY = (y - oy) / (WORLD_H * scale * tilt)
    let v = clamp(flatY, 0, 1)
    if (relief && pitch) {
      for (let i = 0; i < 4; i++) {
        const height = relief.heightAt([u, v], liveRef.current, find.taken)
        v = clamp(flatY + (height * Math.tan(pitch)) / WORLD_H, 0, 1)
      }
    }
    return [Math.round(u * 1000) / 1000, Math.round(v * 1000) / 1000]
  }
  const canBrush = !!material && !hand && !closed && !find.taken
  function draw(at: HTMLCanvasElement, tools: boolean) {
    const ctx = at.getContext('2d')
    if (!ctx || !material) return
    const pixel = at.width / w
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const rendered = relief?.render(w, h, scale, pan, pitch, live, find.taken) ?? false
    if (rendered && relief) ctx.drawImage(relief.canvas, 0, 0, w, h)
    ctx.translate(ox, oy)
    ctx.scale(scale, scale * tilt)
    if (!rendered) material.paint(ctx, live, find.taken)
    if (!tools || find.taken) return
    const offset = (p: Sample) => -(relief?.heightAt(p, live, false) ?? 0) * Math.tan(pitch)
    if (percent < 4) {
      ctx.save()
      ctx.translate(0, offset(cluePoint(surface)))
      guideMark(ctx, surface)
      ctx.restore()
    }
  }
  useLayoutEffect(() => {
    const el = canvas.current
    if (!el || !material || w < 2 || h < 2) return
    const ratio = Math.min(devicePixelRatio, 1.8),
      width = Math.max(1, Math.round(w * ratio)),
      height = Math.max(1, Math.round(h * ratio))
    if (el.width !== width || el.height !== height) {
      el.width = width
      el.height = height
    }
    draw(el, true)
    painted(s.id, el)
    capture.current = () => {
      const out = document.createElement('canvas')
      out.width = 640
      out.height = Math.max(1, Math.round((640 * h) / w))
      draw(out, false)
      const ctx = out.getContext('2d')!
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#211d17bb'
      ctx.fillRect(0, out.height - 28, out.width, 28)
      ctx.fillStyle = '#fff0d3'
      ctx.font = '14px sans-serif'
      ctx.fillText('H690 / ' + s.id + ' / ' + s.spot.grid + ' / 教学土面近景', 12, out.height - 9)
      return out.toDataURL('image/jpeg', 0.78)
    }
    return () => {
      capture.current = null
    }
  }, [live, material, relief, oblique, zoom, pan, viewport, find.taken, s.id, painted])
  function preview(base: Uint8Array, points: Sample[], kind: BrushSize) {
    const m = strokeField(base, points, kind)
    liveRef.current = m
    setLive(m)
  }
  async function save(points: Sample[], kind: BrushSize, reveal = false) {
    const request = revealRequest.current
    pending.current++
    try {
      await act({ type: 'sweep', id: s.id, path: points, size: kind })
      if (reveal && mounted.current && request === revealRequest.current && document.hasFocus()) onReveal()
    } catch {
      liveRef.current = persisted
      setLive(persisted)
    } finally {
      pending.current--
    }
  }
  function flushStroke() {
    if (!frame.current) return
    cancelAnimationFrame(frame.current)
    frame.current = 0
    const g = gesture.current
    if (g) preview(g.base, g.points, g.size)
  }
  function finish(inside: boolean) {
    flushStroke()
    const g = gesture.current
    gesture.current = null
    panning.current = null
    if (g)
      void save(g.points, g.size, inside && g.hadCover && exposurePercent(liveRef.current, surface) === 100)
  }
  function pointOnGround(e: ReactPointer<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return getPoint(e.clientX - r.left, e.clientY - r.top)
  }
  function pointerDown(e: ReactPointer<HTMLCanvasElement>) {
    if (!material || (!hand && !canBrush)) return false
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    if (hand) {
      panning.current = { x: e.clientX, y: e.clientY, origin: pan }
    } else {
      const p = pointOnGround(e)
      gesture.current = {
        hadCover: exposurePercent(liveRef.current, surface) < 100,
        base: liveRef.current,
        points: [p],
        size,
      }
      preview(liveRef.current, [p], size)
    }
    return true
  }
  function pointerMove(e: ReactPointer<HTMLCanvasElement>) {
    if (panning.current) {
      const a = panning.current
      setPan([
        clamp(a.origin[0] + e.clientX - a.x, -(WORLD_W * scale - w) / 2, (WORLD_W * scale - w) / 2),
        clamp(
          a.origin[1] + e.clientY - a.y,
          -(WORLD_H * scale * tilt - h) / 2,
          (WORLD_H * scale * tilt - h) / 2,
        ),
      ])
      return
    }
    const g = gesture.current
    if (!g) return
    const p = pointOnGround(e)
    const last = g.points[g.points.length - 1]
    if (Math.hypot((p[0] - last[0]) * WORLD_W, (p[1] - last[1]) * WORLD_H) < 3) return
    if (g.points.length >= 210) {
      flushStroke()
      void save(g.points, g.size)
      g.base = liveRef.current
      g.points = [last]
    }
    g.points.push(p)
    if (!frame.current) frame.current = requestAnimationFrame(flushStroke)
  }
  const drag = useSurfaceDrag<HTMLCanvasElement>(pointerDown, pointerMove, finish)
  function assist() {
    if (closed || find.taken || !material) return
    if (gesture.current || panning.current) return
    const hadCover = exposurePercent(liveRef.current, surface) < 100
    const p = guidedTrail(liveRef.current, surface)
    preview(liveRef.current, p, size)
    void save(p, size, hadCover && exposurePercent(liveRef.current, surface) === 100)
  }
  function magnify(delta: number, anchor: Sample = [w / 2, h / 2]) {
    const next = clamp(Math.round((zoom + delta) * 10) / 10, 1, 2.5)
    if (next === zoom) return
    const factor = next / zoom
    const limitX = Math.max(0, (WORLD_W * scale * factor - w) / 2)
    const limitY = Math.max(0, (WORLD_H * scale * factor * tilt - h) / 2)
    setPan([
      clamp((anchor[0] - w / 2) * (1 - factor) + pan[0] * factor, -limitX, limitX),
      clamp((anchor[1] - h / 2) * (1 - factor) + pan[1] * factor, -limitY, limitY),
    ])
    setZoom(next)
  }
  const lastWheel = useRef(0)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    function wheel(event: WheelEvent) {
      if (document.activeElement !== el || event.ctrlKey || event.metaKey || !event.deltaY) return
      event.preventDefault()
      if (performance.now() - lastWheel.current < 110 || gesture.current) return
      lastWheel.current = performance.now()
      const r = el!.getBoundingClientRect()
      magnify(event.deltaY < 0 ? 0.5 : -0.5, [event.clientX - r.left, event.clientY - r.top])
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [w, h, zoom, pan, pitch])
  return (
    <div className="macro-module">
      <div
        className={'macro' + (hand ? ' panning' : '')}
        ref={box}
        style={{ backgroundImage: 'url(./art/soil.webp)' }}
      >
        <canvas
          ref={canvas}
          className="macro-ground"
          aria-label={'清扫 ' + s.spot.grid + ' 的土面'}
          tabIndex={0}
          data-testid="macro-surface"
          data-ready={!!material && !moving}
          data-renderer={relief ? 'webgl2' : 'canvas2d'}
          {...drag}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse' || e.buttons & 1) revealRequest.current++
            drag.onPointerLeave(e)
          }}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault()
              assist()
            }
            if (e.key === '+' || e.key === '=' || e.key === '-') {
              e.preventDefault()
              magnify(e.key === '-' ? -0.5 : 0.5)
            }
          }}
        />
        <div className="macro-tag">
          <span className="live-dot" />
          {s.spot.grid} · {s.id} · 第 {s.spot.layer} 层
        </div>
        <div className="macro-zoom" aria-label="近景倍率">
          <button aria-label="缩小土面" disabled={zoom <= 1} onClick={() => magnify(-0.5)}>
            −
          </button>
          <output>{zoom.toFixed(1)}×</output>
          <button aria-label="放大土面" disabled={zoom >= 2.5} onClick={() => magnify(0.5)}>
            ＋
          </button>
        </div>
        {relief && (
          <button
            className="ground-angle"
            aria-pressed={oblique}
            onClick={() => {
              setOblique(!oblique)
              setPan([0, 0])
            }}
          >
            <Icon name="layers" size={15} />
            {oblique ? '回到俯视' : '斜看土面'}
          </button>
        )}
        {(!material || loadError) && (
          <div className="macro-loading">
            {loadError ? '近景材料读取失败，请重新打开本探点。' : '正在铺设土面…'}
          </div>
        )}
      </div>
      <div className="macro-tools">
        <div className="brush-options">
          <button
            aria-pressed={!hand && size === 'broad'}
            onClick={() => {
              setHand(false)
              setSize('broad')
            }}
          >
            <Icon name="brush" size={16} />
            软毛刷
          </button>
          <button
            aria-pressed={!hand && size === 'fine'}
            onClick={() => {
              setHand(false)
              setSize('fine')
            }}
          >
            细刷
          </button>
          <button aria-pressed={hand} onClick={() => setHand(!hand)}>
            平移
          </button>
        </div>
        <div className="macro-status" data-testid="visible-soil">
          <span>陶面已露 {find.taken ? '（已取出）' : percent + '%'}</span>
          <i aria-hidden="true">
            <b style={{ width: (find.taken ? 100 : percent) + '%' }} />
          </i>
        </div>
        <button className="assisted" onClick={assist} disabled={closed || find.taken || !material}>
          辅助扫一笔
        </button>
      </div>
    </div>
  )
}
