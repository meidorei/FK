import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePanelSize } from '../majiayao/usePanelSize'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { catalog, type Survey } from './record'
import { composition, floorPoint, marginTurns, type P, type Scale } from './geometry'
import { cameraFor, createScene, project } from './scene'

type Props = {
  scale: Scale
  jar: number
  restoration?: number
  survey?: Survey
  selectJar?: (n: number) => void
  openJar?: (n: number) => void
  openGrain?: () => void
  markMargin?: (n: number, turn: number) => void
  cover?: boolean
}
export function Exhibit({
  scale,
  jar,
  restoration = 0,
  survey,
  selectJar,
  openJar,
  openGrain,
  markMargin,
  cover = false,
}: Props) {
  const ref = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createScene> | null>(null),
    drag = useRef([0, 0])
  const press = useRef<[number, number] | null>(null)
  const size = usePanelSize(ref)
  const [angle, setAngle] = useState({ yaw: -0.48, tilt: 0, zoom: 1 }),
    [loaded, setLoaded] = useState(''),
    [error, setError] = useState('')
  const cam = cameraFor(
    scale,
    size.w / size.h,
    restoration,
    angle.yaw,
    angle.tilt,
    angle.zoom,
    catalog.jars[jar].size,
  )
  useEffect(() => {
    try {
      renderer.current = createScene(canvas.current!)
      setLoaded(renderer.current.mode)
    } catch (e) {
      setError(String(e))
    }
    return () => {
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [])
  useLayoutEffect(() => {
    if (!renderer.current || !canvas.current) return
    const d =
      renderer.current.mode === 'software' ? Math.min(1, 860 / size.w) : Math.min(1.6, devicePixelRatio)
    const w = Math.max(1, Math.round(size.w * d)),
      h = Math.max(1, Math.round(size.h * d))
    if (canvas.current.width !== w || canvas.current.height !== h) {
      canvas.current.width = w
      canvas.current.height = h
    }
    renderer.current.draw(composition(scale, jar, restoration), cam)
  }, [size, angle, restoration, jar, scale, loaded])
  useEffect(() => {
    const el = ref.current!
    const wheel = (e: WheelEvent) => {
      if (!el.contains(document.activeElement)) return
      e.preventDefault()
      setAngle((v) => ({
        ...v,
        zoom: Math.max(0.7, Math.min(1.8, v.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))),
      }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const handlers = useSurfaceDrag<HTMLDivElement>(
    (e) => {
      e.currentTarget.focus({ preventScroll: true })
      drag.current = [e.clientX, e.clientY]
      press.current = [e.clientX, e.clientY]
      return true
    },
    (e) => {
      const dx = e.clientX - drag.current[0],
        dy = e.clientY - drag.current[1]
      drag.current = [e.clientX, e.clientY]
      if (press.current && Math.hypot(e.clientX - press.current[0], e.clientY - press.current[1]) > 4)
        press.current = null
      setAngle((v) => ({
        ...v,
        yaw: v.yaw + dx * 0.009,
        tilt: Math.max(-0.9, Math.min(0.85, v.tilt + dy * 0.008)),
      }))
    },
    (inside) => {
      const start = press.current
      press.current = null
      if (!inside || !start || !ref.current || !survey || restoration >= 0.42) return
      const r = ref.current.getBoundingClientRect(),
        x = start[0] - r.left,
        y = start[1] - r.top
      const dist = (p: P) => {
        const q = project(p, cam, size.w, size.h)
        return Math.hypot(q[0] - x, q[1] - y)
      }
      // Several vessel deposits lie beside the cut. Pick a visible vessel before the nearby edge.
      const hits = catalog.jars
        .map((j, i) => {
          const centre: P = [j.x, j.size * 0.37, j.z]
          const position = project(centre, cam, size.w, size.h)
          return {
            i,
            distance: Math.hypot(position[0] - x, position[1] - y),
            depth: position[2],
            radius: Math.max(12, (size.h / cam.span) * 0.3 * j.size),
          }
        })
        .filter((hit) => hit.distance < hit.radius)
        .sort((a, b) => b.depth - a.depth)
      if (hits.length) {
        selectJar?.(hits[0].i)
        openJar?.(hits[0].i)
        return
      }
      let closest = Infinity,
        turn = 0
      for (let k = 0; k < 144; k++) {
        const d = dist(floorPoint(k / 144))
        if (d < closest) {
          closest = d
          turn = k / 144
        }
      }
      if (closest < 15) {
        const delta = (t: number) => Math.min(Math.abs(t - turn), 1 - Math.abs(t - turn))
        const sector = marginTurns.reduce((b, t, i) => (delta(t) < delta(marginTurns[b]) ? i : b), 0)
        markMargin?.(sector, turn)
        return
      }
    },
    (el) => !el.closest('button'),
  )
  function pin(p: P) {
    const pos = project(p, cam, size.w, size.h)
    return { left: pos[0], top: pos[1] }
  }
  const name = scale === 'room' ? 'F3 房址' : scale === 'jar' ? catalog.jars[jar].label : '炭化稻米形态参照'
  return (
    <div
      ref={ref}
      {...handlers}
      className={'dz-exhibit ' + (cover ? 'dz-cover-scene ' : '') + 'dz-' + scale}
      tabIndex={0}
      aria-label={name + '三维观察台'}
      data-renderer={loaded}
      onKeyDown={(e) => {
        const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
          dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
        if (dx || dy) {
          e.preventDefault()
          setAngle((v) => ({
            ...v,
            yaw: v.yaw + dx * 0.12,
            tilt: Math.max(-0.9, Math.min(0.85, v.tilt + dy * 0.1)),
          }))
        }
      }}
    >
      <canvas ref={canvas} aria-label={name + '三维教学模型'} />
      <div className="dz-scene-id">
        <span />
        {scale === 'room'
          ? 'F3 · 发掘图定位'
          : scale === 'jar'
            ? '器物观察 · 教学模型'
            : '谷物形态 · 教学放大'}
      </div>
      {error && <p role="alert">{error}</p>}
      {scale === 'room' && survey && restoration < 0.42 && (
        <>
          <svg className="dz-trace" viewBox={'0 0 ' + size.w + ' ' + size.h} aria-hidden="true">
            {marginTurns.map((_, i) => {
              const next = (i + 1) % 4
              if (!survey.planMargins?.includes(i) || !survey.planMargins.includes(next)) return null
              const a = survey.planTurns?.[i] ?? marginTurns[i],
                b = survey.planTurns?.[next] ?? marginTurns[next]
              const path = Array.from({ length: 25 }, (_, k) =>
                project(floorPoint(a + (((b - a + 1) % 1) * k) / 24), cam, size.w, size.h)
                  .slice(0, 2)
                  .join(','),
              ).join(' ')
              return <polyline key={i} points={path} />
            })}
          </svg>
          {marginTurns.map((t, i) => (
            <button
              key={'m' + i}
              style={pin(floorPoint(survey.planTurns?.[i] ?? t))}
              className={'dz-margin ' + (survey.planMargins?.includes(i) ? 'done' : '')}
              aria-label={'标记房址边界 ' + (i + 1)}
              aria-pressed={survey.planMargins?.includes(i) ?? false}
              onClick={() => markMargin?.(i, t)}
            >
              {survey.planMargins?.includes(i) ? '✓' : '＋'}
            </button>
          ))}
          {catalog.jars.map((j, i) => (
            <button
              key={j.label}
              style={pin([j.x, j.size * 0.74 + 0.04, j.z])}
              className={
                'dz-jar-pin ' +
                (jar === i ? 'active ' : '') +
                (survey.jarMarks?.[i] === j.planMark ? 'done' : '')
              }
              aria-label={'选择' + j.label}
              aria-pressed={i === jar}
              onClick={() => selectJar?.(i)}
            >
              {String(i + 1).padStart(2, '0')}
            </button>
          ))}
        </>
      )}
      {scale === 'jar' && openGrain && (
        <button
          className="dz-sample-lens"
          style={pin([0, 0.41 * catalog.jars[jar].size, 0])}
          onClick={openGrain}
          aria-label="从罐口观察谷粒"
        >
          ＋
        </button>
      )}
      <div className="dz-scene-foot">
        {scale === 'grain' && (
          <span className="dz-grain-scale" aria-label="谷粒中心平面 1 毫米比例尺">
            <i aria-hidden="true" style={{ width: size.h / cam.span }} />1 mm
          </span>
        )}
        <span>
          {scale === 'room'
            ? restoration > 0.1
              ? '半透明 · 建筑推测'
              : '据图转绘 · 陶罐为教学复原'
            : scale === 'jar'
              ? '罐口与内装物'
              : '谷粒纵沟与炭化表面'}
        </span>
        <button aria-label="复位观察角度" onClick={() => setAngle({ yaw: -0.48, tilt: 0, zoom: 1 })}>
          复位视角
        </button>
      </div>
    </div>
  )
}
