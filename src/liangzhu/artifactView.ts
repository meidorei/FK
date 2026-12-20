import type { Camera, makeRenderer } from '../majiayao/render'

// 三件器物的模型外半径均为 1。按短边取景，给器缘和旋转留出空隙。
export function artifactCamera(yaw: number, pitch: number): Camera {
  return { center: [0, 0, 0], yaw, pitch, scale: 0.44 }
}

export function drawArtifact(canvas: HTMLCanvasElement, renderer: ReturnType<typeof makeRenderer>, camera: Camera) {
  if (!canvas.clientWidth || !canvas.clientHeight) return
  const density = Math.min(window.devicePixelRatio || 1, renderer.mode === 'software' ? 1 : 1.6)
  const width = Math.round(canvas.clientWidth * density)
  const height = Math.round(canvas.clientHeight * density)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  // 渲染器按画布高度投影。窄屏只调整本帧的比例，保留用户的缩放。
  const scale = camera.scale * Math.min(1, width / height)
  renderer.draw({ camera: { ...camera, scale }, parts: [{ ids: [0] }] })
}

export function observeArtifact(
  canvas: HTMLCanvasElement,
  camera: Camera,
  draw: () => void,
  { min, max } = { min: 0.3, max: 1.1 },
) {
  const resize = new ResizeObserver(draw)
  resize.observe(canvas)
  function zoom(event: WheelEvent) {
    if (event.ctrlKey || event.metaKey || !event.deltaY) return
    event.preventDefault()
    const delta = Math.max(-200, Math.min(200, event.deltaY))
    camera.scale = Math.max(min, Math.min(max, camera.scale * (1 - delta * 0.0012)))
    draw()
  }
  // 只在器物画布上接管滚轮，页面其他区域保留原生滚动。
  canvas.addEventListener('wheel', zoom, { passive: false })
  return () => {
    resize.disconnect()
    canvas.removeEventListener('wheel', zoom)
  }
}
