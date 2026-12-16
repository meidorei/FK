import { forwardRef, useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointer } from 'react'
import { clamp, entryPose, face, swim, validPose, wrap, type Pose, type Station } from './dive'
import type { Tape } from './diveMesh'
import { underwaterRenderer } from './underwaterRenderer'
import type { UV, Work } from './fieldwork'
import { notebook, writeView } from './journal'

const poseKey = 'tanfang-nanhai-dive-view-1'
export function lastView(checkpoint?: Pose): Pose {
  try {
    const p = JSON.parse(notebook.session.getItem(poseKey) ?? 'null')
    if (validPose(p)) return p
  } catch {
    /* IndexedDB may still have a checkpoint. */
  }
  if (validPose(checkpoint)) return checkpoint
  try {
    const p = notebook.isTemporary() ? null : JSON.parse(localStorage.getItem(poseKey) ?? 'null')
    if (validPose(p)) return p
  } catch {
    /* A private tab can still run the survey. */
  }
  return { ...entryPose, h: 3.1, pitch: -0.89 }
}
export interface DiveControls {
  pose(): Pose
  lookAt(target: Station): void
  focusView(): void
  rake(): void
  sideLight(): Pose
  disturb(amount: number): void
  light(): void
  conditions(turbid: boolean): void
  aspect(): number
  capture(): string
}
type Input =
  'KeyW' | 'KeyS' | 'KeyA' | 'KeyD' | 'KeyQ' | 'KeyE' | 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'
