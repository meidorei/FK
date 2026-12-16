import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { pieces } from './catalog'
import { paintedAtlas } from './render'
import { softwarePottery } from './softwarePottery'
import { identity } from './table'
import { tableBounds } from './TableSurface'
import { centroid, fieldView, vessel } from './vessel'

export type TrayPoint = { x: number; y: number }
type Carry = TrayPoint & { ids: number[]; pointerId: number }
type Props = {
  groups: number[][]
  onTable: number[]
  selected?: number
  disabled: boolean
  take: (ids: number[], point?: TrayPoint) => void
  select: (id: number) => void
}

// 每种片组只绘制一次静态缩略图，八格共用一个离屏画布和同一份器物纹理。
const thumbnails = new Map<string, string>()
async function renderThumbnails(groups: number[][]) {
  const atlas = await paintedAtlas()
  const missing = groups.filter((ids) => !thumbnails.has(ids.join('.')))
  if (!missing.length) return
  const canvas = document.createElement('canvas')
  canvas.width = 168
  canvas.height = 136
  const renderer = softwarePottery(canvas, atlas, vessel())
  for (const ids of missing) {
    const { yaw, pitch, center } = fieldView(ids[0])
    const camera = ids.length === 1
      ? { yaw, pitch, center, scale: 1 }
      : { yaw: 0.45, pitch: 0.24, center: centroid(ids), scale: 1 }
    const b = tableBounds({ ids, pose: identity }, camera, 1, 1)
    const width = Math.max(0.5 - b.left, b.right - 0.5)
    const height = Math.max(0.5 - b.top, b.bottom - 0.5)
    camera.scale = 0.45 * Math.min(canvas.width / canvas.height / width, 1 / height)
    renderer.draw({ camera, parts: [{ ids }] })
    thumbnails.set(ids.join('.'), canvas.toDataURL())
  }
  renderer.dispose()
}

export function SpecimenTray({ groups, onTable, selected, disabled, take, select }: Props) {
  const [images, setImages] = useState(() => new Map(thumbnails))
  const [imageError, setImageError] = useState(false)
  const [carry, setCarry] = useState<Carry>()
  const start = useRef<Carry | null>(null)
  const preventClick = useRef(false)
  const remaining = groups.filter((ids) => !onTable.includes(ids[0])).length
  useEffect(() => {
    if (groups.every((ids) => images.has(ids.join('.')))) return
    let live = true
    renderThumbnails(groups).then(() => {
      if (!live) return
      setImages(new Map(thumbnails))
      setImageError(false)
    }).catch(() => {
      if (live) setImageError(true)
    })
    return () => { live = false }
  }, [groups, images])
  function cancel() {
    start.current = null
    setCarry(undefined)
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && start.current) {
        preventClick.current = true
        cancel()
      }
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
    }
  }, [])
  function press(e: PointerEvent<HTMLButtonElement>, ids: number[]) {
    if (!e.isPrimary || e.button !== 0 || start.current) return
    preventClick.current = false
    if (onTable.includes(ids[0])) return
    start.current = { ids, x: e.clientX, y: e.clientY, pointerId: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const origin = start.current
    if (!origin || e.pointerId !== origin.pointerId) return
    if (!preventClick.current && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 5) return
    preventClick.current = true
    setCarry({ ...origin, x: e.clientX, y: e.clientY })
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const origin = start.current
    if (!origin || e.pointerId !== origin.pointerId) return
    cancel()
    if (preventClick.current) take(origin.ids, { x: e.clientX, y: e.clientY })
  }
  return (
    <section className="mj-panel mj-tray" aria-label="标本盘">
      <div className="mj-panel-head">
        <h2>标本盘</h2>
        <span>盘中 {remaining} 组 · 台上 {groups.length - remaining} 组</span>
      </div>
      {groups.length ? (
        <div className="mj-tray-pieces">
          {[...groups].sort((a, b) => a[0] - b[0]).map((ids) => {
            const first = ids[0], piece = pieces[first]
            const active = selected !== undefined && ids.includes(selected)
            const placed = onTable.includes(first)
            const description = ids.map((id) => pieces[id].id + ' ' + pieces[id].name).join('、')
            const key = ids.join('.')
            return (
              <button
                key={key}
                disabled={disabled}
                className={placed ? 'placed' : ''}
                aria-label={(placed ? '选中 ' : '取出 ') + description}
                aria-pressed={placed ? active : undefined}
                title={(placed ? '选中台上的' : '点击取出或拖入台面 · ') + description}
                onPointerDown={(e) => press(e, ids)}
                onPointerMove={move}
                onPointerUp={release}
                onPointerCancel={cancel}
                onLostPointerCapture={cancel}
                onClick={(e) => {
                  if (e.detail && preventClick.current) return
                  if (placed) select(first)
                  else take(ids)
                }}
              >
                <span className="mj-tray-well">
                  {images.has(key) && <img src={images.get(key)} alt="" draggable={false} />}
                  {placed && <span>在台</span>}
                </span>
                <b>{piece.id}{ids.length > 1 && ' +' + (ids.length - 1)}</b>
                <small>{ids.length > 1 ? '已拼 ' + ids.length + ' 片' : piece.name}</small>
              </button>
            )
          })}
        </div>
      ) : <p>还没有入室标本。请先到现场登记并提取陶片。</p>}
      {imageError && <p role="status">缩略图未能载入，仍可按编号取片。</p>}
      {carry && (
        <div className="mj-carry" aria-hidden="true" style={{ left: carry.x, top: carry.y }}>
          <img src={images.get(carry.ids.join('.'))} alt="" />
          {pieces[carry.ids[0]].id} · 松手放置
        </div>
      )}
    </section>
  )
}
