import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  buildSurveyGrid,
  paintSection,
  project,
  surveyPoint,
  type Model,
  type V3,
} from '../excavation/terrain'
import { openScene } from '../excavation/nativeScene'
import { SurveyPanel, surveyMarks as marks } from '../excavation/SurveyPanel'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { pieces } from './catalog'
import type { State } from './journal'
import { usePanelSize } from './usePanelSize'

const surveyStatus = (f: State['finds'][number]) =>
  f.lifted ? 4 : f.record ? 3 : f.exposed === 100 ? 2 : f.exposed > 0 ? 1 : 0
export const surveyPositions = pieces.map((p) =>
  surveyPoint(Number(p.grid[1]) - 1, p.grid.charCodeAt(0) - 65),
)
const axes: { text: string; point: V3 }[] = [
  ...['A', 'B', 'C'].map((text, row) => ({ text, point: surveyPoint(-0.78, row) })),
  ...['1', '2', '3', '4'].map((text, column) => ({ text, point: surveyPoint(column, -0.85) })),
]
let terrain: Model | undefined
type MapProps = { finds: State['finds']; selected: number; select: (id: number) => void }
function Landscape({
  finds,
  selected,
  select,
  angle,
  turn,
  large,
}: MapProps & {
  angle: number
  turn: (angle: number) => void
  large?: boolean
}) {
  const box = useRef<HTMLDivElement>(null),
    web = useRef<HTMLCanvasElement>(null),
    flat = useRef<HTMLCanvasElement>(null)
  const { w, h } = usePanelSize(box)
  const [driver, setDriver] = useState<ReturnType<typeof openScene>>()
  useEffect(() => {
    const el = web.current!
    let scene: ReturnType<typeof openScene> | undefined
    let gl: WebGL2RenderingContext | null = null
    function open() {
      try {
        gl = el.getContext('webgl2', { alpha: true, antialias: true })
        if (gl) {
          scene = openScene(el, gl)
          setDriver(scene)
        }
      } catch {
        setDriver(undefined)
      }
    }
    const lost = (e: Event) => {
      e.preventDefault()
      setDriver(undefined)
    }
    el.addEventListener('webglcontextlost', lost)
    el.addEventListener('webglcontextrestored', open)
    open()
    return () => {
      el.removeEventListener('webglcontextlost', lost)
      el.removeEventListener('webglcontextrestored', open)
      scene?.dispose()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])
  useLayoutEffect(() => {
    if (w < 2 || h < 2) return
    terrain ??= buildSurveyGrid()
    if (driver) {
      driver.render(terrain, w, h, angle)
      return
    }
    const el = flat.current!,
      ctx = el.getContext('2d')!,
      density = Math.min(devicePixelRatio, 1.5)
    el.width = Math.round(w * density)
    el.height = Math.round(h * density)
    ctx.setTransform(density, 0, 0, density, 0, 0)
    paintSection(ctx, terrain, w, h, angle)
  }, [driver, w, h, angle])
  const origin = useRef({ x: 0, angle: 0 })
  const drag = useSurfaceDrag<HTMLDivElement>(
    (e) => {
      if ((e.target as Element).closest('button')) return false
      origin.current = { x: e.clientX, angle }
      return true
    },
    (e) => turn(origin.current.angle + (e.clientX - origin.current.x) * 0.009),
    () => {},
  )
  function at(p: V3, lift: number) {
    const q = project([p[0], p[1] + lift, p[2]], w, h, angle)
    return { left: q.x, top: q.y }
  }
  return (
    <div
      className={'mj-landscape' + (large ? ' large' : '')}
      ref={box}
      {...drag}
      role="group"
      aria-label={large ? '放大的立体探方' : '立体布方记录'}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          turn(angle + (e.key === 'ArrowRight' ? 0.18 : -0.18))
        }
      }}
    >
      <canvas aria-hidden="true" ref={flat} hidden={!!driver} />
      <canvas aria-hidden="true" ref={web} hidden={!driver} />
      {axes.map((axis) => (
        <span key={axis.text} className="mj-map-axis" style={at(axis.point, 0.19)}>
          {axis.text}
        </span>
      ))}
      {pieces.map((p, i) => {
        const status = surveyStatus(finds[i])
        const label = '探点 ' + p.grid + ' ' + p.id
        return (
          <button
            key={p.id}
            className="mj-map-pin"
            data-status={status}
            aria-pressed={selected === i}
            aria-label={label}
            aria-description={marks[status][1]}
            title={label + ' · ' + marks[status][1]}
            style={at(surveyPositions[i], 0.13)}
            onClick={() => select(i)}
          >
            {marks[status][0]}
            {(large || selected === i) && <small>{p.grid}</small>}
          </button>
        )
      })}
    </div>
  )
}
export function SurveyMap(props: MapProps & { angle: number; turn: (value: number) => void }) {
  return (
    <SurveyPanel
      title="半山探方全景"
      count={props.finds.filter((f) => f.lifted).length}
      total={pieces.length}
      grid={pieces[props.selected].grid}
      status={surveyStatus(props.finds[props.selected])}
      renderMap={(large, close) => (
        <Landscape
          {...props}
          large={large}
          select={(i) => {
            props.select(i)
            close()
          }}
        />
      )}
    />
  )
}
