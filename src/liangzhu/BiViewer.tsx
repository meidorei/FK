import { useEffect, useRef, useState } from 'react'
import { makeRenderer } from '../majiayao/render'
import { artifactCamera, drawArtifact, observeArtifact } from './artifactView'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { biAtlas, biMesh } from './biModel'

// 每个观察分区对应的相机角度（yaw, pitch），用于“点部位→模型转到该角度”
const FOCUS: Record<number, [number, number]> = {
  1: [0, 0.22], // 正面
  2: [0.7, 0.9], // 外缘
  3: [0, 1.12], // 孔沿（俯视看孔）
  4: [Math.PI, 0.22], // 背面
  5: [1.35, 0.95], // 厚缘（侧面）
  6: [0, 1.3], // 正中穿孔（俯视）
  7: [0.35, 0.45], // 包浆（正面偏看光泽）
  8: [-0.35, 0.45], // 沁色
}

export default function BiViewer({ focus }: { focus?: number | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cam = useRef(artifactCamera(0, 0.28))
  const drawRef = useRef<() => void>(() => {})
  const focusRef = useRef<number | null>(focus ?? null)
  const last = useRef([0, 0])
  const [err, setErr] = useState('')

  function applyFocus(id: number | null) {
    if (id == null) return
    const a = FOCUS[id]
    if (!a) return
    cam.current.yaw = a[0]
    cam.current.pitch = a[1]
    drawRef.current()
  }

  useEffect(() => {
    focusRef.current = focus ?? null
    applyFocus(focusRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let live = true
    let renderer: ReturnType<typeof makeRenderer> | undefined
    let stopObserving: (() => void) | undefined
    biAtlas()
      .then((atlas) => {
        if (!live) return
        renderer = makeRenderer(canvas, atlas, biMesh())
        const draw = () => {
          if (renderer) drawArtifact(canvas, renderer, cam.current)
          canvas.dataset.focus = String(focusRef.current ?? '')
          canvas.dataset.angle = cam.current.yaw.toFixed(2) + ',' + cam.current.pitch.toFixed(2)
        }
        canvas.dataset.renderer = renderer.mode
        drawRef.current = draw
        draw()
        applyFocus(focusRef.current)
        stopObserving = observeArtifact(canvas, cam.current, draw, { min: 0.26, max: 1 })
      })
      .catch(() => {
        if (live) setErr('模型贴图读取失败，请刷新重试。')
      })
    return () => {
      live = false
      stopObserving?.()
      drawRef.current = () => {}
      renderer?.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const drag = useSurfaceDrag<HTMLCanvasElement>(
    (e) => {
      last.current = [e.clientX, e.clientY]
      e.currentTarget.focus({ preventScroll: true })
      return true
    },
    (e) => {
      const dx = e.clientX - last.current[0]
      const dy = e.clientY - last.current[1]
      last.current = [e.clientX, e.clientY]
      cam.current.yaw += dx * 0.009
      cam.current.pitch = Math.max(-1.45, Math.min(1.45, cam.current.pitch + dy * 0.008))
      drawRef.current()
    },
    () => {},
  )

  return (
    <div className="lz-3d">
      {err && <p role="alert">{err}</p>}
      <canvas
        ref={canvasRef}
        className="lz-cong-canvas"
        data-testid="liangzhu-3d"
        tabIndex={0}
        aria-label="可拖动旋转、滚轮缩放的良渚玉璧三维复原；选择观察分区会自动转到对应角度"
        {...drag}
        onKeyDown={(e) => {
          const step = 0.14
          if (e.key === 'ArrowLeft') cam.current.yaw -= step
          else if (e.key === 'ArrowRight') cam.current.yaw += step
          else if (e.key === 'ArrowUp') cam.current.pitch = Math.max(-1.45, cam.current.pitch - 0.1)
          else if (e.key === 'ArrowDown') cam.current.pitch = Math.min(1.45, cam.current.pitch + 0.1)
          else return
          e.preventDefault()
          drawRef.current()
        }}
      />
    </div>
  )
}