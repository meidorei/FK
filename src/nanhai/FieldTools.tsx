import { useId, useRef, useState, type PointerEvent as Pointer } from 'react'
import { clamp, type Pose, type Station, type WorldPoint } from './dive'
import { fromLine, onLine } from './baseline'
import {
  bedPoint,
  behindSection,
  boundary,
  exposed,
  inUnit,
  intersect,
  loose,
  patch,
  project,
  reachable,
  rim,
  sampleMargin,
  sectionZ,
  sketchPoint,
  sweptCells,
  tapeAlignment,
  tapeSpan,
  tenth,
  traceMarkers,
  traceSegment,
  tray,
  wallPoint,
  xyz,
  type Layer,
  type Line,
  type Operation,
  type RecordView,
  type UV,
  type Work,
} from './fieldwork'

export function Handle({
  at,
  pose,
  aspect,
  title,
  switchTo,
  compact = false,
  onUse,
}: {
  at: Station
  pose: Pose
  aspect: number
  title: string
  switchTo?: string
  compact?: boolean
  onUse(): void
}) {
  const uv = project(pose, xyz(at), aspect)
  if (!uv || !reachable(pose, at) || uv.u < 0.018 || uv.u > 0.982 || uv.v < 0.035 || uv.v > 0.945) return null
  return (
    <button
      className={'nh-handle' + (uv.u > 0.65 ? ' left' : '') + (compact ? ' compact' : '')}
      style={{ left: uv.u * 100 + '%', top: uv.v * 100 + '%' }}
      aria-label={title}
      aria-description={switchTo && '切到' + switchTo}
      title={switchTo ? title + ' · 切到' + switchTo : title}
      onClick={onUse}
    >
      <i aria-hidden="true">{switchTo ? '↗' : '＋'}</i>
      <span>{title}{switchTo && <small>切到{switchTo}</small>}</span>
    </button>
  )
}
const xy = (p: UV) => p.u * 1000 + ',' + p.v * 1000
const linePath = (points: UV[]) => points.map(xy).join(' ')
export function Sketch({
  lines,
  ghost = [],
  anchors = [loose, rim],
  editable = false,
  uncertain = false,
  onLine,
  focusView,
}: {
  lines: Line[]
  ghost?: Line[]
  anchors?: Station[]
  editable?: boolean
  uncertain?: boolean
  onLine?(l: Line): void
  focusView?(): void
}) {
  const grid = useId().replaceAll(':', ''),
    svg = useRef<SVGSVGElement>(null)
  const stroke = useRef<{ id: number; points: UV[] } | null>(null),
    [pending, setPending] = useState<UV[]>([])
  const keyStart = useRef<UV | null>(null),
    [cursor, setCursor] = useState({ u: 0.36, v: 0.55 })
  function uv(e: Pointer<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height }
  }
  function end(cancel = false) {
    const current = stroke.current
    stroke.current = null
    setPending([])
    if (!cancel && current && current.points.length > 1) onLine?.({ points: current.points, uncertain })
  }
  const drawLine = (l: Line, i: number, ghostLine = false) => (
    <polyline
      key={i}
      points={linePath(l.points)}
      fill="none"
      stroke={ghostLine ? '#9fa99d' : l.uncertain ? '#716741' : '#314f48'}
      strokeWidth={6}
      strokeDasharray={l.uncertain ? '16 13' : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
  return (
    <svg
      ref={svg}
      className={'nh-sketch' + (editable ? ' editable' : '')}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-label={editable ? '方格草图绘图区' : '现场方格草图'}
      role={editable ? 'application' : 'img'}
      tabIndex={editable ? 0 : undefined}
      onPointerDown={(e) => {
        if (!editable || e.button !== 0 || stroke.current) return
        e.preventDefault()
        keyStart.current = null
        focusView?.()
        e.currentTarget.setPointerCapture(e.pointerId)
        const point = uv(e)
        stroke.current = { id: e.pointerId, points: [point] }
        setPending([point])
      }}
      onPointerMove={(e) => {
        const s = stroke.current
        if (s?.id !== e.pointerId) return
        const point = uv(e)
        if (!inUnit(point)) {
          end()
          return
        }
        if (s.points.length < 250) {
          s.points.push(point)
          setPending([...s.points])
        }
      }}
      onPointerUp={(e) => {
        if (stroke.current?.id === e.pointerId) end()
      }}
      onPointerCancel={() => end(true)}
      onLostPointerCapture={() => end()}
      onKeyDown={(e) => {
        if (!editable) return
        if (e.key === 'Escape') {
          keyStart.current = null
          setPending([])
          e.preventDefault()
          focusView?.()
          return
        }
        const delta = 0.045
        let point = cursor
        if (e.key === 'ArrowLeft') point = { ...cursor, u: clamp(cursor.u - delta, 0, 1) }
        else if (e.key === 'ArrowRight') point = { ...cursor, u: clamp(cursor.u + delta, 0, 1) }
        else if (e.key === 'ArrowUp') point = { ...cursor, v: clamp(cursor.v - delta, 0, 1) }
        else if (e.key === 'ArrowDown') point = { ...cursor, v: clamp(cursor.v + delta, 0, 1) }
        else if (e.key === 'Enter' || e.key === ' ') {
          if (keyStart.current) {
            onLine?.({ points: [keyStart.current, cursor], uncertain })
            keyStart.current = null
            setPending([])
          } else keyStart.current = cursor
        } else return
        e.preventDefault()
        e.stopPropagation()
        setCursor(point)
        if (keyStart.current) setPending([keyStart.current, point])
      }}
    >
      <defs>
        <pattern id={grid} width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M100 0H0V100" fill="none" stroke="#a1b3a4" strokeWidth="3" />
        </pattern>
      </defs>
      <rect width="1000" height="1000" fill="#e2e8d8" />
      <rect width="1000" height="1000" fill={'url(#' + grid + ')'} />
      <g fill="#697b68" fontSize="43">
        {anchors.map((s) => {
          const q = sketchPoint(s)
          return (
            <g key={s.id} transform={'translate(' + q.u * 1000 + ' ' + q.v * 1000 + ')'}>
              <path d="M-12 0h24M0 -19v38" stroke="#879985" strokeWidth="3" />
              <text x="-10" y="62" textAnchor="middle">
                {s === rim ? '瓷沿断口' : '散片位'}
              </text>
            </g>
          )
        })}
      </g>
      {ghost.map((l, i) => drawLine(l, i, true))}
      {lines.map((l, i) => drawLine(l, i))}
      {pending.length > 0 && drawLine({ points: pending, uncertain }, -1)}
      {editable && (
        <circle className="nh-key-cursor" cx={cursor.u * 1000} cy={cursor.v * 1000} r="12" fill="#9d642b" />
      )}
    </svg>
  )
}
export function ViewRecord({ item }: { item: RecordView }) {
  return item.method === 'photo' ? (
    <img className="nh-record-img" src={item.image} alt="玩家当时视角的带尺水下照片" />
  ) : (
    <Sketch lines={item.lines ?? []} anchors={item.anchors?.map((id) => (id === 'rim' ? rim : loose))} />
  )
}
type SurfaceMode = 'tape' | 'brush' | 'trace' | 'sample' | 'label' | 'slide'
const names: Record<SurfaceMode, string> = {
  tape: '沿黄尺移动尺端',
  brush: '方格内清泥',
  trace: '描出泥层接触面',
  sample: '在泥壁选取样点',
  label: '在剖面标记取样孔',
  slide: '将承托盘送入瓷片下方',
}
// Follow the exposed wall, including gaps in the mud. Never suggest a mixed sample.
function sampleBands(work: Work, layer: Layer) {
  const bands: UV[][] = []
  const upper = layer === '上层'
  const offset = (upper ? -1 : 1) * (sampleMargin + 0.025)
  const v = upper ? 0.06 : 0.94
  const open = (column: number) => exposed(work, (column + 0.5) / patch.cols)
  for (let i = 0; i < patch.cols;) {
    if (!open(i)) {
      i++
      continue
    }
    const start = i
    while (i < patch.cols && open(i)) i++
    const edge = Array.from({ length: (i - start) * 4 + 1 }, (_, j) => {
      const u = (start + j / 4) / patch.cols
      return { u, v: boundary(u) + offset }
    })
    bands.push([...edge, { u: i / patch.cols, v }, { u: start / patch.cols, v }])
  }
  return bands
}
export function Surface({
  mode,
  work,
  tapeFoot,
  pose,
  aspect,
  uncertain,
  layer,
  label,
  issue,
  brushGap,
  send,
  onSlide,
  onBrush,
  onDisturb,
  focusView,
}: {
  mode: SurfaceMode
  work: Work
  tapeFoot?: number
  pose: Pose
  aspect: number
  uncertain: boolean
  layer: Layer
  label: string
  issue(text: string): void
  brushGap?: number
  send(op: Operation): boolean
  onSlide(foot: number | null): void
  onBrush(cells: number[] | null): void
  onDisturb(n: number): void
  focusView(): void
}) {
  const ref = useRef<SVGSVGElement>(null),
    stroke = useRef<{ id: number; points: UV[] } | null>(null)
  const markers = mode === 'trace' ? traceMarkers(work) : []
  const [draft, setDraft] = useState<UV[]>([]),
    [keyCursor, setKeyCursor] = useState<UV>(markers[0] ?? { u: 0.5, v: 0.5 })
  const startKey = useRef<UV | null>(null)
  const section = ['trace', 'sample', 'label'].includes(mode)
  const { min: minZ, max: maxZ, across } = tapeSpan(work)
  function point(q: UV): WorldPoint {
    if (section) return wallPoint(q)
    if (mode === 'brush') return bedPoint(q)
    if (mode === 'slide')
      return [tray.east + (loose.east - tray.east) * q.u, 0.068, tray.north + (q.v - 0.5) * 0.16]
    const p = fromLine(work.baseline, minZ + q.u * (maxZ - minZ), (q.v - 0.5) * 0.21)
    return [p.east, 0.091, p.north]
  }
  function read(e: Pointer<SVGPolygonElement>): UV | null {
    const r = ref.current!.getBoundingClientRect()
    const hit = intersect(
      pose,
      { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height },
      aspect,
      section ? 2 : 1,
      section ? sectionZ : mode === 'tape' ? 0.091 : mode === 'slide' ? 0.068 : 0.085,
    )
    if (!hit) return null
    if (section)
      return {
        u: (hit[0] - patch.left) / (patch.right - patch.left),
        v: (patch.top - hit[1]) / patch.depth,
      }
    if (mode === 'tape') {
      const p = onLine(work.baseline, { east: hit[0], north: hit[2] })
      return { u: (p.along - minZ) / (maxZ - minZ), v: 0.5 + p.across / 0.21 }
    }
    if (mode === 'slide') {
      // The sherd straddles the end of the track. A tap anywhere on it means full support.
      const u = (hit[0] - tray.east) / (loose.east - tray.east)
      if (Math.hypot(hit[0] - loose.east, hit[2] - loose.north) <= 0.105) return { u: 1, v: 0.5 }
      if (Math.abs(hit[2] - tray.north) > 0.13) return null
      return { u: clamp(u, 0, 1), v: 0.5 }
    }
    return {
      u: (hit[0] - patch.left) / (patch.right - patch.left),
      v: (hit[2] - patch.front) / (patch.back - patch.front),
    }
  }
  function apply(points: UV[]) {
    const q = points.at(-1)!
    if (mode === 'tape') {
      onSlide(null)
      send({ op: 'foot', foot: minZ + q.u * (maxZ - minZ) })
    } else if (mode === 'slide') {
      onSlide(null)
      send({ op: 'slide', fraction: q.u })
    } else if (mode === 'brush') {
      const cells = sweptCells(points)
      const fresh = cells.filter((c) => c < 32 && !work.cells.includes(c))
      if (send({ op: 'brush', cells }) && fresh.length) onDisturb(Math.min(0.36, fresh.length * 0.065))
    } else if (mode === 'trace') {
      const segment = uncertain ? points : traceSegment(work, points)
      if (!segment.length && points.length > 1) {
        issue('这一笔没有沿着层界。请从一个金点出发，顺着下层砂粒的上缘横向描到另一个金点。')
        return
      }
      send({ op: 'trace', line: { points: segment, uncertain } })
    } else if (mode === 'sample') send({ op: 'sample', point: q, layer })
    else send({ op: 'label', point: q, label })
  }
  function end(cancel = false) {
    const old = stroke.current
    stroke.current = null
    setDraft([])
    if (mode === 'brush') onBrush(null)
    if (!cancel && old?.points.length) apply(old.points)
    else if (mode === 'tape' || mode === 'slide') onSlide(null)
  }
  function screen(q: UV) {
    return project(pose, point(q), aspect)
  }
  const [left, right, top, bottom] = mode === 'slide' ? [-0.7, 1.6, -0.31, 1.31] : [0, 1, 0, 1]
  const corners = [
    { u: left, v: top },
    { u: right, v: top },
    { u: right, v: bottom },
    { u: left, v: bottom },
  ].map(screen)
  if (corners.some((c) => !c)) return null
  function projected(points: UV[]) {
    return points
      .map(screen)
      .filter((q): q is UV => !!q)
      .map(xy)
      .join(' ')
  }
  function tapeGuide(foot: number) {
    const u = (foot - minZ) / (maxZ - minZ)
    const mark = screen({ u, v: 0.5 })
    if (!mark) return null
    const end = u + (foot > 3.9 ? -0.08 : 0.08) / (maxZ - minZ)
    const v = 0.5 + Math.sign(across) * 0.08 / 0.21
    return (
      <g className="nh-tool-guide" aria-hidden="true">
        <g transform={`translate(${xy(mark)}) scale(${1 / aspect} 1)`}>
          <circle r="12" />
        </g>
        {tapeAlignment(work, foot) === 'aligned' && (
          <polyline className="nh-right-angle" points={projected([{ u: end, v: 0.5 }, { u: end, v }, { u, v }])} />
        )}
      </g>
    )
  }
  const pointMark = (q: UV, color: string, key: string) => {
    const t = screen(q)
    return (
      t && (
        <circle
          key={key}
          cx={t.u * 1000}
          cy={t.v * 1000}
          r="4.5"
          fill={color}
          stroke="#3f3621"
          strokeWidth="1.5"
        />
      )
    )
  }
  return (
    <svg ref={ref} className="nh-work-surface" viewBox="0 0 1000 1000" preserveAspectRatio="none">
      <polygon
        points={linePath(corners as UV[])}
        className={'nh-pick ' + mode}
        tabIndex={0}
        role="application"
        aria-label={names[mode]}
        onPointerDown={(e) => {
          if (e.button !== 0 || stroke.current) return
          const q = read(e)
          if (!q || !inUnit(q)) return
          e.preventDefault()
          focusView()
          e.currentTarget.setPointerCapture(e.pointerId)
          startKey.current = null
          stroke.current = { id: e.pointerId, points: [q] }
          setDraft([q])
          if (mode === 'tape') onSlide(tenth(minZ + q.u * (maxZ - minZ)))
        }}
        onPointerMove={(e) => {
          const old = stroke.current
          if (!old || old.id !== e.pointerId) return
          const q = read(e)
          if (!q || !inUnit(q)) {
            end()
            return
          }
          if (old.points.length >= 250) {
            if (mode !== 'trace') return
            old.points = old.points.filter((_, i) => i % 2 === 0)
          }
          old.points.push(q)
          setDraft([...old.points])
          if (mode === 'tape') onSlide(tenth(minZ + q.u * (maxZ - minZ)))
          else if (mode === 'slide') onSlide(q.u)
          else if (mode === 'brush' && pose.silt <= 0.65)
            onBrush(sweptCells(old.points).filter((c) => c < 32))
        }}
        onPointerUp={(e) => {
          if (stroke.current?.id !== e.pointerId) return
          if (mode === 'trace' || mode === 'slide' || mode === 'tape') {
            const q = read(e)
            if (q && inUnit(q)) stroke.current.points.push(q)
          }
          end()
        }}
        onPointerCancel={() => end(true)}
        onLostPointerCapture={() => end()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            startKey.current = null
            setDraft([])
            issue('')
            focusView()
            e.preventDefault()
            return
          }
          let q = keyCursor
          const d = 0.09
          if (e.key === 'ArrowLeft') q = { ...q, u: clamp(q.u - d, 0.01, 0.99) }
          else if (e.key === 'ArrowRight') q = { ...q, u: clamp(q.u + d, 0.01, 0.99) }
          else if (e.key === 'ArrowUp') q = { ...q, v: clamp(q.v - d, 0.01, 0.99) }
          else if (e.key === 'ArrowDown') q = { ...q, v: clamp(q.v + d, 0.01, 0.99) }
          else if (e.key === ' ' || e.key === 'Enter') {
            if (mode === 'trace' && !startKey.current) {
              startKey.current = q
              issue('用方向键移到线段另一端，按回车落笔。')
            } else {
              apply(startKey.current ? [startKey.current, q] : [q])
              startKey.current = null
              setDraft([])
            }
          } else return
          e.preventDefault()
          e.stopPropagation()
          setKeyCursor(q)
          if (startKey.current) setDraft([startKey.current, q])
        }}
      />
      {mode === 'sample' && !behindSection(pose) && sampleBands(work, layer).map((band, i) => (
        <polygon className="nh-sample-band" key={i} points={projected(band)} />
      ))}
      {mode === 'slide' && (
        <g className="nh-tool-guide" aria-hidden="true">
          <polyline points={projected([{ u: work.slide, v: 0.5 }, { u: 0.9, v: 0.5 }])} />
          <polyline points={projected([{ u: 0.68, v: 0.28 }, { u: 0.9, v: 0.5 }, { u: 0.68, v: 0.72 }])} />
        </g>
      )}
      {mode === 'tape' && tapeFoot !== undefined && tapeGuide(tapeFoot)}
      {mode === 'brush' && brushGap !== undefined && (
        <polygon
          className="nh-brush-gap"
          aria-hidden="true"
          points={projected([[0.06, 0.08], [0.94, 0.08], [0.94, 0.92], [0.06, 0.92]].map(([x, y]) => ({
            u: (brushGap % patch.cols + x) / patch.cols,
            v: (Math.floor(brushGap / patch.cols) + y) / patch.rows,
          })))}
        />
      )}
      {section &&
        work.trace.map((l, i) => (
          <polyline
            key={i}
            points={projected(l.points)}
            className={'nh-drawn-line' + (l.uncertain ? ' uncertain' : '')}
          />
        ))}
      {section && work.tubes.map((t, i) => pointMark(t.point, '#edc98c', 'hole' + i))}
      {draft.length > 0 && (
        <polyline
          points={projected(draft)}
          className={'nh-drawn-line' + (mode === 'trace' && uncertain ? ' uncertain' : '')}
        />
      )}
      {markers.map((q, i) => {
        const t = screen(q)
        return t && (
          <g key={i} className="nh-trace-mark" transform={`translate(${xy(t)}) scale(${1 / aspect} 1)`}>
            <circle r="8" />
            <circle r="2" />
          </g>
        )
      })}
      <g className="nh-key-cursor">{pointMark(keyCursor, '#fff5bc', 'key')}</g>
    </svg>
  )
}
