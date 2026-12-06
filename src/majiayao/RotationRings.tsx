import { useEffect, useRef, type PointerEvent } from 'react'
import { angleDelta, axisNames, ringPhase, ringShape, type Axis, type RingFrame } from './rotation'

type Spin = {
  id: number
  axis: Axis
  x: number
  y: number
  origin: [number, number]
  radius: number
  phase?: number
  angle: number
}

type Props = {
  frame: RingFrame
  axis: Axis
  dragging: boolean
  select: (axis: Axis) => void
  preview: (angle?: number) => void
  commit: (axis: Axis, angle: number) => void
}

export function RotationRings({ frame, axis, dragging, select, preview, commit }: Props) {
  const spin = useRef<Spin | null>(null)
  const { cx, cy, radius } = frame
  useEffect(() => {
    function cancel() {
      spin.current = null
      preview(undefined)
    }
    const hidden = () => { if (document.hidden) cancel() }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [preview])

  function start(e: PointerEvent<SVGGElement>, direction: Axis) {
    if (spin.current || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    const svg = e.currentTarget.ownerSVGElement!
    const rect = svg.getBoundingClientRect()
    const x = rect.left + cx, y = rect.top + cy
    spin.current = {
      id: e.pointerId, axis: direction, x, y, radius, angle: 0, origin: [e.clientX, e.clientY],
      phase: ringPhase(direction, radius, e.clientX - x, e.clientY - y),
    }
    // 只在环和轴标上起手，随后允许指针离开细线，直至松开。
    svg.setPointerCapture(e.pointerId)
    svg.focus({ preventScroll: true })
    select(direction)
    preview(0)
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const s = spin.current
    if (!s || e.pointerId !== s.id) return
    if (!s.angle && Math.hypot(e.clientX - s.origin[0], e.clientY - s.origin[1]) < 3) return
    const next = ringPhase(s.axis, s.radius, e.clientX - s.x, e.clientY - s.y)
    s.angle += angleDelta(s.phase, next)
    s.phase = next
    preview(s.angle)
  }
  function finish(e: PointerEvent<SVGSVGElement>, save: boolean) {
    const s = spin.current
    if (!s || e.pointerId !== s.id) return
    spin.current = null
    preview(undefined)
    if (save && Math.abs(s.angle) > 0.0001) commit(s.axis, s.angle)
  }

  return (
    <svg
      className={'mj-rings' + (dragging ? ' dragging' : '')}
      role="group"
      aria-label="旋转方向"
      tabIndex={-1}
      onPointerMove={(e) => e.buttons & 1 ? move(e) : finish(e, false)}
      onPointerUp={(e) => finish(e, true)}
      onPointerCancel={(e) => finish(e, false)}
      onLostPointerCapture={(e) => finish(e, false)}
    >
      {(['Z', 'X', 'Y'] as const).map((direction) => {
        const { rx, ry, label } = ringShape(direction, radius)
        const x = rx * Math.cos(label), y = ry * Math.sin(label)
        const front = direction === 'X'
          ? `M0 ${-ry} A${rx} ${ry} 0 0 1 0 ${ry}`
          : `M${rx} 0 A${rx} ${ry} 0 0 1 ${-rx} 0`
        return (
          <g
            key={direction}
            transform={`translate(${cx} ${cy})`}
            data-axis={direction}
            className={'mj-ring' + (axis === direction ? ' active' : '')}
            onPointerDown={(e) => start(e, direction)}
          >
            <ellipse className="mj-ring-outline" rx={rx} ry={ry} />
            {direction === 'Z' ? <ellipse rx={rx} ry={ry} /> : (
              <>
                <path d={front} transform="rotate(180)" className="mj-ring-back" />
                <path d={front} />
              </>
            )}
            <ellipse className="mj-ring-hit" rx={rx} ry={ry} />
            <g
              transform={`translate(${x} ${y})`}
              className="mj-axis-grip"
              role="button"
              tabIndex={0}
              aria-label={axisNames[direction]}
              aria-pressed={axis === direction}
              onClick={() => select(direction)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  select(direction)
                }
              }}
            >
              <circle r="15" fill="transparent" />
              <circle r="10" fill="currentColor" stroke="#fff5dc" strokeWidth="1.5" />
              <text textAnchor="middle" dy=".35em">{direction}</text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}
