import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  type ReactNode,
} from 'react'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { makeRenderer, paintedAtlas, type Frame } from './render'
import { allPieces, centroid, fieldView, vessel, type Vec3 } from './vessel'
import { identity } from './table'

type DragMode = {
  start?: (e: PointerEvent<HTMLCanvasElement>) => boolean | void
  secondary?: boolean
  move: (dx: number, dy: number) => void
  end?: (inside: boolean) => void
}
export function ModelCanvas({
  frame,
  label,
  drag,
  keys,
  canvasRef,
}: {
  frame: Frame
  label: string
  drag?: DragMode
  keys?: (e: KeyboardEvent<HTMLCanvasElement>) => void
  canvasRef?: RefObject<HTMLCanvasElement | null>
}) {
  const own = useRef<HTMLCanvasElement>(null),
    ref = canvasRef ?? own,
    render = useRef<() => void>(() => {}),
    current = useRef(frame)
  const [error, setError] = useState('')
  current.current = frame
  useEffect(() => {
    const canvas = ref.current!
    let live = true,
      renderer: ReturnType<typeof makeRenderer> | undefined,
      observer: ResizeObserver | undefined
    paintedAtlas()
      .then((atlas) => {
        if (!live) return
        renderer = makeRenderer(canvas, atlas)
        const draw = () => {
          if (!canvas.clientWidth || !canvas.clientHeight) return
          const density = Math.min(window.devicePixelRatio || 1, renderer?.mode === 'software' ? 1 : 1.6)
          const w = Math.round(canvas.clientWidth * density),
            h = Math.round(canvas.clientHeight * density)
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w
            canvas.height = h
          }
          renderer?.draw(current.current)
        }
        canvas.dataset.renderer = renderer.mode
        render.current = draw
        draw()
        observer = new ResizeObserver(draw)
        observer.observe(canvas)
      })
      .catch(() => {
        if (live) setError('模型材质读取失败，请刷新页面重试。')
      })
    return () => {
      live = false
      observer?.disconnect()
      render.current = () => {}
      renderer?.dispose()
    }
  }, [])
  useEffect(() => {
    render.current()
  }, [frame])
  const last = useRef([0, 0])
  const pointer = useSurfaceDrag<HTMLCanvasElement>(
    (e) => {
      if (!drag) return false
      last.current = [e.clientX, e.clientY]
      e.currentTarget.focus({ preventScroll: true })
      return drag.start?.(e) !== false
    },
    (e) => {
      drag?.move(e.clientX - last.current[0], e.clientY - last.current[1])
      last.current = [e.clientX, e.clientY]
    },
    (inside) => drag?.end?.(inside),
    undefined,
    drag?.secondary ? 3 : 1,
  )
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <canvas
        ref={ref}
        className="mj-model"
        tabIndex={0}
        aria-label={label}
        {...pointer}
        onKeyDown={keys}
        onContextMenu={drag?.secondary ? (e) => e.preventDefault() : undefined}
      />
    </>
  )
}
export function Inspection({ id, pair, children }: {
  id?: number
  pair?: { a: number; b: number }
  children?: ReactNode
}) {
  const ids = pair ? [pair.a, pair.b] : id === undefined ? allPieces : [id]
  const center = centroid(ids)
  const base = pair
    ? { center, yaw: -Math.atan2(center[0], center[2]), pitch: -0.15, scale: 0.365 }
    : id === undefined
      ? { center: [0, 0, 0] as [number, number, number], yaw: 0.15, pitch: 0.13, scale: 0.403 }
      : fieldView(id)
  const [angles, setAngles] = useState([base.yaw, base.pitch]),
    [marked, setMarked] = useState(false),
    [apart, setApart] = useState(true)
  const orbit = (dx: number, dy: number) =>
    setAngles(([a, b]) => [a + dx * 0.009, Math.max(-1.5, Math.min(1.5, b + dy * 0.008))])
  const frame: Frame = {
    camera: { ...base, yaw: angles[0], pitch: angles[1] },
    parts: pair && apart ? ids.map((index) => {
      const offset = vessel().meshes[index].center.map((v, i) => (v - center[i]) * 0.24) as Vec3
      return { ids: [index], pose: { ...identity, offset } }
    }) : [{ ids }],
    lines: marked ? vessel().seams : [],
  }
  return (
    <div className="mj-inspection">
      <div className="mj-studio">
        <ModelCanvas
          frame={frame}
          label={pair ? '可旋转的两片陶片' : id === undefined ? '可旋转的复原彩陶壶' : '可旋转的出土陶片'}
          drag={{ move: orbit }}
          keys={(e) => {
            const step: Record<string, [number, number]> = {
              ArrowLeft: [-12, 0],
              ArrowRight: [12, 0],
              ArrowUp: [0, -12],
              ArrowDown: [0, 12],
            }
            if (step[e.key]) {
              e.preventDefault()
              orbit(...step[e.key])
            }
          }}
        />
        <div className="mj-stage-label">拖动绕看 · 方向键微调</div>
      </div>
      <div className="mj-controls">
        <button onClick={() => setAngles(([a, b]) => [a + Math.PI, b])}>翻转观察</button>
        {pair && (
          <button onClick={() => setApart((v) => !v)}>{apart ? '合拢对照' : '分开观察'}</button>
        )}
        {id === undefined && !pair && (
          <button aria-pressed={marked} onClick={() => setMarked((v) => !v)}>
            {marked ? '隐藏接缝' : '显示接缝'}
          </button>
        )}
        <button onClick={() => setAngles([base.yaw, base.pitch])}>复位视角</button>
      </div>
      {children}
    </div>
  )
}
