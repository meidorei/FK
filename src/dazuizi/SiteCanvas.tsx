import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointer,
} from 'react'
import { GRID_H, GRID_W, guidedTrail, strokeField, type Sample } from '../excavation/brush'
import { usePanelSize } from '../majiayao/usePanelSize'
import { Icon } from '../icons'
import { accessibleLocus, depthOf, revealed, type DigBook } from './digRecord'
import {
  byId,
  distanceToLocus,
  localPoint,
  loci,
  titleOf,
  worldPoint,
  type Area,
  type Feature,
  type Locus,
} from './landscape'
import { groundY, hasHouseModel, houseModel, locusMesh, terrain, type Mesh } from './siteMesh'
import { groundPoint, screenPoint, siteRenderer, type SiteCamera } from './siteRenderer'
import { HouseOverlay } from './HouseOverlay'
import { matchesTopic, type HouseTopic } from './HouseBrowser'

const principal = ['F3', 'F8', 'F11', 'F16', 'F21', 'F34', 'WA', 'F37', 'F38', 'H6']
const defaultOrbit = { yaw: -0.46, pitch: 0.87, zoom: 1, panX: 0, panZ: 0 }
type Orbit = typeof defaultOrbit
const closeOrbit: Orbit = { yaw: -0.18, pitch: 1.1, zoom: 1, panX: 0, panZ: 0 }
export type SiteView = 'plan' | 'buildings' | 'surface'
const bound = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export function visibleSites(area: Area, book: DigBook, focus?: Locus) {
  const covered = new Set<string>()
  for (const site of loci) {
    if (site.area !== area || (!book.soil[site.id] && site !== focus)) continue
    let p = site.under
    while (p) {
      covered.add(p)
      p = byId.get(p)?.under
    }
  }
  return loci
    .filter(
      (l) =>
        l.area === area &&
        (l === focus ||
          (accessibleLocus(book, l) === l && !covered.has(l.id) && (!l.under || !!book.soil[l.id]))),
    )
    .filter((l) => {
      for (let p = l.under; p; p = byId.get(p)?.under) if (p === focus?.id) return false
      return true
    })
}
interface Props {
  area: Area
  focus?: Locus
  book: DigBook
  feature?: Feature
  view: SiteView
  topic: HouseTopic
  highlight?: string
  onHighlight: (id?: string) => void
  onPick: (l: Locus) => void
  onBrush: (l: Locus, path: Sample[]) => void
  onInspect: (f: Feature, pointIndex: number) => void
  onOverview: () => void
}
export function SiteCanvas({
  area,
  focus,
  book,
  feature,
  view,
  topic,
  highlight,
  onHighlight,
  onPick,
  onBrush,
  onInspect,
  onOverview,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    size = usePanelSize(host)
  const renderer = useRef<ReturnType<typeof siteRenderer> | null>(null)
  const [software, setSoftware] = useState(false),
    [mode, setMode] = useState(''),
    [error, setError] = useState('')
  const [wide, setWide] = useState(defaultOrbit),
    [close, setClose] = useState(closeOrbit),
    [look, setLook] = useState(false)
  const buildingView = view === 'buildings'
  const brushing = !!focus && !look && !buildingView
  const [trail, setTrail] = useState<Sample[]>([]),
    [cursor, setCursor] = useState<[number, number]>()
  const pointer = useRef<{
    id: number
    start: Sample
    last: Sample
    orbit: Orbit
    path: Sample[]
    moved: boolean
    pan: boolean
    dig: boolean
    locus?: Locus
  } | null>(null)
  const touches = useRef(new Map<number, Sample>()),
    pinch = useRef<{ distance: number; zoom: number } | undefined>(undefined)
  const lastFocus = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    pointer.current = null
    touches.current.clear()
    pinch.current = undefined
    setTrail([])
    setCursor(undefined)
    setLook(false)
    setClose(closeOrbit)
  }, [focus?.id, area, buildingView])
  const orbit = focus ? close : wide,
    setOrbit = focus ? setClose : setWide
  const zoomBy = (f: number) => setOrbit((o) => ({ ...o, zoom: bound(o.zoom * f, 0.65, focus ? 2.9 : 3.1) }))
  const base = useMemo(() => depthOf(focus ? book.soil[focus.id] : undefined), [book.soil, focus])
  const depth = useMemo(() => (trail.length ? strokeField(base, trail, 'broad') : base), [base, trail])
  const visible = useMemo(() => visibleSites(area, book, focus), [area, book, focus])
  const meshCache = useRef(new Map<string, { data?: string; mesh: Mesh }>())
  const meshes = useMemo(() => {
    const result = [terrain(area)]
    for (const l of visible) {
      if (
        focus &&
        l !== focus &&
        Math.hypot(l.x - focus.x, l.z - focus.z) > Math.max(focus.w, focus.d) * 1.55
      )
        continue
      if (l === focus) {
        result.push(buildingView && hasHouseModel(l) ? houseModel(l, true) : locusMesh(l, depth, true))
        continue
      }
      const data = book.soil[l.id],
        stored = meshCache.current.get(l.id)
      if (!stored || data !== stored.data)
        meshCache.current.set(l.id, { data, mesh: locusMesh(l, depthOf(data), false) })
      result.push(meshCache.current.get(l.id)!.mesh)
      if (buildingView && !focus && hasHouseModel(l)) result.push(houseModel(l, false))
    }
    return result
  }, [area, visible, focus, depth, book.soil, buildingView])
  const desired: SiteCamera = useMemo(() => {
    const wideSpan = area === 1 ? [77, 58] : [24, 19],
      w = size.w,
      h = size.h
    const localScale = focus
      ? Math.min(w / (focus.w * 1.02 + focus.d * 0.08), h / (focus.d * 0.8 + focus.w * 0.11))
      : 0
    const x = (focus?.x ?? -1) + orbit.panX,
      z = (focus?.z ?? 0) + orbit.panZ
    return {
      x,
      y: groundY(x, z) + (focus && buildingView ? 0.64 : 0),
      z,
      yaw: orbit.yaw,
      pitch: buildingView ? Math.max(0.38, orbit.pitch - 0.25) : orbit.pitch,
      scale: (focus ? localScale : Math.min(w / wideSpan[0], h / wideSpan[1])) * orbit.zoom,
      w,
      h,
    }
  }, [area, focus, orbit, size, buildingView])
  const [camera, setCamera] = useState(desired),
    actual = useRef(desired)
  useLayoutEffect(() => {
    const previous = actual.current,
      dest = focus?.id ?? 'area' + area
    const animate =
      lastFocus.current !== undefined &&
      lastFocus.current !== dest &&
      previous.w > 10 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    lastFocus.current = dest
    const use = (c: SiteCamera) => {
      actual.current = c
      setCamera(c)
    }
    if (!animate) {
      use(desired)
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 300),
        f = 1 - (1 - t) ** 3
      const lerp = (a: number, b: number) => a + (b - a) * f
      use({
        ...desired,
        x: lerp(previous.x, desired.x),
        y: lerp(previous.y, desired.y),
        z: lerp(previous.z, desired.z),
        yaw: lerp(previous.yaw, desired.yaw),
        pitch: lerp(previous.pitch, desired.pitch),
        scale: Math.exp(lerp(Math.log(previous.scale), Math.log(desired.scale))),
      })
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [desired, area, focus])
  useLayoutEffect(() => {
    const el = canvas.current!
    const lost = (e: Event) => {
      e.preventDefault()
      setSoftware(true)
    }
    el.addEventListener('webglcontextlost', lost)
    try {
      renderer.current = siteRenderer(el, software)
      setMode(renderer.current.mode)
      setError('')
    } catch (e) {
      if (!software) setSoftware(true)
      else setError(String(e))
    }
    return () => {
      el.removeEventListener('webglcontextlost', lost)
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [software])
  useLayoutEffect(() => {
    renderer.current?.draw(meshes, camera)
  }, [meshes, camera, mode, software])
  useEffect(() => {
    const el = canvas.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      setOrbit((o) => ({ ...o, zoom: bound(o.zoom * Math.exp(-e.deltaY * 0.0014), 0.65, 3.1) }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [setOrbit, software])
  const point = (e: ReactPointer): Sample => {
    const r = canvas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const sample = (l: Locus, p: Sample): Sample | undefined => {
    const [x, z] = groundPoint(...p, actual.current),
      uv = localPoint(l, x, z)
    return uv.every((n) => n >= 0 && n <= 1) ? uv : undefined
  }
  function finish() {
    const p = pointer.current
    pointer.current = null
    if (p?.dig && p.locus && p.path.length) onBrush(p.locus, p.path)
    setTrail([])
  }
  function down(e: ReactPointer<HTMLCanvasElement>) {
    if (e.button !== 0 && e.button !== 2 && e.button !== 1) return
    const pt = point(e)
    e.currentTarget.focus({ preventScroll: true })
    touches.current.set(e.pointerId, pt)
    if (touches.current.size === 2) {
      finish()
      const [a, b] = [...touches.current.values()]
      pinch.current = { distance: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: orbit.zoom }
      return
    }
    const dig = brushing && e.button === 0 && !e.shiftKey
    const uv = dig ? sample(focus!, pt) : undefined
    pointer.current = {
      id: e.pointerId,
      start: pt,
      last: pt,
      orbit,
      path: uv ? [uv] : [],
      moved: false,
      pan: e.shiftKey || e.button === 1,
      dig,
      locus: focus,
    }
    if (uv) setTrail([uv])
    if (!dig) e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: ReactPointer<HTMLCanvasElement>) {
    const pt = point(e)
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, pt)
    if (pinch.current && touches.current.size === 2) {
      const [a, b] = [...touches.current.values()],
        p = pinch.current
      setOrbit((o) => ({
        ...o,
        zoom: bound((p.zoom * Math.hypot(a[0] - b[0], a[1] - b[1])) / Math.max(1, p.distance), 0.65, 3.1),
      }))
      return
    }
    if (brushing) setCursor(pt)
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    if (p.dig && !e.buttons) {
      finish()
      return
    }
    const dx = pt[0] - p.start[0],
      dy = pt[1] - p.start[1]
    p.moved ||= Math.hypot(dx, dy) > 4
    if (p.dig && p.locus) {
      const uv = sample(p.locus, pt)
      if (!uv) {
        finish()
        return
      }
      if (Math.hypot(pt[0] - p.last[0], pt[1] - p.last[1]) < 3) return
      p.path.push(uv)
      p.last = pt
      if (p.path.length >= 225) {
        onBrush(p.locus, p.path)
        p.path = [uv]
      }
      setTrail([...p.path])
    } else if (p.moved) {
      if (p.pan) {
        const cs = Math.cos(camera.yaw),
          sn = Math.sin(camera.yaw),
          d = dy / Math.sin(camera.pitch)
        setOrbit({
          ...p.orbit,
          panX: p.orbit.panX - (cs * dx - sn * d) / camera.scale,
          panZ: p.orbit.panZ - (sn * dx + cs * d) / camera.scale,
        })
      } else
        setOrbit({
          ...p.orbit,
          yaw: p.orbit.yaw - dx * 0.007,
          pitch: bound(p.orbit.pitch + dy * 0.004, 0.4, 1.46),
        })
    }
  }
  function up(e: ReactPointer<HTMLCanvasElement>) {
    touches.current.delete(e.pointerId)
    if (touches.current.size < 2) pinch.current = undefined
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    if (focus && p.dig && !p.moved && p.path.length) {
      const [u, v] = p.path[0],
        cell =
          Math.min(GRID_H - 1, Math.floor(v * GRID_H)) * GRID_W + Math.min(GRID_W - 1, Math.floor(u * GRID_W))
      const find = focus.features
        .slice(1)
        .find((f) => base[cell] > 100 && f.surface.footprint.includes(cell) && revealed(base, f))
      if (find) {
        pointer.current = null
        setTrail([])
        let closest = 0
        const distance = ([x, z]: Sample) => Math.hypot((x - u) * focus.w, (z - v) * focus.d)
        find.points.forEach((pt, i) => {
          if (distance(pt) < distance(find.points[closest])) closest = i
        })
        onInspect(find, closest)
        return
      }
    }
    if (!focus && !p.moved) {
      const click = point(e)
      let hit: Locus | undefined,
        best = Infinity
      const [x, z] = groundPoint(...click, actual.current)
      const candidates =
        view === 'plan'
          ? [...visible, ...loci.filter((l) => l.area === area && !visible.includes(l))]
          : visible
      for (const l of candidates) {
        const dist = distanceToLocus(l, x, z)
        if (dist < best && dist < Math.max(0.42, 6 / actual.current.scale)) {
          best = dist
          hit = l
        }
      }
      if (hit) onPick(hit)
    }
    finish()
  }
  const target = focus && feature ? guidedTrail(base, feature.surface)[2] : undefined
  const picked = focus && target ? worldPoint(focus, target) : undefined
  const targetPx = picked ? screenPoint([picked[0], groundY(...picked) + 0.16, picked[1]], camera) : undefined
  const scaleM = focus ? (focus.shape === 'wall' ? 5 : 1) : area === 1 ? 10 : 5
  return (
    <div
      className={'site-stage' + (focus ? ' near' : '')}
      ref={host}
      aria-label={focus ? '原位清理工作面' : '大嘴子鸟瞰模型'}
      data-renderer={mode}
      data-locus={focus?.id ?? ''}
    >
      <canvas
        key={String(software)}
        ref={canvas}
        tabIndex={0}
        aria-label={focus ? (buildingView ? '可旋转的房屋结构示意' : '遗迹清土面') : '旋转遗址并选择地点'}
        className={brushing ? 'brush-mode' : ''}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={(e) => {
          setCursor(undefined)
          if (pointer.current?.dig) {
            touches.current.delete(e.pointerId)
            finish()
          }
        }}
        onPointerCancel={(e) => {
          touches.current.delete(e.pointerId)
          pinch.current = undefined
          finish()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && focus) onOverview()
          else if (e.key === '+' || e.key === '=') zoomBy(1.2)
          else if (e.key === '-') zoomBy(1 / 1.2)
          else if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            setOrbit((o) => ({
              ...o,
              yaw: o.yaw + (e.key === 'ArrowLeft' ? -0.15 : e.key === 'ArrowRight' ? 0.15 : 0),
              pitch: bound(
                o.pitch + (e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowDown' ? -0.1 : 0),
                0.4,
                1.46,
              ),
            }))
          } else if ((e.key === ' ' || e.key === 'Enter') && brushing && focus && feature) {
            e.preventDefault()
            onBrush(focus, guidedTrail(base, feature.surface))
          }
        }}
      />
      {!focus && view === 'plan' && (
        <HouseOverlay area={area} camera={camera} topic={topic} highlight={highlight} />
      )}
      {!focus &&
        visible.map((l) => {
          let x = l.x,
            z = l.z
          if (l.shape === 'wall')
            [x, z] = worldPoint(l, l.features[0].points[Math.floor(l.features[0].points.length * 0.57)])
          const [sx, sy] = screenPoint([x, groundY(x, z) + 0.1, z], camera),
            saved = book.discoveries.some((id) => id.startsWith(l.id + '/')),
            highlighted = l.id === highlight,
            major =
              highlighted ||
              saved ||
              (topic === '全部房址' ? principal.includes(l.id) : matchesTopic(l, topic)) ||
              (orbit.zoom > 1.6 && topic === '全部房址')
          if (sx < 8 || sy < 10 || sx > size.w - 8 || sy > size.h - 10) return null
          return (
            <button
              key={l.id}
              type="button"
              aria-label={'定位 ' + titleOf(l)}
              title={titleOf(l)}
              onClick={() => onPick(l)}
              onMouseEnter={() => onHighlight(l.id)}
              onMouseLeave={() => onHighlight()}
              onFocus={() => onHighlight(l.id)}
              onBlur={() => onHighlight()}
              className={
                'site-pin ' +
                (major ? 'named ' : '') +
                (saved ? ' filed' : '') +
                (highlighted ? ' highlighted' : '')
              }
              style={{ left: sx, top: sy }}
            >
              {major && <span>{titleOf(l)}</span>}
            </button>
          )
        })}
      {brushing && targetPx && (
        <span className="soil-target" aria-hidden="true" style={{ left: targetPx[0], top: targetPx[1] }} />
      )}
      {focus && cursor && brushing && (
        <span
          className="site-brush"
          style={{
            left: cursor[0],
            top: cursor[1],
            width: Math.max(14, focus.w * 0.14 * camera.scale),
            height: Math.max(9, focus.w * 0.14 * camera.scale * Math.sin(camera.pitch)),
          }}
        />
      )}
      <div className="site-north">
        <span style={{ transform: 'rotate(' + -camera.yaw + 'rad)' }}>↑</span> N
      </div>
      <div className="site-stage-tools">
        {focus && !buildingView && (
          <button
            aria-pressed={look}
            onClick={() => setLook(!look)}
            title={look ? '切回清土' : '切换环绕观察'}
          >
            <Icon name={look ? 'brush' : 'rotate'} size={17} />
          </button>
        )}
        <button aria-label="放大遗址" onClick={() => zoomBy(1.22)}>
          ＋
        </button>
        <button aria-label="缩小遗址" onClick={() => zoomBy(1 / 1.22)}>
          −
        </button>
        <button aria-label="复位视角" onClick={() => setOrbit(focus ? closeOrbit : defaultOrbit)}>
          <Icon name="target" size={16} />
        </button>
      </div>
      <div className="site-scale">
        <i style={{ width: Math.max(8, scaleM * camera.scale) }} />
        {scaleM} 米
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
