import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointer,
} from 'react'
import { Icon } from '../icons'
import { usePanelSize } from '../majiayao/usePanelSize'
import { specimenMesh, type Mesh, type V3 } from './siteMesh'
import { meshBounds, portableMesh } from './specimenGeometry'
import { screenPoint, siteRenderer } from './siteRenderer'
import { pickSpecimen } from './specimenPick'
import { guideFor, type Specimen } from './specimens'
import type { FindKind } from './landscape'

const initialPose = { yaw: -0.41, pitch: 0.57, zoom: 1 }
const limit = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(value, hi))
const icons = new Map<FindKind, HTMLCanvasElement>()
export function SpecimenThumbnail({ kind }: { kind: FindKind }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    let stamp = icons.get(kind)
    if (!stamp) {
      const mesh: Mesh = kind === 'grain' ? [] : portableMesh(kind, true)
      if (kind === 'grain') specimenMesh(mesh, kind, 0, 0, 0, 1)
      stamp = document.createElement('canvas')
      const painter = siteRenderer(stamp, true, true)
      const { min, max } = meshBounds(mesh)
      painter.draw([mesh], { x: 0, y: (min[1] + max[1]) / 2, z: 0, ...initialPose, scale: 24, w: 74, h: 64 })
      painter.dispose()
      icons.set(kind, stamp)
    }
    ref.current!.getContext('2d')?.drawImage(stamp, 0, 0, 74, 64)
  }, [kind])
  return <canvas className="specimen-thumb" width={74} height={64} ref={ref} aria-hidden="true" />
}
function Cell({
  item,
  pose,
  span,
  paired,
  marking,
  mark,
  onMark,
}: {
  item: Specimen
  pose: typeof initialPose
  span: number
  paired: boolean
  marking?: boolean
  mark?: V3 | null
  onMark?: (p?: V3) => void
}) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const size = usePanelSize(host),
    painter = useRef<ReturnType<typeof siteRenderer> | null>(null)
  const [fallback, setFallback] = useState(false),
    [mode, setMode] = useState('')
  const [cursor, setCursor] = useState<[number, number]>([0.5, 0.5])
  useEffect(() => {
    if (marking) {
      setCursor([0.5, 0.5])
      canvas.current?.focus({ preventScroll: true })
    }
  }, [marking])
  const mesh = useMemo(() => portableMesh(item.feature.key), [item.feature.key])
  const { min, max } = useMemo(() => meshBounds(mesh), [mesh])
  const unit = (item.record?.acrossCm ?? 2) / 2
  const pixelsPerUnit = (Math.min(size.w * 0.78, size.h * 0.72) / span) * pose.zoom
  const scale = pixelsPerUnit * unit,
    bar = span > 16 ? 5 : span > 6 ? 2 : 1
  const camera = useMemo(
    () => ({ ...size, ...pose, x: 0, y: (min[1] + max[1]) / 2, z: 0, scale }),
    [size, pose, min, max, scale],
  )
  const pin = useMemo(() => {
    if (!mark) return
    const pos = screenPoint(mark, camera)
    const hit = pickSpecimen(mesh, camera, pos[0], pos[1])
    return hit.depth - pos[2] < 0.025 ? pos : undefined
  }, [mesh, camera, mark])
  useLayoutEffect(() => {
    const el = canvas.current!
    const lost = (e: Event) => {
      e.preventDefault()
      setFallback(true)
    }
    el.addEventListener('webglcontextlost', lost)
    const scene = siteRenderer(el, fallback, true)
    painter.current = scene
    setMode(scene.mode)
    return () => {
      el.removeEventListener('webglcontextlost', lost)
      scene.dispose()
    }
  }, [fallback])
  useLayoutEffect(() => {
    painter.current?.draw([mesh], camera)
  }, [camera, mesh, mode, fallback])
  return (
    <div ref={host} className="specimen-cell" data-renderer={mode}>
      {paired && (
        <div className="specimen-cell-name">
          {item.locus.id} · {item.feature.title}
          <small>{item.record?.size}</small>
        </div>
      )}
      <i
        aria-hidden="true"
        className="specimen-shadow"
        style={{
          width: scale * 1.65,
          height: Math.max(6, scale * 0.19),
          top:
            'calc(50% + ' +
            scale *
              ((max[1] - min[1]) * 0.48 * Math.cos(pose.pitch) + 0.32 * Math.max(0, Math.sin(pose.pitch))) +
            'px)',
          opacity: pose.pitch < 0 ? 0 : Math.max(0.12, 0.46 - 0.18 * pose.pitch),
        }}
      />
      <canvas
        ref={canvas}
        key={String(fallback)}
        tabIndex={marking ? 0 : undefined}
        aria-label={'可旋转的' + item.feature.title + '教学模型'}
        onKeyDown={(e) => {
          if (!marking) return
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            e.stopPropagation()
            setCursor(([x, y]) => [
              limit(x + (e.key === 'ArrowRight' ? 0.025 : e.key === 'ArrowLeft' ? -0.025 : 0), 0, 1),
              limit(y + (e.key === 'ArrowDown' ? 0.025 : e.key === 'ArrowUp' ? -0.025 : 0), 0, 1),
            ])
          } else if (e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            onMark?.(pickSpecimen(mesh, camera, cursor[0] * size.w, cursor[1] * size.h).point)
          }
        }}
        onClick={(e) => {
          if (!marking) return
          const r = e.currentTarget.getBoundingClientRect()
          onMark?.(pickSpecimen(mesh, camera, e.clientX - r.left, e.clientY - r.top).point)
        }}
      />
      {pin && (
        <span className="specimen-pin" aria-label="我标出的观察部位" style={{ left: pin[0], top: pin[1] }} />
      )}
      {marking && (
        <span
          className="keyboard-sight"
          aria-hidden="true"
          style={{ left: cursor[0] * 100 + '%', top: cursor[1] * 100 + '%' }}
        >
          ＋
        </span>
      )}
      {item.record?.acrossCm && (
        <div className="specimen-ruler" aria-label={bar + ' 厘米比例尺'}>
          <i style={{ width: bar * pixelsPerUnit }} />
          {bar} cm
        </div>
      )}
    </div>
  )
}
export function SpecimenViewer({
  item,
  other,
  mark,
  onMark,
}: {
  item: Specimen
  other?: Specimen
  mark?: V3 | null
  onMark?: (p: V3 | null) => void
}) {
  const guide = guideFor(item.feature.key)
  const [pose, setPose] = useState(initialPose),
    [view, setView] = useState('自由观察')
  const [marking, setMarking] = useState(false),
    [hint, setHint] = useState('')
  const area = useRef<HTMLDivElement>(null),
    pointers = useRef(new Map<number, [number, number]>())
  const items = other ? [item, other] : [item]
  const span = Math.max(...items.map((it) => Math.max(it.record?.acrossCm ?? 2, it.record?.heightCm ?? 0)))
  const zoom = (factor: number) => setPose((p) => ({ ...p, zoom: limit(p.zoom * factor, 0.55, 2.6) }))
  useEffect(() => {
    const el = area.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom(Math.exp(-limit(e.deltaY, -300, 300) * 0.0018))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const orient = (yaw: number, pitch: number, label: string) => {
    setView(label)
    setPose((p) => ({ ...p, yaw, pitch }))
  }
  function move(e: ReactPointer<HTMLDivElement>) {
    const points = pointers.current,
      old = points.get(e.pointerId)
    if (!old) return
    const next: [number, number] = [e.clientX, e.clientY]
    points.set(e.pointerId, next)
    if (points.size === 2) {
      const partner = [...points].find(([id]) => id !== e.pointerId)![1]
      const d = Math.hypot(old[0] - partner[0], old[1] - partner[1])
      if (d > 3) zoom(Math.hypot(next[0] - partner[0], next[1] - partner[1]) / d)
    } else if (points.size === 1) {
      setView('自由观察')
      setPose((p) => ({
        ...p,
        yaw: p.yaw + (next[0] - old[0]) * 0.011,
        pitch: limit(p.pitch + (next[1] - old[1]) * 0.011, -1.54, 1.54),
      }))
    }
  }
  return (
    <div className="specimen-viewer">
      <div
        className={'specimen-bench' + (other ? ' paired' : '') + (marking && !other ? ' marking' : '')}
        ref={area}
        tabIndex={0}
        role="group"
        aria-label={other ? '同尺度文物对照台' : '可旋转的文物观察台'}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          area.current?.focus({ preventScroll: true })
          if (marking && !other) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId, [e.clientX, e.clientY])
        }}
        onPointerMove={move}
        onPointerUp={(e) => pointers.current.delete(e.pointerId)}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setMarking(false)
            setHint('')
            return
          }
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            orient(
              pose.yaw + (e.key === 'ArrowLeft' ? -0.22 : e.key === 'ArrowRight' ? 0.22 : 0),
              limit(
                pose.pitch + (e.key === 'ArrowUp' ? 0.22 : e.key === 'ArrowDown' ? -0.22 : 0),
                -1.54,
                1.54,
              ),
              '自由观察',
            )
          } else if (['+', '=', '-', 'Home'].includes(e.key)) {
            e.preventDefault()
            if (e.key === 'Home') {
              setPose(initialPose)
              setView('自由观察')
            } else zoom(e.key === '-' ? 1 / 1.2 : 1.2)
          }
        }}
      >
        {items.map((it, i) => (
          <Cell
            key={it.id}
            item={it}
            pose={pose}
            span={span}
            paired={!!other}
            mark={i === 0 ? mark : undefined}
            marking={marking && !other}
            onMark={(p) => {
              if (p) {
                onMark?.(p)
                setMarking(false)
                setHint('已标出部位，写下所见后保存。')
              } else setHint('这里是空处，请点在器物表面。')
            }}
          />
        ))}
      </div>
      <div className="specimen-controls">
        <div role="group" aria-label="选择观察角度">
          <button
            aria-pressed={view === guide.face}
            onClick={() => orient(-0.16, item.feature.key === 'sinker' ? 0.32 : 1.43, guide.face)}
          >
            {guide.face}
          </button>
          <button
            aria-pressed={view === guide.edge}
            onClick={() =>
              orient(
                item.feature.key === 'stand' ? 0 : -0.26,
                item.feature.key === 'stand' ? 0.035 : 0.16,
                guide.edge,
              )
            }
          >
            {guide.edge}
          </button>
          <button
            aria-pressed={view === guide.back}
            onClick={() =>
              orient(pose.yaw, pose.pitch < 0 ? 0.94 : -1.29, pose.pitch < 0 ? '自由观察' : guide.back)
            }
            aria-label="翻看另一面"
          >
            {guide.back}
          </button>
        </div>
        <div role="group" aria-label="模型缩放与复位">
          <button aria-label="缩小器物" onClick={() => zoom(1 / 1.2)}>
            −
          </button>
          <button aria-label="放大器物" onClick={() => zoom(1.2)}>
            ＋
          </button>
          <button
            aria-label="恢复观察角度"
            onClick={() => {
              setPose(initialPose)
              setView('自由观察')
            }}
          >
            <Icon name="rotate" size={16} />
          </button>
        </div>
      </div>
      {onMark && !other && (
        <div className="specimen-mark-tools">
          <button
            aria-pressed={marking}
            onClick={() => {
              setMarking(!marking)
              setHint(marking ? '' : '点击器物表面，或用方向键移动准星，回车落点。')
            }}
          >
            <Icon name="pin" size={15} />
            {marking ? '取消选点' : mark ? '重新标记部位' : '在模型上标一处'}
          </button>
          {mark && (
            <button
              onClick={() => {
                onMark(null)
                setMarking(false)
                setHint('保存观察后将移除标记。')
              }}
            >
              移除标记
            </button>
          )}
          {hint && <span role="status">{hint}</span>}
        </div>
      )}
    </div>
  )
}
