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
import { allPieces, fieldView, vessel } from './vessel'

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
export function Inspection({ id, children }: { id?: number; children?: ReactNode }) {
  const base =
    id === undefined
      ? { center: [0, 0, 0] as [number, number, number], yaw: 0.15, pitch: 0.13, scale: 0.403 }
      : fieldView(id)
  const [angles, setAngles] = useState([base.yaw, base.pitch]),
    [marked, setMarked] = useState(false)
  const orbit = (dx: number, dy: number) =>
    setAngles(([a, b]) => [a + dx * 0.009, Math.max(-1.5, Math.min(1.5, b + dy * 0.008))])
  const frame: Frame = {
    camera: { ...base, yaw: angles[0], pitch: angles[1] },
    parts: [{ ids: id === undefined ? allPieces : [id] }],
    lines: marked ? vessel().seams : [],
  }
  return (
    <div className="mj-inspection">
      <div className="mj-studio">
        <ModelCanvas
          frame={frame}
          label={id === undefined ? '可旋转的复原彩陶壶' : '可旋转的出土陶片'}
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
        {id === undefined && (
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
