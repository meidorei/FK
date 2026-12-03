import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Specimen } from '../case'
import type { EdgeMarks } from '../investigation'
import { makeRenderer, type Camera } from '../majiayao/render'
import { clamp, identity, pickPiece, projectPoint, transform, type TablePose } from '../majiayao/table'
import { usePanelSize } from '../majiayao/usePanelSize'
import type { Vec3 } from '../majiayao/vessel'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { loadStudyTable } from './studyTable'

export const initialPoses = (): TablePose[] =>
  [-1, 1].map((side) => ({
    ...identity,
    yaw: side * 0.19,
    pitch: 0.12,
    roll: -side * 0.08,
    offset: [side * 0.98, 0, 0],
  }))

export function ComparisonTable({
  specimens,
  poses,
  setPose,
  active,
  select,
  marking,
  marks,
  onMark,
  onDropPiece,
}: {
  specimens: Specimen[]
  poses: TablePose[]
  setPose: (slot: number, p: TablePose) => void
  active: number
  select: (slot: number) => void
  marking: boolean
  marks: EdgeMarks
  onMark: (id: string, point: Vec3) => void
  onDropPiece: (id: string, slot: number) => void
}) {
  const surface = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof makeRenderer> | null>(null)
  const [scene, setScene] = useState<Awaited<ReturnType<typeof loadStudyTable>>>()
  const [message, setMessage] = useState(''),
    [zoom, setZoom] = useState(1)
  const [view, setView] = useState({ yaw: 0, pitch: 0 })
  const size = usePanelSize(surface)
  const cam: Camera = { ...view, center: [0, 0, 0], scale: Math.min(0.39, size.w / size.h / 4.1) * zoom }
  const groups = poses.map((pose, i) => ({ ids: [i], pose }))
  const gesture = useRef<{ slot?: number; x: number; y: number; turn: boolean } | null>(null)
  const specimensKey = specimens.map((s) => s.id).join('/')
  const members = useMemo(() => specimens, [specimensKey])
  useEffect(() => {
    let live = true
    loadStudyTable(members)
      .then((value) => {
        if (!live || !canvas.current) return
        renderer.current = makeRenderer(canvas.current, value.atlas, value.model)
        canvas.current.dataset.renderer = renderer.current.mode
        setScene(value)
      })
      .catch(() => {
        if (live) setMessage('模型载入失败，可打开原图观察，或刷新重试。')
      })
    return () => {
      live = false
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [members])
  useLayoutEffect(() => {
    const c = canvas.current
    if (!renderer.current || !c || !scene) return
    const dpr =
      renderer.current.mode === 'software' ? Math.min(1, 850 / size.w) : Math.min(1.6, devicePixelRatio)
    const width = Math.max(1, Math.round(size.w * dpr)),
      height = Math.max(1, Math.round(size.h * dpr))
    if (c.width !== width || c.height !== height) {
      c.width = width
      c.height = height
    }
    renderer.current.draw({ camera: cam, parts: groups })
  }, [scene, size, poses, view, zoom])
  useEffect(() => {
    const node = surface.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      setZoom((v) => clamp(v * (e.deltaY < 0 ? 1.09 : 1 / 1.09), 0.7, 1.8))
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [])
  function screen(p: Vec3, slot: number) {
    return projectPoint(transform(p, poses[slot]), cam, size.w, size.h)
  }
  function markNear(x: number, y: number, slot?: number) {
    if (!scene) return
    let nearest = 25 ** 2,
      found: { point: Vec3; slot: number } | undefined
    scene.edges.forEach((edge, i) => {
      if (slot !== undefined && i !== slot) return
      for (const point of edge) {
        const q = screen(point, i),
          dist = (q[0] - x) ** 2 + (q[1] - y) ** 2
        if (dist < nearest) {
          nearest = dist
          found = { point, slot: i }
        }
      }
    })
    if (!found) {
      setMessage('请点在陶片外缘附近。')
      return
    }
    const match = found as { point: Vec3; slot: number }
    select(match.slot)
    onMark(members[match.slot].id, match.point)
    setMessage('')
  }
  const drag = useSurfaceDrag<HTMLDivElement>(
    (e) => {
      if (!scene) return false
      const r = e.currentTarget.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top
      const slot = pickPiece(groups, cam, size.w, size.h, x, y, scene.model.meshes)
      if (marking && e.button === 0) {
        markNear(x, y, slot)
        return false
      }
      if (slot !== undefined) select(slot)
      gesture.current = { slot, x: e.clientX, y: e.clientY, turn: e.button === 2 || e.shiftKey }
      return true
    },
    (e) => {
      const g = gesture.current
      if (!g) return
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y
      g.x = e.clientX
      g.y = e.clientY
      if (g.slot === undefined) {
        setView((v) => ({
          yaw: clamp(v.yaw + dx * 0.008, -1, 1),
          pitch: clamp(v.pitch + dy * 0.008, -0.85, 0.85),
        }))
        return
      }
      const p = poses[g.slot]
      if (g.turn) setPose(g.slot, { ...p, yaw: p.yaw + dx * 0.015, pitch: p.pitch + dy * 0.015 })
      else {
        const scale = size.h * cam.scale
        const u = dx / scale,
          v = -dy / scale
        const off: Vec3 = [
          clamp(
            p.offset[0] + u * Math.cos(cam.yaw) + v * Math.sin(cam.pitch) * Math.sin(cam.yaw),
            -2.15,
            2.15,
          ),
          clamp(p.offset[1] + v * Math.cos(cam.pitch), -1.15, 1.15),
          clamp(p.offset[2] + u * Math.sin(cam.yaw) - v * Math.sin(cam.pitch) * Math.cos(cam.yaw), -0.8, 0.8),
        ]
        setPose(g.slot, { ...p, offset: off })
      }
    },
    () => {
      gesture.current = null
    },
    undefined,
    3,
  )
  return (
    <div
      ref={surface}
      className={'lab-board study-table' + (marking ? ' marking' : '')}
      aria-label="三维陶片对照台"
      tabIndex={0}
      {...drag}
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const r = e.currentTarget.getBoundingClientRect()
        onDropPiece(e.dataTransfer.getData('text/plain'), e.clientX - r.left < r.width / 2 ? 0 : 1)
      }}
      onKeyDown={(e) => {
        const p = poses[active]
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault()
          const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
          const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
          setPose(
            active,
            e.shiftKey
              ? { ...p, yaw: p.yaw + dx * 0.18, pitch: p.pitch + dy * 0.18 }
              : {
                  ...p,
                  offset: [
                    clamp(p.offset[0] + dx * 0.1, -2.15, 2.15),
                    clamp(p.offset[1] + dy * 0.1, -1.15, 1.15),
                    p.offset[2],
                  ],
                },
          )
        }
        if (marking && e.key === 'Enter' && scene) {
          const edge = scene.edges[active].reduce((a, b) =>
            screen(a, active)[0] > screen(b, active)[0] ? a : b,
          )
          onMark(members[active].id, edge)
        }
      }}
    >
      <canvas ref={canvas} aria-label="同桌陶片三维模型" />
      {members.map((s, i) => {
        const q = screen([0, -0.92, 0], i),
          m = marks[s.id] && screen(marks[s.id], i)
        return (
          <div key={s.id} className="table-overlay">
            <span
              className={'study-tag' + (active === i ? ' selected' : '')}
              style={{ left: q[0], top: q[1] }}
            >
              {i ? 'B' : 'A'} · {s.id}
            </span>
            {m && (
              <span aria-label={s.id + ' 疑似断缘'} className="edge-pin" style={{ left: m[0], top: m[1] }}>
                ＋
              </span>
            )}
          </div>
        )
      })}
      {(!scene || message) && (
        <span className="table-message" role="status">
          {message || '正在展开标本…'}
        </span>
      )}
    </div>
  )
}
