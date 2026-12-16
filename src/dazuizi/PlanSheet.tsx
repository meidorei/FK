import { useLayoutEffect, useRef } from 'react'
import { usePanelSize } from '../majiayao/usePanelSize'
import { pixelsPerMetre, plan } from './plan'

const marks = [...plan.finds.map((p) => ({ ...p, radiusPx: 0 })), ...plan.postholes]
// Offset just the printed numbers, keeping each symbol at the digitised centre.
const offsets = [
  [16, -12],
  [-15, -4],
  [14, -13],
  [-16, -8],
  [14, 10],
  [13, 11],
  [-12, 10],
  [-15, -10],
  [16, -7],
  [15, 5],
  [12, 14],
  [-20, -8],
  [-3, 16],
  [0, 16],
  [-17, -6],
  [16, 0],
  [-15, 8],
  [-14, 9],
  [16, -7],
  [0, -16],
]
export function SectionProfile() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 800, 88)
    const profile = plan.sectionProfilePx.map(([x, y]) => [x - 42, y - 875])
    ctx.beginPath()
    profile.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.strokeStyle = '#5a4932'
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.lineTo(profile[profile.length - 1][0], 88)
    ctx.lineTo(profile[0][0], 88)
    ctx.closePath()
    ctx.fillStyle = '#a898715c'
    ctx.fill()
  }, [])
  return (
    <figure className="dz-section-profile">
      <figcaption>
        <span>A · 西</span>
        <span>A′ · 东</span>
      </figcaption>
      <canvas
        ref={canvas}
        width="800"
        height="88"
        role="img"
        aria-label="F3 房址剖面。东侧 19 号柱洞在地面以下形成凹口。"
      />
    </figure>
  )
}
export function PlanSheet({ selected, onSelect }: { selected: number; onSelect: (id: number) => void }) {
  const sheet = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const { w, h } = usePanelSize(sheet)
  const scale = Math.max(0.02, Math.min((w - 102) / 745, (h - 74) / 745))
  const position = (p: number[]) => [
    w / 2 + (p[0] - plan.originPx[0]) * scale,
    h / 2 + (p[1] - plan.originPx[1]) * scale,
  ]
  function symbolAt(x: number, y: number) {
    // 保留原图位置，靠得很近的两个符号取最近的中心。
    let nearest: number | undefined
    let distance = 16
    for (const mark of marks) {
      const [cx, cy] = position(mark.pixel)
      const d = Math.hypot(x - cx, y - cy)
      if (d < distance) {
        nearest = mark.id
        distance = d
      }
    }
    return nearest
  }
  useLayoutEffect(() => {
    const el = canvas.current
    if (!el || w < 2 || h < 2) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.width = Math.round(w * dpr)
    el.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const metre = pixelsPerMetre * scale
    ctx.lineWidth = 0.6
    ctx.strokeStyle = '#917c5b38'
    ctx.beginPath()
    for (let x = (w / 2) % (metre / 2); x < w; x += metre / 2) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
    }
    for (let y = (h / 2) % (metre / 2); y < h; y += metre / 2) {
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
    }
    ctx.stroke()
    ctx.beginPath()
    plan.outlinePx.forEach((p, i) => {
      const [x, y] = position(p)
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.closePath()
    ctx.fillStyle = '#a38d5c20'
    ctx.fill()
    ctx.strokeStyle = '#5b4d35'
    ctx.lineWidth = 1.8
    ctx.stroke()
    const [west, east] = plan.sectionLinePx.map(position)
    ctx.strokeStyle = '#84745b'
    ctx.setLineDash([4, 5])
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(west[0], west[1])
    ctx.lineTo(east[0], east[1])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.font = '12px monospace'
    ctx.fillStyle = '#6f5b43'
    ctx.textAlign = 'right'
    ctx.fillText('A', west[0] - 4, west[1] - 2)
    ctx.textAlign = 'left'
    ctx.fillText('A′', east[0] + 4, east[1] - 2)
    for (const mark of marks) {
      const [x, y] = position(mark.pixel),
        [dx, dy] = offsets[mark.id - 1]
      ctx.strokeStyle = mark.id === selected ? '#923e24' : '#7f7460'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + dx, y + dy)
      ctx.stroke()
      if (mark.radiusPx) {
        ctx.beginPath()
        ctx.arc(x, y, mark.radiusPx * scale, 0, 2 * Math.PI)
        ctx.fillStyle = '#c2b69c'
        ctx.fill()
        ctx.lineWidth = 1.25
        ctx.stroke()
      } else {
        ctx.fillStyle = mark.id === selected ? '#934529' : '#654b35'
        ctx.beginPath()
        ctx.moveTo(x, y - 3.5)
        ctx.lineTo(x + 3.5, y)
        ctx.lineTo(x, y + 3.5)
        ctx.lineTo(x - 3.5, y)
        ctx.closePath()
        ctx.fill()
      }
    }
    ctx.fillStyle = ctx.strokeStyle = '#534d39'
    ctx.lineWidth = 1.3
    ctx.font = '12px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('北', w - 28, 24)
    ctx.beginPath()
    ctx.moveTo(w - 28, 31)
    ctx.lineTo(w - 31.5, 44)
    ctx.lineTo(w - 24.5, 44)
    ctx.closePath()
    ctx.fill()
    ctx.fillRect(w - 28.7, 43, 1.4, 20)
    const x = 22,
      y = h - 19
    ctx.fillRect(x, y - 3, metre / 2, 3)
    ctx.strokeRect(x, y - 3, metre, 3)
    ctx.textAlign = 'left'
    ctx.fillText('0', x, y - 8)
    ctx.textAlign = 'right'
    ctx.fillText('1 m', x + metre, y - 8)
  }, [w, h, scale, selected])
  return (
    <div className="dz-plan-sheet" ref={sheet} role="group" aria-label="F3 发掘图点位">
      <canvas
        ref={canvas}
        aria-label="按原图米尺转绘的 F3 房址边界、遗物点和柱洞"
        onPointerMove={(e) => {
          const { offsetX, offsetY } = e.nativeEvent
          e.currentTarget.style.cursor = symbolAt(offsetX, offsetY) ? 'pointer' : ''
        }}
        onClick={(e) => {
          const id = symbolAt(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
          if (id) onSelect(id)
        }}
      />
      <span className="dz-plan-title">F3 · 房址平面</span>
      {marks.map((p) => {
        const [x, y] = position(p.pixel),
          [dx, dy] = offsets[p.id - 1]
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === selected}
            aria-label={'原图 ' + p.id + ' 号' + (p.radiusPx ? '柱洞' : '遗物点')}
            style={{ left: x + dx, top: y + dy }}
            onClick={() => onSelect(p.id)}
          >
            {p.id}
          </button>
        )
      })}
    </div>
  )
}
