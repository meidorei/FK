import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'

// 玩法 A「磨镜」：镜面蒙着一层暗锈，按住拖拽擦除 → 镜面变亮；擦满后“镜成”
const SIZE = 512
const C = SIZE / 2
const R = 240
const CLEAR_NEED = 0.55

export default function PolishGame({ onFinish, onChange }: { onFinish: (c: HTMLCanvasElement) => void; onChange?: (c: HTMLCanvasElement, mask: HTMLCanvasElement) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const base = useRef<HTMLCanvasElement | null>(null)
  const overlay = useRef<HTMLCanvasElement | null>(null)
  const [painting, setPainting] = useState(false)
  const [cleared, setCleared] = useState(0)
  const done = cleared >= CLEAR_NEED
  const percent = Math.floor(cleared * 100)

  function makeBase() {
    const c = document.createElement('canvas')
    c.width = SIZE; c.height = SIZE
    const ctx = c.getContext('2d')!
    const metal = ctx.createLinearGradient(72, 46, 420, 440)
    metal.addColorStop(0, '#967044')
    metal.addColorStop(0.28, '#f0d799')
    metal.addColorStop(0.41, '#fff2c9')
    metal.addColorStop(0.7, '#cba260')
    metal.addColorStop(0.86, '#e2c27f')
    metal.addColorStop(1, '#9a763c')
    ctx.fillStyle = metal
    ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#805f301c'
    ctx.lineWidth = 0.7
    for (let radius = 4; radius < R; radius += 2.7) {
      ctx.beginPath(); ctx.arc(C, C, radius, 0, Math.PI * 2); ctx.stroke()
    }
    return c
  }
  function makeOverlay() {
    const c = document.createElement('canvas')
    c.width = SIZE; c.height = SIZE
    const ctx = c.getContext('2d')!
    // 只生成一次模拟锈层。用不同大小的色块叠出斑驳，保留圆内不透明度供擦拭判定。
    const shade = ctx.createRadialGradient(184, 130, 8, C, C, R)
    shade.addColorStop(0, '#8c895d')
    shade.addColorStop(0.55, '#565f46')
    shade.addColorStop(1, '#322d20')
    ctx.fillStyle = shade
    ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.fill()
    ctx.globalCompositeOperation = 'source-atop'
    const grain = document.createElement('canvas')
    const paint = grain.getContext('2d')!
    let seed = 298
    for (const scale of [12, 32, 80, 200, SIZE]) {
      grain.width = grain.height = scale
      const layer = paint.createImageData(scale, scale)
      for (let i = 0; i < layer.data.length; i += 4) {
        seed = Math.imul(seed, 1664525) + 1013904223
        const tone = (seed >>> 24) / 255
        layer.data[i] = 38 + 71 * tone
        layer.data[i + 1] = 22 + 129 * tone
        layer.data[i + 2] = 11 + 117 * tone
        layer.data[i + 3] = Math.abs(tone - 0.5) * 207
      }
      paint.putImageData(layer, 0, 0)
      ctx.drawImage(grain, 0, 0, SIZE, SIZE)
    }
    ctx.globalCompositeOperation = 'source-over'
    return c
  }

  function composite() {
    const cv = ref.current
    if (!cv || !base.current || !overlay.current) return
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.drawImage(base.current, 0, 0)
    ctx.drawImage(overlay.current, 0, 0)
    onChange?.(cv, overlay.current)
  }
  function reset() {
    base.current = makeBase()
    overlay.current = makeOverlay()
    setCleared(0)
    composite()
  }
  useEffect(() => { reset() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // 统计镜面圆内已擦净面积占比（按透明度采样，步长 4px）
  function coverage() {
    const ov = overlay.current
    if (!ov) return 0
    const img = ov.getContext('2d')!.getImageData(0, 0, SIZE, SIZE).data
    let total = 0, clear = 0
    for (let y = 0; y < SIZE; y += 4) {
      for (let x = 0; x < SIZE; x += 4) {
        const dx = x - C, dy = y - C
        if (dx * dx + dy * dy > R * R) continue
        total++
        if (img[(y * SIZE + x) * 4 + 3] < 20) clear++
      }
    }
    return total ? clear / total : 0
  }

  function polishAt(clientX: number, clientY: number) {
    const cv = ref.current
    const ov = overlay.current
    if (!cv || !ov) return
    const rect = cv.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * SIZE
    const y = ((clientY - rect.top) / rect.height) * SIZE
    if (Math.hypot(x - C, y - C) > R) return
    const octx = ov.getContext('2d')!
    octx.save()
    octx.globalCompositeOperation = 'destination-out'
    octx.beginPath(); octx.arc(x, y, 30, 0, Math.PI * 2); octx.fill()
    octx.restore()
    composite()
    setCleared(coverage())
  }

  return (
    <section className="bw-studio bm-studio" aria-label="磨镜玩法" data-testid="bm-polish">
      <div className="bw-controls">
        <h2>打磨镜面</h2>
        <p className="lz-sub">按住镜面来回擦拭，磨去模拟锈层，露出金属光泽。</p>
        <label className="bw-progress">
          <span>已擦亮 <b>{percent}%</b></span>
          <progress max={1} value={cleared} aria-valuetext={`${percent}%`} />
        </label>
        <p className="lz-shape-hint" role="status">
          {done ? '已达到磨镜要求。可以继续打磨，或点「镜成」翻看镜背。' :
            `擦亮 ${Math.round(CLEAR_NEED * 100)}% 即可完成。重复擦拭同一处不会累加。`}
        </p>
        <div className="bm-next">
          <h3>镜成以后</h3>
          <p className="lz-sub">翻到镜背观察钮和纹饰，或切回正面照镜。照镜时才需要开启摄像头。</p>
        </div>
      </div>

      <div className="bw-paint-stage">
        <div className="bw-disc">
          <canvas
            ref={ref} width={SIZE} height={SIZE} className="bw-paint-canvas" data-testid="bm-polish-canvas" aria-label="铜镜打磨区"
            onPointerDown={(e) => { setPainting(true); e.currentTarget.setPointerCapture(e.pointerId); polishAt(e.clientX, e.clientY) }}
            onPointerMove={(e) => { if (painting) polishAt(e.clientX, e.clientY) }}
            onPointerUp={() => setPainting(false)}
            onPointerCancel={() => setPainting(false)}
            onPointerLeave={() => setPainting(false)}
          />
        </div>
        <div className="bw-canvas-tools">
          <span><Icon name="brush" size={17} />拖动打磨锈层</span>
          <button className="bw-tool" onClick={reset}><Icon name="rotate" size={16} />重新蒙锈</button>
        </div>
      </div>

      <div className="bw-paint-actions">
        <button className="lz-primary" disabled={!done} onClick={() => { const cv = ref.current; if (cv) onFinish(cv) }}>
          镜成 · 看 3D 铜镜 <Icon name="arrow" size={17} />
        </button>
      </div>
    </section>
  )
}