const keys: Record<Input, [number, number, number, number, number]> = {
  KeyW: [1, 0, 0, 0, 0],
  KeyS: [-1, 0, 0, 0, 0],
  KeyA: [0, -1, 0, 0, 0],
  KeyD: [0, 1, 0, 0, 0],
  KeyQ: [0, 0, 1, 0, 0],
  KeyE: [0, 0, -1, 0, 0],
  ArrowLeft: [0, 0, 0, -1, 0],
  ArrowRight: [0, 0, 0, 1, 0],
  ArrowUp: [0, 0, 0, 0, 1],
  ArrowDown: [0, 0, 0, 0, -1],
}
interface Props {
  work: Work
  tape: Tape | null
  initial: Pose
  onPose(p: Pose): void
  onTap(p: Pose, position: UV, width: number, height: number, travel: number): boolean
  children: React.ReactNode
}
export const DiveCamera = forwardRef<DiveControls, Props>(function DiveCamera(props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null),
    pose = useRef(props.initial),
    propsRef = useRef(props)
  const held = useRef(new Set<Input>()),
    drag = useRef<{
      id: number
      x: number
      y: number
      startX: number
      startY: number
      moved: boolean
    } | null>(null)
  const draw = useRef<ReturnType<typeof underwaterRenderer> | undefined>(undefined),
    dirty = useRef(true)
  propsRef.current = props
  useEffect(() => {
    dirty.current = true
  }, [props.work, props.tape?.foot, props.tape?.site.id])
  function change(p: Pose) {
    pose.current = p
    dirty.current = true
  }
  function release(key: Input) {
    if (held.current.delete(key)) propsRef.current.onPose(pose.current)
  }
  function lookBy(dx: number, dy: number) {
    const p = pose.current
    change({ ...p, yaw: wrap(p.yaw + dx * 0.005), pitch: clamp(p.pitch - dy * 0.005, -1.49, 0.5) })
  }
  function endLook(e: ReactPointer<HTMLDivElement>, tapped = false) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    drag.current = null
    if (tapped && !start.moved && e.target === canvas.current) {
      const dx = e.clientX - start.startX,
        dy = e.clientY - start.startY
      const r = canvas.current!.getBoundingClientRect()
      const used =
        Math.hypot(dx, dy) <= 6 &&
        propsRef.current.onTap(
          pose.current,
          { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height },
          r.width,
          r.height,
          Math.hypot(dx, dy),
        )
      if (!used && (dx || dy)) lookBy(dx, dy)
    }
    propsRef.current.onPose(pose.current)
  }
  function strike(key: Input, dt: number) {
    const [f, r, u, yaw, pitch] = keys[key],
      p = swim(pose.current, f, r, u, dt)
    change({
      ...p,
      yaw: wrap(p.yaw + yaw * dt * 1.35),
      pitch: clamp(p.pitch + pitch * dt * 1.05, -1.49, 0.5),
    })
  }
  useImperativeHandle(
    ref,
    () => ({
      pose: () => ({ ...pose.current }),
      lookAt: (target) => {
        change(face(pose.current, target))
        propsRef.current.onPose(pose.current)
        canvas.current?.focus({ preventScroll: true })
      },
      focusView: () => canvas.current?.focus({ preventScroll: true }),
      rake: () => {
        change({ ...pose.current, lamp: true, sideLight: !(pose.current.lamp && pose.current.sideLight) })
        propsRef.current.onPose(pose.current)
      },
      sideLight: () => {
        change({ ...pose.current, lamp: true, sideLight: true })
        propsRef.current.onPose(pose.current)
        return pose.current
      },
      disturb: (amount) => {
        change({ ...pose.current, silt: clamp(pose.current.silt + amount, 0, 0.85) })
        propsRef.current.onPose(pose.current)
      },
      light: () => {
        change({ ...pose.current, lamp: !pose.current.lamp })
        propsRef.current.onPose(pose.current)
      },
      conditions: (turbid) => {
        change({ ...pose.current, turbid })
        propsRef.current.onPose(pose.current)
      },
      aspect: () => canvas.current!.width / canvas.current!.height,
      capture: () => {
        const c = canvas.current!
        draw.current?.draw(
          pose.current,
          propsRef.current.work,
          propsRef.current.tape,
          performance.now() / 1000,
        )
        const shot = document.createElement('canvas'),
          ratio = Math.min(1, 640 / Math.max(c.width, c.height))
        shot.width = Math.max(1, Math.round(c.width * ratio))
        shot.height = Math.max(1, Math.round(c.height * ratio))
        shot.getContext('2d')!.drawImage(c, 0, 0, shot.width, shot.height)
        return shot.toDataURL('image/jpeg', 0.78)
      },
    }),
    [],
  )
  useEffect(() => {
    const c = canvas.current!,
      renderer = underwaterRenderer(c)
    draw.current = renderer
    let frame = 0,
      last = performance.now(),
      painted = 0,
      reported = 0,
      savedAt = 0
    let shown: Pose | null = null,
      saved: Pose | null = null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    function resize() {
      const size = c.getBoundingClientRect(),
        dpr = Math.min(window.devicePixelRatio || 1, 1.35)
      c.width = Math.max(1, Math.round(size.width * dpr))
      c.height = Math.max(1, Math.round(size.height * dpr))
      dirty.current = true
      propsRef.current.onPose({ ...pose.current })
    }
    let lastCheckpoint: Pose | null = null,
      checkpointAt = 0
    function save(force = false) {
      const view = pose.current
      if (saved !== view) {
        try {
          notebook.session.setItem(poseKey, JSON.stringify(view))
          if (!notebook.isTemporary()) localStorage.setItem(poseKey, JSON.stringify(view))
          saved = view
        } catch {
          /* The notebook is also checkpointed below. */
        }
      }
      if (lastCheckpoint !== view && (force || performance.now() - checkpointAt > 5000)) {
        checkpointAt = performance.now()
        lastCheckpoint = view
        void writeView(view).catch(() => {
          if (lastCheckpoint === view) lastCheckpoint = null
        })
      }
    }
    function stop() {
      held.current.clear()
      drag.current = null
      save(true)
    }
    function tick(now: number) {
      const dt = Math.min(0.08, (now - last) / 1000)
      last = now
      if (!document.hidden) {
        const p = pose.current
        if (held.current.size || p.silt > 0) {
          let f = 0,
            r = 0,
            u = 0,
            yaw = 0,
            pitch = 0
          for (const key of held.current) {
            const v = keys[key]
            f += v[0]
            r += v[1]
            u += v[2]
            yaw += v[3]
            pitch += v[4]
          }
          const next = swim(p, f, r, u, dt)
          change({
            ...next,
            yaw: wrap(p.yaw + yaw * dt * 1.35),
            pitch: clamp(p.pitch + pitch * dt * 1.05, -1.49, 0.5),
          })
        }
        if (
          (dirty.current && now - painted >= 1000 / 30) ||
          ((!reduced.matches || propsRef.current.work.recovery === 'sent') && now - painted >= 160)
        ) {
          renderer.draw(pose.current, propsRef.current.work, propsRef.current.tape, now / 1000)
          dirty.current = false
          painted = now
        }
        if (pose.current !== shown && now - reported > 95) {
          shown = pose.current
          propsRef.current.onPose(shown)
          reported = now
        }
        if (now - savedAt > 800) {
          save()
          savedAt = now
        }
      }
      frame = requestAnimationFrame(tick)
    }
    function keydown(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector('[role="dialog"],dialog[open]')
      )
        return
      const active = document.activeElement
      // Arrow keys select the layer in a focused radio group. Swimming keys still belong to the dive.
      if (active?.matches('.nh-slate-options input[type=radio]')) {
        if (e.code.startsWith('Arrow')) return
      } else if (active?.matches('input,select,textarea,[contenteditable=true]')) return
      if (
        active !== c &&
        active !== document.body &&
        active?.id !== 'main-content' &&
        !active?.closest('.nh-dive')
      )
        return
      if (e.code === 'KeyL') {
        e.preventDefault()
        if (e.repeat) return
        change({ ...pose.current, lamp: !pose.current.lamp })
        return
      }
      if (!Object.hasOwn(keys, e.code)) return
      e.preventDefault()
      const key = e.code as Input
      if (!held.current.has(key)) {
        strike(key, 0.07)
        held.current.add(key)
      }
    }
    function keyup(e: KeyboardEvent) {
      release(e.code as Input)
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(c)
    resize()
    renderer.draw(pose.current, propsRef.current.work, propsRef.current.tape, 0)
    frame = requestAnimationFrame(tick)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', stop)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      cancelAnimationFrame(frame)
      stop()
      resizeObserver.disconnect()
      renderer.dispose()
      draw.current = undefined
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', stop)
      window.removeEventListener('pagehide', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [])
  function nudgeKey(key: Input, e: ReactPointer<HTMLButtonElement>) {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    strike(key, 0.2)
    held.current.add(key)
  }
  function moveButton(key: Input, name: string, glyph: string) {
    return (
      <button
        key={key}
        type="button"
        aria-label={name}
        title={name}
        onPointerDown={(e) => nudgeKey(key, e)}
        onPointerUp={() => release(key)}
        onLostPointerCapture={() => release(key)}
        onPointerCancel={() => release(key)}
        onClick={(e) => {
          if (e.detail === 0) strike(key, 0.22)
        }}
      >
        {glyph}
      </button>
    )
  }
  return (
    <div
      className="nh-dive-view"
      onPointerDown={(e) => {
        if (drag.current || e.button !== 0) return
        const c = canvas.current!
        if (e.target === c) {
          c.focus({ preventScroll: true })
          c.setPointerCapture(e.pointerId)
        } else if (e.pointerType !== 'touch' || !(e.target as Element).closest('.nh-handle')) return
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        }
      }}
      onPointerMove={(e) => {
        const old = drag.current
        if (!old || old.id !== e.pointerId) return
        if (!old.moved) {
          // A finger near a marker can hit its touch target. Keep taps on the
          // marker, but transfer a swipe to the camera before the finger lifts.
          const onMarker = e.target !== canvas.current
          if (Math.hypot(e.clientX - old.startX, e.clientY - old.startY) <= (onMarker ? 9 : 6)) return
          old.moved = true
          if (onMarker) canvas.current!.setPointerCapture(e.pointerId)
        }
        lookBy(e.clientX - old.x, e.clientY - old.y)
        old.x = e.clientX
        old.y = e.clientY
      }}
      onPointerUp={(e) => endLook(e, true)}
      onLostPointerCapture={(e) => {
        if (e.target === canvas.current) endLook(e)
      }}
      onPointerCancel={endLook}
    >
      <canvas
        className="nh-dive-canvas"
        ref={canvas}
        tabIndex={0}
        aria-label="第一人称水下视野"
        aria-describedby="dive-keys"
        onBlur={() => held.current.clear()}
      />
      {props.children}
      <div className="nh-dive-pad" aria-label="游动控制">
        {moveButton('KeyW', '向前游动', '↑')}
        {moveButton('KeyA', '向左平移', '←')}
        {moveButton('KeyS', '向后游动', '↓')}
        {moveButton('KeyD', '向右平移', '→')}
      </div>
      <div className="nh-dive-height" aria-label="浮力控制">
        {moveButton('KeyQ', '上浮', '＋')}
        {moveButton('KeyE', '下潜', '－')}
      </div>
    </div>
  )
})
