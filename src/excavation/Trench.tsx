import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { layerNames, layers, type CaseData, type Layer, type Specimen } from '../case'
import { BRUSH_STEPS, type Find, type Result } from '../investigation'
import { Icon } from '../icons'
import { levelY, paintSection, project, type V3 } from './terrain'
import { useTrenchModel } from './useTrenchModel'
import { Button } from '../ui'
import type { openScene } from './nativeScene'
import { surveyMarks } from './SurveyPanel'

type Driver = ReturnType<typeof openScene>
export const findStatus = (f: Find) =>
  f.taken ? 4 : f.record ? 3 : f.progress === BRUSH_STEPS ? 2 : f.depth || f.progress ? 1 : 0
export const trenchPoint = (s: Specimen): V3 => [s.spot.x, levelY(s.spot.layer) + 0.08, s.spot.z]
type Props = {
  data: CaseData
  result: Result
  selected: Specimen
  select: (s: Specimen) => void
  onLayer: (layer: Layer) => void
  angle: number
  turn: (angle: number) => void
  large: boolean
  onPhoto: (image?: string) => void
  photoDisabled: boolean
}
export function Trench({
  data,
  result,
  selected,
  select,
  onLayer,
  angle,
  turn,
  large,
  onPhoto,
  photoDisabled,
}: Props) {
  const [previewLayer, setPreviewLayer] = useState(selected.spot.layer)
  const layer = large ? previewLayer : selected.spot.layer
  const model = useTrenchModel(data, result, layer)
  const capture = useRef<(() => string) | null>(null)
  const find = result.finds[selected.id]
  const box = useRef<HTMLDivElement>(null),
    section = useRef<HTMLCanvasElement>(null),
    web = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [flat, setFlat] = useState(() => new URLSearchParams(location.search).get('view') === 'section')
  const [driver, setDriver] = useState<Driver | null>(null)
  const orbit = useRef<{ x: number; angle: number } | null>(null)
  const orbitDrag = useSurfaceDrag<HTMLDivElement>(
    (e) => {
      orbit.current = { x: e.clientX, angle }
      return true
    },
    (e) => {
      if (orbit.current) turn(orbit.current.angle + (e.clientX - orbit.current.x) * 0.009)
    },
    () => {
      orbit.current = null
    },
    (hit) => !hit.closest('button'),
  )
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const resize = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (w && h) setSize((old) => (old.w === w && old.h === h ? old : { w, h }))
    }
    const obs = new ResizeObserver(resize)
    resize()
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  useEffect(() => {
    const canvas = web.current
    if (flat || !canvas) return
    let live = true,
      scene: Driver | undefined,
      gl: WebGL2RenderingContext | null = null
    const lost = (e: Event) => {
      e.preventDefault()
      setDriver(null)
      setFlat(true)
    }
    canvas.addEventListener('webglcontextlost', lost)
    async function setup(el: HTMLCanvasElement) {
      try {
        gl = el.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: true })
        if (!gl) return
        const mod = await import('@field-renderer').catch(() => import('./nativeScene'))
        if (!live) return
        scene = mod.openScene(el, gl)
        setDriver(scene)
      } catch {
        if (live) setDriver(null)
      }
    }
    void setup(canvas)
    return () => {
      live = false
      canvas.removeEventListener('webglcontextlost', lost)
      scene?.dispose()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [flat])
  useLayoutEffect(() => {
    const c = section.current,
      ctx = c?.getContext('2d')
    if (!c || !ctx || size.w < 2 || size.h < 2) return
    const { w, h } = size,
      pixel = Math.min(devicePixelRatio, 1.6)
    c.width = Math.round(w * pixel)
    c.height = Math.round(h * pixel)
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
    if (driver && !flat) driver.render(model, w, h, angle)
    else paintSection(ctx, model, w, h, angle)
    if (!large || layer !== selected.spot.layer) return
    capture.current = () => {
      const photo = document.createElement('canvas'),
        width = 640,
        height = Math.round((width * h) / w)
      photo.width = width
      photo.height = height
      const snapshot = photo.getContext('2d')!
      snapshot.fillStyle = '#d5cdaf'
      snapshot.fillRect(0, 0, width, height)
      snapshot.drawImage(driver && !flat && web.current ? web.current : c, 0, 0, width, height)
      const pt = project([selected.spot.x, levelY(layer) + 0.08, selected.spot.z], width, height, angle)
      snapshot.strokeStyle = '#f8e9bc'
      snapshot.lineWidth = 2
      snapshot.beginPath()
      snapshot.arc(pt.x, pt.y, 13, 0, Math.PI * 2)
      snapshot.stroke()
      snapshot.font = '15px sans-serif'
      snapshot.fillStyle = '#302b22'
      snapshot.fillText('H690  /  ' + selected.id + '  /  ' + selected.spot.grid, 15, height - 13)
      return photo.toDataURL('image/jpeg', 0.72)
    }
    return () => {
      capture.current = null
    }
  }, [size, model, driver, flat, angle, large, layer, selected])
  const visible = data.specimens.filter((s) => s.spot.layer === layer)
  return (
    <>
      <div className="layer-tabs field-map-layers" aria-label="模拟土层">
        {layers.map((n) => (
          <button
            key={n}
            aria-pressed={layer === n}
            title={layerNames[n - 1]}
            onClick={() => {
              if (large) setPreviewLayer(n)
              else if (n !== layer) onLayer(n)
            }}
          >
            第 {n} 层
          </button>
        ))}
      </div>
      <div
        className={large ? 'trench' : 'trench-mini'}
        ref={box}
        role="group"
        tabIndex={0}
        aria-label={large ? '放大的立体探方' : '立体布方记录'}
        {...orbitDrag}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            turn(angle + (e.key === 'ArrowRight' ? 0.18 : -0.18))
          }
        }}
      >
        <div className="trench-shadow" />
        <canvas
          className="terrain-canvas"
          ref={section}
          aria-hidden="true"
          style={{ visibility: driver && !flat ? 'hidden' : 'visible' }}
        />
        {!flat && (
          <canvas
            className="terrain-canvas"
            ref={web}
            aria-hidden="true"
            style={{ visibility: driver ? 'visible' : 'hidden' }}
          />
        )}
        {large && (
          <>
            <div className="scene-tag">
              <span className="live-dot" />
              {driver && !flat ? '三维探方' : '剖面视图'}
            </div>
            <div className="scene-controls">
              <button aria-label="向左旋转探方" onClick={() => turn(angle - Math.PI / 4)}>
                ↶
              </button>
              <button aria-label="向右旋转探方" onClick={() => turn(angle + Math.PI / 4)}>
                ↷
              </button>
              <button
                aria-label={flat ? '尝试三维视图' : '切换剖面视图'}
                onClick={() => {
                  setDriver(null)
                  setFlat(!flat)
                }}
              >
                <Icon name="layers" size={16} />
              </button>
            </div>
          </>
        )}
        {visible.map((s) => {
          const f = result.finds[s.id],
            active = s.id === selected.id
          const p = project(trenchPoint(s), size.w, size.h, angle)
          const [mark, label] = surveyMarks[findStatus(f)]
          return (
            <button
              key={s.id}
              className={
                'spot ' +
                (active ? 'selected ' : '') +
                (f.taken ? 'taken' : f.progress === BRUSH_STEPS ? 'exposed' : '')
              }
              style={{ left: p.x, top: p.y }}
              aria-label={'探点 ' + s.spot.grid + ' ' + s.id}
              aria-description={label}
              aria-pressed={active}
              title={s.spot.grid + ' · ' + s.id + ' · ' + label}
              data-testid={(large ? 'spot-' : 'survey-') + s.id}
              onClick={() => select(s)}
            >
              <span>{mark}</span>
              <small>{s.spot.grid}</small>
            </button>
          )
        })}
        {large && (
          <>
            <div className="scale-bar">
              <i />
              教学比例尺
            </div>
            <span className="scene-foot">H690 / 教学重建</span>
          </>
        )}
      </div>
      {large && layer === selected.spot.layer && find.progress === BRUSH_STEPS && !find.taken && (
        <Button
          kind="secondary"
          icon="camera"
          disabled={photoDisabled || !!find.photo}
          onClick={() => onPhoto(capture.current?.())}
        >
          {find.photo ? '现场已拍照' : '拍摄探方全景'}
        </Button>
      )}
    </>
  )
}
