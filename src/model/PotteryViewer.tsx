import { useEffect, useRef, useState } from 'react'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { potteryRenderer } from './potteryGL'
import { Icon } from '../icons'
import type { Study } from './photoStudy'
import { studyCanvas } from './studyCanvas'
export function PotteryViewer({ study, title = '绳纹陶片' }: { study?: Study; title?: string } = {}) {
  const c = useRef<HTMLCanvasElement>(null),
    driver = useRef<ReturnType<typeof potteryRenderer>>(null)
  const pose = useRef({ yaw: -0.38, pitch: 0.22, zoom: 1 }),
    drag = useRef<{ x: number; y: number } | null>(null)
  const [ready, setReady] = useState(false),
    [back, setBack] = useState(false),
    [software, setSoftware] = useState(false)
  const rotation = useSurfaceDrag<HTMLCanvasElement>(
    (e) => {
      if (!ready) return false
      drag.current = { x: e.clientX, y: e.clientY }
      return true
    },
    (e) => {
      const d = drag.current
      if (!d) return
      pose.current.yaw += (e.clientX - d.x) * 0.012
      pose.current.pitch = Math.max(-1.45, Math.min(1.45, pose.current.pitch + (e.clientY - d.y) * 0.009))
      drag.current = { x: e.clientX, y: e.clientY }
      draw()
    },
    () => {
      drag.current = null
    },
  )
  function draw() {
    const p = pose.current
    driver.current?.render(p.yaw, p.pitch, p.zoom)
    setBack(Math.cos(p.yaw) < 0)
  }
  useEffect(() => {
    const el = c.current
    if (!el) return
    const reset = () => {
      setReady(false)
      driver.current?.dispose()
      driver.current = null
    }
    const init = () => {
      try {
        driver.current = software && study ? studyCanvas(el, study) : potteryRenderer(el, study)
        if (driver.current) {
          draw()
          setReady(true)
        } else if (study && !software) setSoftware(true)
      } catch {
        reset()
        if (study && !software) setSoftware(true)
      }
    }
    const lost = (e: Event) => {
      e.preventDefault()
      reset()
      if (study) setSoftware(true)
    }
    init()
    const ob = new ResizeObserver(draw)
    ob.observe(el)
    el.addEventListener('webglcontextlost', lost)
    el.addEventListener('webglcontextrestored', init)
    return () => {
      ob.disconnect()
      el.removeEventListener('webglcontextlost', lost)
      el.removeEventListener('webglcontextrestored', init)
      driver.current?.dispose()
    }
  }, [study, software])
  return (
    <div className={'pottery-view ' + (ready ? 'live' : 'poster')} data-testid="pottery-view">
      <canvas
        key={software ? 'raster' : 'webgl'}
        ref={c}
        className="pottery-canvas"
        data-renderer={ready ? (software ? 'software' : 'webgl') : 'loading'}
        aria-label={'可旋转的' + title + '三维教学模型'}
        tabIndex={ready ? 0 : -1}
        {...rotation}
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault()
          if (e.key === 'ArrowLeft') pose.current.yaw -= 0.18
          if (e.key === 'ArrowRight') pose.current.yaw += 0.18
          if (e.key === 'ArrowUp') pose.current.pitch -= 0.15
          if (e.key === 'ArrowDown') pose.current.pitch += 0.15
          draw()
        }}
      />
      {ready && (
        <div className="model-tools">
          <span>拖动旋转</span>
          <button
            aria-label="翻转陶片模型"
            onClick={() => {
              pose.current.yaw += Math.PI
              draw()
            }}
          >
            <Icon name="flip" size={15} />
            {back ? '看外壁' : '看内壁'}
          </button>
          <button
            aria-label="缩放陶片模型"
            onClick={() => {
              pose.current.zoom = pose.current.zoom === 1 ? 1.24 : 1
              draw()
            }}
          >
            <Icon name="target" size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
