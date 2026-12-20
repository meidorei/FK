import { useEffect, useRef, useState } from 'react'
import { makeRenderer } from '../majiayao/render'
import { artifactCamera, drawArtifact, observeArtifact } from '../liangzhu/artifactView'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { mirrorMesh } from './mirrorModel'
import { useCamera } from './useCamera'

const BASE = import.meta.env.BASE_URL

function defaultMirror(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  // 未磨亮的铜镜面：暗哑青铜（泛黄、偏绿锈），明显区别于磨亮后的明黄铜，也区别于现代玻璃镜
  const g = ctx.createRadialGradient(256, 220, 20, 256, 256, 250)
  g.addColorStop(0, '#9f8b57')
  g.addColorStop(0.6, '#73613a')
  g.addColorStop(1, '#463a20')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill()
  return c
}

function loadBack(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('back image failed'))
    img.src = `${BASE}cases/bronze-mirror/mirror-back.jpg`
  })
}

const STATUS: Record<string, string> = {
  off: '点击开启摄像头，镜面会实时照出你（本地处理，不上传）',
  pending: '正在请求摄像头权限…',
  on: '摄像头已开启：镜面实时照人（水平镜像）',
  denied: '没有摄像头权限或未找到设备，已回退原镜面',
  unsupported: '当前环境不支持摄像头（需 https 或 localhost）',
  error: '摄像头被占用或发生异常，已回退原镜面',
}

// 可翻面铜镜；摄像头开启时，正面用实时镜像画面
export default function MirrorViewer({
  mirror,
  mask,
  side,
  seq = 0,
  onLive,
  unlocked = true,
  mirrorVer = 0,
}: {
  mirror?: HTMLCanvasElement | null
  mask?: HTMLCanvasElement | null
  side: 'front' | 'back'
  seq?: number
  onLive?: () => void
  unlocked?: boolean
  mirrorVer?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cam = useRef(artifactCamera(0, 0.55))
  const drawRef = useRef<() => void>(() => {})
  const last = useRef([0, 0])
  const [err, setErr] = useState('')
  const camera = useCamera()
  const backRef = useRef<HTMLImageElement | null>(null)
  const rendererRef = useRef<ReturnType<typeof makeRenderer> | null>(null)
  const [ready, setReady] = useState(false)

  function composeAtlas(): HTMLCanvasElement | null {
    const back = backRef.current
    if (!back) return null
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const ctx = c.getContext('2d')!
    // 镜背原图 3400 × 2904，器物中心约 (1654, 1467)。只取镜背，避开摄影背景。
    // 两个圆外保留铜色，镜缘和钮侧从左下角取色，不会采到照镜画面。
    ctx.fillStyle = '#897754'
    ctx.fillRect(0, 0, 1024, 512)
    ctx.beginPath()
    ctx.arc(256, 256, 254, 0, Math.PI * 2)
    ctx.moveTo(1022, 256)
    ctx.arc(768, 256, 254, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(back, 590, 403, 2128, 2128, 0, 0, 512, 512)
    // 打磨画布内的镜面直径为 480。镜像和锈层必须取同一位置。
    const drawFront = (image: HTMLCanvasElement) => ctx.drawImage(image, 16, 16, 480, 480, 512, 0, 512, 512)
    if (camera.state === 'on' && camera.canvas) {
      drawFront(camera.canvas)
      if (mask) drawFront(mask)
    } else {
      drawFront(mirror ?? defaultMirror())
    }
    return c
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let live = true
    let stopObserving: (() => void) | undefined
    loadBack()
      .then((back) => {
        if (!live) return
        backRef.current = back
        const atlas = composeAtlas()
        if (!atlas) return
        const renderer = makeRenderer(canvas, atlas, mirrorMesh())
        rendererRef.current = renderer
        const draw = () => drawArtifact(canvas, renderer, cam.current)
        canvas.dataset.renderer = renderer.mode
        drawRef.current = draw
        draw()
        stopObserving = observeArtifact(canvas, cam.current, draw)
        setReady(true)
      })
      .catch(() => { if (live) setErr('铜镜贴图读取失败，请刷新重试。') })
    return () => {
      live = false
      stopObserving?.()
      drawRef.current = () => {}
      rendererRef.current?.dispose()
      rendererRef.current = null
      setReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq])

  // 磨镜结果 / 摄像头开关变化 → 更新纹理
  useEffect(() => {
    if (!ready || !rendererRef.current) return
    const atlas = composeAtlas()
    if (!atlas) return
    rendererRef.current.updateAtlas(atlas)
    drawRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mirror, mirrorVer, camera.state, ready])

  // 摄像头实时画面 → 约 15fps 热更新纹理
  useEffect(() => {
    if (camera.state !== 'on' || !ready) return
    const id = window.setInterval(() => {
      if (!rendererRef.current) return
      const atlas = composeAtlas()
      if (!atlas) return
      rendererRef.current.updateAtlas(atlas)
      drawRef.current()
    }, 66)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera.state, ready])

  useEffect(() => {
    if (camera.state === 'on') onLive?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera.state])

  useEffect(() => {
    cam.current.yaw = side === 'back' ? Math.PI : 0
    drawRef.current()
  }, [side])

  const drag = useSurfaceDrag<HTMLCanvasElement>(
    (e) => { last.current = [e.clientX, e.clientY]; e.currentTarget.focus({ preventScroll: true }); return true },
    (e) => {
      const dx = e.clientX - last.current[0]
      const dy = e.clientY - last.current[1]
      last.current = [e.clientX, e.clientY]
      cam.current.yaw += dx * 0.009
      cam.current.pitch = Math.max(0.1, Math.min(1.4, cam.current.pitch + dy * 0.006))
      drawRef.current()
    },
    () => {},
  )

  return (
    <>
      <div
        className="lz-3d"
        data-camera={camera.state}
        data-camera-frames={camera.frames}
        data-mirror={camera.state === 'on' ? 'on' : 'off'}
        data-camera-error={camera.errorName}
        data-secure={camera.secure ? '1' : '0'}
        data-has-gum={camera.hasGum ? '1' : '0'}
        data-video-w={camera.videoW}
      >
        {err && <p role="alert">{err}</p>}
        <canvas
          key={seq}
          ref={canvasRef}
          className="lz-cong-canvas"
          data-testid="bronze-mirror-3d"
          tabIndex={0}
          aria-label="可翻面、拖动旋转、滚轮缩放的中国铜镜三维；可开启摄像头实时照镜"
          {...drag}
        />
      </div>
      <div className="bw-paint-tools">
        <button
          className="lz-outline"
          data-testid="bm-camera-toggle"
          disabled={camera.state === 'pending' || !unlocked}
          onClick={() => {
            if (!unlocked) return
            camera.state === 'on' ? camera.stop() : camera.start()
          }}
        >
          {!unlocked ? '先磨亮镜面' : camera.state === 'on' ? '关闭照镜' : '开启摄像头照镜'}
        </button>
        <span className="lz-shape-hint" role="status">
          {unlocked ? STATUS[camera.state] : '打磨后点「镜成」，即可主动开启照镜。'}
        </span>
        <details className="bm-camera-info">
          <summary>摄像头自检</summary>
          <span data-testid="bm-camera-diag">
            安全上下文{camera.secure ? '✓' : '✗'} · 摄像头接口{camera.hasGum ? '✓' : '✗'} · 状态 {camera.state}
            {camera.errorName ? ` · 错误 ${camera.errorName}` : ''} · 画面 {camera.videoW}px
          </span>
        </details>
      </div>
    </>
  )
}