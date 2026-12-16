import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../icons'
import { useCaseLabel } from '../caseCatalog'
import { pieces } from './catalog'
import type { Game } from './Field'
import { FitPreview } from './FitPreview'
import { Restored } from './Gallery'
import { complete, visibleGroups, type Action } from './journal'
import { ModelCanvas } from './ModelView'
import type { Camera, Frame } from './render'
import { RotationRings } from './RotationRings'
import { SpecimenTray, type TrayPoint } from './SpecimenTray'
import { axisNames, keepRingsInView, turnAround, type Axis } from './rotation'
import {
  clamp,
  homeView,
  moveOnTable,
  nearestFit,
  orientOnTable,
  pickPiece,
  placeAtPointer,
  placementPose,
  projectPoint,
  raisedPose,
  sameGroup,
  snapRadii,
  transform,
  turnOnTable,
  type Fit,
  type TableGroup,
  type ViewAngle,
} from './table'
import { tableBounds, TableSurface } from './TableSurface'
import { usePanelSize } from './usePanelSize'
import { centroid, sharedSeam, type Seam, type Vec3 } from './vessel'

type Gesture = {
  mode: 'move' | 'turn' | 'orbit'
  start?: TableGroup
  origin: [number, number]
  view: ViewAngle
  touch: boolean
  dx: number
  dy: number
  draft?: TableGroup
}
type Pending = { group: TableGroup; token: number }
const tableCenter: Vec3 = [0, 0.42, 0]
const turnStep = Math.PI / 12
const turnKeys: Record<string, [Axis, number]> = {
  a: ['Y', -1], d: ['Y', 1],
  w: ['X', -1], s: ['X', 1],
  q: ['Z', -1], e: ['Z', 1],
}
const groupLabel = (ids: number[]) =>
  ids.length === 1 ? pieces[ids[0]].id : pieces[ids[0]].id + ' +' + (ids.length - 1)

function Worktable({ state, act }: Game) {
  const box = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const { w, h } = usePanelSize(box)
  const [view, setView] = useState(homeView),
    [zoom, setZoom] = useState(1),
    [lastPivot, setLastPivot] = useState<Vec3>()
  const [chosen, choose] = useState(state.onTable?.at(-1))
  const [transferring, setTransferring] = useState(false)
  const [handlingTable, setHandlingTable] = useState(false),
    [draft, setDraft] = useState<TableGroup>(),
    [lifting, setLifting] = useState(false)
  const [pending, setPending] = useState<Record<number, Pending>>({}),
    sequence = useRef(0)
  const [rotating, setRotating] = useState(false),
    [axis, setAxis] = useState<Axis>('Y'),
    [angle, setAngle] = useState<number>()
  const spinning = angle !== undefined
  const [aim, setAim] = useState<'mouse' | 'touch' | null>(null),
    [notice, setNotice] = useState('')
  const shownFit = useRef<Fit | undefined>(undefined)
  const [joinedEdge, setJoinedEdge] = useState<Seam>()
  const lastJoin = useRef(state.joins.length)
  const recent = state.joins.at(-1)
  useEffect(() => {
    if (!recent || state.joins.length === lastJoin.current) return
    lastJoin.current = state.joins.length
    setJoinedEdge(sharedSeam([recent.a], [recent.b]))
    const timer = window.setTimeout(() => setJoinedEdge(undefined), 1250)
    return () => window.clearTimeout(timer)
  }, [state.joins.length, recent?.a, recent?.b])
  const gesture = useRef<Gesture | null>(null)
  const base = useMemo(() => visibleGroups(state), [state])
  const groups = useMemo(
    () =>
      base.map((group) => {
        if (draft && sameGroup(group.ids, draft.ids)) return draft
        const local = pending[group.ids[0]]?.group
        return local && sameGroup(local.ids, group.ids) ? local : group
      }),
    [base, draft, pending],
  )
  const selectedGroup = groups.find((g) => chosen !== undefined && g.ids.includes(chosen)) ?? groups[0]
  const selected = chosen !== undefined && selectedGroup?.ids.includes(chosen) ? chosen : selectedGroup?.ids[0]
  const pivot = useMemo(() => selectedGroup
    ? transform(centroid(selectedGroup.ids), selectedGroup.pose) : tableCenter, [selectedGroup])
  const focus = rotating ? pivot : lastPivot
  const camera = useMemo(() => {
    const base: Camera = {
      center: tableCenter,
      ...view,
      scale: zoom * Math.min(0.238, w / h / 8.35, 1 / (4.2 + 2.5 * Math.abs(Math.sin(view.yaw)))),
    }
    return focus ? keepRingsInView(base, focus, w, h) : base
  }, [view, zoom, w, h, focus])
  const unit = camera.scale * h
  const fit = useMemo(
    () => aim && selectedGroup ? nearestFit(selectedGroup, groups, view, snapRadii(unit, aim === 'touch'), shownFit.current) : undefined,
    [aim, selectedGroup, groups, view, unit],
  )
  useLayoutEffect(() => {
    shownFit.current = fit
  }, [fit])
  const display = useMemo(() => {
    if (angle) return groups.map((g) =>
      g === selectedGroup ? { ...g, pose: turnAround(g, view, axis, angle) } : g,
    )
    if (lifting && draft) return groups.map((g) => (g === draft ? { ...g, pose: raisedPose(g.pose, view) } : g))
    return groups
  }, [angle, axis, selectedGroup, lifting, draft, groups, view])
  const frame: Frame = useMemo(
    () => ({ camera, parts: display, lines: joinedEdge && !fit ? [joinedEdge] : [] }),
    [camera, display, fit, joinedEdge],
  )
  // 旋转预览时以按下时的投影为准，陶片贴桌高度的变化不会把手柄从指针下移走。
  const labels = useMemo(() => groups.map((g) => ({ g, b: tableBounds(g, camera, w, h) })), [groups, camera, w, h])
  const bounds = labels.find(({ g }) => g === selectedGroup)?.b ?? { left: 0, right: 0, top: 0, bottom: 0 }
  const [cx, cy] = projectPoint(pivot, camera, w, h)
  const extent = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top)
  // 下缘尽量留出编号和按钮的位置，尤其是 1366×768 的第二排陶片。
  const below = h - cy - 42
  const available = Math.min(cx - 8, w - cx - 8, cy - 8, below >= 56 ? below : h - cy - 8)
  const radius = clamp(extent * 0.59 + 9, 56, Math.max(56, available))
  const tagBottom = rotating ? Math.max(bounds.bottom, cy + radius) : bounds.bottom
  const tagTop = rotating ? Math.min(bounds.top, cy - radius) : bounds.top
  const tagY = tagBottom + 40 <= h ? tagBottom + 6 : tagTop - 36
  const tagX = clamp((bounds.left + bounds.right) / 2, 66, w - 66)
  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (!gesture.current && !spinning) {
        setAim(null)
        setZoom((z) => clamp(z * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0017), 0.65, 2.25))
      }
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [spinning])
  function drop(group: TableGroup, match?: Fit) {
    const key = group.ids[0],
      token = ++sequence.current
    const action: Extract<Action, { type: 'table-drop' }> = {
      type: 'table-drop',
      ids: group.ids,
      pose: group.pose,
    }
    if (match) {
      const { seam, target } = match,
        first = group.ids.includes(seam.a)
      action.fit = {
        moving: first ? seam.a : seam.b,
        anchor: first ? seam.b : seam.a,
        target: target.ids,
        view: { ...view },
        tolerance: match.tolerance,
      }
    }
    setPending((old) => ({ ...old, [key]: { token, group } }))
    void act(action).finally(() =>
      setPending((old) => {
        if (old[key]?.token !== token) return old
        const next = { ...old }
        delete next[key]
        return next
      }),
    )
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (spinning || transferring) return false
    const r = e.currentTarget.getBoundingClientRect()
    const hit = pickPiece(groups, camera, w, h, e.clientX - r.left, e.clientY - r.top)
    if (hit === undefined && e.button === 2) return false
    const group = hit === undefined ? undefined : groups.find((g) => g.ids.includes(hit))
    closeRotation()
    setHandlingTable(true)
    if (hit !== undefined) choose(hit)
    setJoinedEdge(undefined)
    gesture.current = {
      mode: !group ? 'orbit' : e.button === 2 ? 'turn' : 'move',
      start: group,
      origin: [e.clientX - r.left, e.clientY - r.top],
      view,
      touch: e.pointerType === 'touch',
      dx: 0,
      dy: 0,
    }
    setAim(null)
    shownFit.current = undefined
    setNotice('')
    return true
  }
  function move(dx: number, dy: number) {
    const g = gesture.current
    if (!g) return
    g.dx += dx
    g.dy += dy
    if (!g.draft && Math.abs(g.dx) + Math.abs(g.dy) < 3) return
    if (g.mode === 'orbit') {
      setView({ yaw: g.view.yaw + g.dx * 0.007, pitch: clamp(g.view.pitch + g.dy * 0.006, 0.58, 1.39) })
      return
    }
    const start = g.start!
    const pose =
      g.mode === 'turn'
        ? turnOnTable(start, g.view, g.dx * 0.008, g.dy * 0.008)
        : moveOnTable(start, g.dx / unit, g.dy / unit, g.view)
    g.draft = { ids: start.ids, pose }
    setDraft(g.draft)
    setLifting(g.mode === 'move')
    setAim(g.mode === 'move' ? (g.touch ? 'touch' : 'mouse') : null)
  }
  function end(inside: boolean) {
    const g = gesture.current
    gesture.current = null
    if (!g) return
    setHandlingTable(false)
    if (g.draft) {
      const shown = shownFit.current
      const candidate = inside && g.mode === 'move' && shown
        ? nearestFit(g.draft, groups, g.view, snapRadii(unit, g.touch), shown)
        : undefined
      const match = shown && candidate?.seam === shown.seam && sameGroup(candidate.target.ids, shown.target.ids)
        ? candidate : undefined
      if (inside && g.mode === 'move' && !match) {
        const others = groups.filter((group) => !group.ids.includes(g.draft!.ids[0]))
        const hit = pickPiece(others, camera, w, h, g.origin[0] + g.dx, g.origin[1] + g.dy)
        const target = others.find((group) => hit !== undefined && group.ids.includes(hit))
        if (target)
          setNotice(
            sharedSeam(g.draft.ids, target.ids)
              ? '两组陶片已经靠近。沿断缘轻移，等两段边缘同时亮起再松手。'
              : '这两组没有共享断口。可以并排观察纹带，再试另一片。',
          )
      }
      drop(g.draft, match)
    }
    setDraft(undefined)
    setLifting(false)
    setAim(null)
  }
  function select(id: number) {
    if (spinning || gesture.current) return
    closeRotation()
    choose(id)
    setJoinedEdge(undefined)
    setAim(null)
    setNotice('')
    const group = groups.find((g) => g.ids.includes(id))
    if (group) reveal(group)
    canvas.current?.focus({ preventScroll: true })
  }
  function reveal(group: TableGroup) {
    const center = transform(centroid(group.ids), group.pose)
    const [x, y] = projectPoint(center, camera, w, h)
    if (Math.min(x, w - x, y, h - y) < 52) setLastPivot(center)
  }
  function transfer(action: Extract<Action, { type: 'table-take' | 'table-return' }>) {
    setTransferring(true)
    void act(action).finally(() => setTransferring(false))
  }
  function take(ids: number[], point?: TrayPoint) {
    if (gesture.current || spinning || transferring || state.onTable?.includes(ids[0])) return
    const rect = canvas.current!.getBoundingClientRect()
    if (point && (point.x < rect.left || point.x >= rect.right || point.y < rect.top || point.y >= rect.bottom)) return
    const group = { ids, pose: state.layout[ids[0]] }
    const pose = point
      ? placeAtPointer(group, camera, w, h, point.x - rect.left, point.y - rect.top)
      : placementPose(group, groups)
    select(ids[0])
    if (point && groups.length) {
      setNotice('已放上台面。再拖动台上的陶片试拼，两条金线亮起时松手。')
    }
    // 点取时可平移取景以看见新片，拖入时保持指针下的投影不动。
    if (!point) reveal({ ids, pose })
    transfer({ type: 'table-take', ids, pose })
  }
  function putBack() {
    if (!selectedGroup || gesture.current || spinning || transferring) return
    closeRotation()
    setAim(null)
    setJoinedEdge(undefined)
    setNotice('')
    const next = groups.find((g) => g !== selectedGroup)
    choose(next?.ids[0])
    if (next) reveal(next)
    else setLastPivot(undefined)
    transfer({ type: 'table-return', ids: selectedGroup.ids })
    canvas.current?.focus({ preventScroll: true })
  }
  function saveTurn(pose: TableGroup['pose']) {
    setAim(null)
    setJoinedEdge(undefined)
    setNotice('')
    drop({ ...selectedGroup, pose })
  }
  function turn(direction: Axis, angle: number) {
    saveTurn(turnAround(selectedGroup, view, direction, angle))
  }
  const closeRotation = useCallback(() => {
    if (!rotating) return
    // 收起后沿用刚才的取景，直接接着拖动时，指针下的陶片不会跳开。
    setLastPivot(camera.center === tableCenter ? undefined : pivot)
    setRotating(false)
    setAngle(undefined)
  }, [rotating, camera.center, pivot])
  useEffect(() => {
    if (!rotating) return
    // 缩放按钮在达到上下限时会失焦。此时仍能按 Esc 收起，操作手册等弹窗优先处理。
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      closeRotation()
      canvas.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [rotating, closeRotation])
  function toggleRotation() {
    if (gesture.current || spinning) return
    if (rotating) return closeRotation()
    setAim(null)
    setNotice('')
    setJoinedEdge(undefined)
    setRotating(true)
  }
  function keyboard(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'Escape') {
      if (gesture.current) end(false)
      else setAim(null)
      return
    }
    if (!selectedGroup || transferring || gesture.current || spinning || e.altKey || e.ctrlKey || e.metaKey) return
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-0.12, 0],
      ArrowRight: [0.12, 0],
      ArrowUp: [0, -0.12],
      ArrowDown: [0, 0.12],
    }
    const step = directions[e.key],
      rotation = turnKeys[e.key.toLowerCase()]
    if (e.key === 'Enter') {
      if (e.target !== canvas.current) return
      e.preventDefault()
      closeRotation()
      const match = nearestFit(selectedGroup, groups, view, snapRadii(unit, false), shownFit.current)
      if (match) drop(selectedGroup, match)
      setAim(null)
      setNotice(match ? '' : '还未靠近相配的断口。可以转一转陶片，看看断缘两侧的纹带。')
    } else if (rotation) {
      e.preventDefault()
      setAxis(rotation[0])
      turn(rotation[0], rotation[1] * turnStep)
    } else if (step) {
      e.preventDefault()
      closeRotation()
      drop({ ...selectedGroup, pose: moveOnTable(selectedGroup, ...step, view) })
      setAim('mouse')
      setNotice('')
    }
  }
  const activePiece = pieces[selected]
  const groupCount = state.groups.length
  const empty = !groups.length
  function guidance() {
    if (rotating) return '拖动彩环旋转，点轴标切换微调方向。点空白处或按 Esc 收起。'
    if (!groupCount) return '登记出土位置并提取陶片后，就能在这里试拼。'
    if (empty) return groupCount === 1 ? '点取标本即可翻看。' : '先挑一片容易辨认的陶片，观察它的纹饰和断口。'
    if (fit) return pieces[fit.seam.a].id + ' 与 ' + pieces[fit.seam.b].id + ' 的断口吻合，' +
      (lifting ? '松手拼合。' : '按回车拼合。')
    if (notice) return notice
    if (joinedEdge && recent)
      return pieces[recent.a].id + ' 与 ' + pieces[recent.b].id + ' 已拼合，可以拿起整个片组继续。'
    if (groupCount === 1) return selectedGroup.ids.length > 1 ? '台上的陶片已经拼成一组。' : '这片已入室，可以先翻看。'
    if (groups.length === 1) return '再从标本盘取一组，沿黑彩找邻片。'
    return '沿黑彩找邻片，把断缘拖近。两条金线亮起时，半透明轮廓会标出松手后的落位。'
  }
  // The field chooses the next unfinished findspot when there is no requested map pin.
  const fieldUrl = new URL(location.href)
  fieldUrl.searchParams.delete('spot')
  fieldUrl.hash = 'field'
  return (
    <div className="mj-columns mj-bench">
      <section className="mj-table-panel" onKeyDown={keyboard}>
        <div className="mj-table-frame">
          <div className="mj-board" ref={box} data-camera-scale={camera.scale}>
            <TableSurface groups={display} camera={camera} w={w} h={h} />
            <ModelCanvas
              label="三维断口拼合工作台"
              frame={frame}
              canvasRef={canvas}
              drag={{ start, move, end, secondary: true }}
            />
            {empty && (
              <div className="mj-empty-mat">
                {groupCount ? (
                  <span>从<span className="mj-tray-side">右侧</span>标本盘取一片陶片，开始复原</span>
                ) : <span>拼合台等待标本</span>}
              </div>
            )}
            {fit && <FitPreview fit={fit} moving={selectedGroup} camera={camera} w={w} h={h} />}
            {labels.map(({ g, b }) => {
              const active = g === selectedGroup
              const x = (b.left + b.right) / 2
              return (
                <span
                  key={g.ids[0]}
                  className={'mj-piece-tag' + (active ? ' active' : '')}
                  style={active && !handlingTable
                    ? { left: tagX, top: clamp(tagY, 6, h - 36) }
                    : { left: x, top: b.bottom + 5 }}
                >
                  <span aria-hidden="true">{groupLabel(g.ids)}</span>
                  {active && !handlingTable && (
                    <button
                      className="mj-rotate"
                      aria-label={rotating ? '收起旋转' : '旋转'}
                      aria-expanded={rotating}
                      onClick={toggleRotation}
                    >
                      <Icon name={rotating ? 'close' : 'rotate'} size={14} />
                      {rotating ? '收起' : '旋转'}
                    </button>
                  )}
                </span>
              )
            })}
            {rotating && selectedGroup && (
              <RotationRings
                frame={{ cx, cy, radius }}
                axis={axis}
                dragging={spinning}
                select={setAxis}
                preview={setAngle}
                commit={turn}
              />
            )}
          </div>
        </div>
        <div className="mj-table-toolbar">
          {rotating && selectedGroup ? (
            <div className="mj-turn-actions" role="group" aria-label="旋转微调">
              <span className="mj-turn-axis" data-axis={axis}>
                <b>{axis}</b>
                {spinning ? <output aria-label="本次转角">{Math.round(angle * 180 / Math.PI)}°</output> : axisNames[axis]}
              </span>
              <button disabled={spinning} aria-label={axisNames[axis] + '减少 15°'} onClick={() => turn(axis, -turnStep)}>−15°</button>
              <button disabled={spinning} aria-label={axisNames[axis] + '增加 15°'} onClick={() => turn(axis, turnStep)}>+15°</button>
              <button disabled={spinning} onClick={() => turn('X', Math.PI)}><Icon name="flip" size={15} />翻面 180°</button>
              <button disabled={spinning} onClick={() => saveTurn(orientOnTable(selectedGroup, state.initialPoses[selectedGroup.ids[0]]))}>
                <Icon name="rotate" size={15} />摆正陶片
              </button>
            </div>
          ) : (
            <span>
              <Icon name={empty ? 'box' : 'compare'} size={16} />
              {empty ? (groupCount ? '点击取片 · 拖入只放置' : '等待陶片入室') : (
                <>
                  {groups.length === 1 ? '拖动陶片查看' : '拖动陶片试拼'} <i>·</i>
                  <span className="mj-turn-mouse">右拖转动</span>
                  <span className="mj-turn-touch">点「旋转」</span>
                </>
              )}
            </span>
          )}
          <div className="mj-table-view">
            <button
              aria-label="缩小拼合台"
              disabled={spinning || zoom <= 0.65}
              onClick={() => { setAim(null); setZoom((z) => Math.max(0.65, z / 1.2)) }}
            >
              −
            </button>
            <output aria-label="桌面缩放">{Math.round(zoom * 100)}%</output>
            <button
              aria-label="放大拼合台"
              disabled={spinning || zoom >= 2.25}
              onClick={() => { setAim(null); setZoom((z) => Math.min(2.25, z * 1.2)) }}
            >
              ＋
            </button>
            <button
              disabled={spinning}
              onClick={() => {
                setAim(null)
                setRotating(false)
                setLastPivot(undefined)
                setView(homeView)
                setZoom(1)
              }}
            >
              <Icon name="target" size={14} />
              全桌视角
            </button>
          </div>
        </div>
        <div className={'mj-feedback mj-fit-status' + (fit ? ' ready' : '')} role="status">
          <Icon name={fit ? 'compare' : joinedEdge ? 'check' : 'info'} size={17} />
          <span>
            {guidance()}
            {groupCount < 2 && <a className="mj-return-field" href={fieldUrl.href}>
              {groupCount ? '返回发掘现场，再取一片来比对' : '返回发掘现场'} <Icon name="chevron" size={14} />
            </a>}
          </span>
        </div>
      </section>
      <aside className="mj-aside">
        <SpecimenTray
          groups={state.groups} onTable={state.onTable ?? []} selected={selected}
          disabled={handlingTable || spinning || transferring} take={take} select={select}
        />
        {selectedGroup && (
          <section className="mj-panel mj-piece-note">
            <div className="mj-panel-head">
              <div>
                <small className="mj-kicker">{activePiece.id} · {state.finds[selected].record?.grid}</small>
                <h2>{activePiece.name}</h2>
              </div>
              <button className="mj-outline" disabled={handlingTable || spinning || transferring} onClick={putBack}>
                <Icon name="box" size={15} />放回标本盘
              </button>
            </div>
            <p>{activePiece.lesson}</p>
            {selectedGroup.ids.length > 1 && (
              <div className="mj-members">已拼片组
                {selectedGroup.ids.map((id) => (
                  <button key={id} aria-pressed={id === selected} onClick={() => select(id)}>{pieces[id].id}</button>
                ))}
              </div>
            )}
          </section>
        )}
        <details className="mj-table-help">
          <summary>桌面操作</summary>
          <p>
            从标本盘点取或拖入一片，点「在台」标本切换选中对象。点击「放回标本盘」可整组收好。
            点陶片编号旁的「旋转」，拖红环前后翻、绿环左右转、蓝环面内旋转。点轴标后可在下方微调 15°，也可翻面或摆正。
            拖空白处环绕，点 − 或 ＋ 缩放。用鼠标也可滚轮缩放，右拖陶片左右转或前后翻。
            选中台上标本后，方向键移动，A / D 左右转，W / S 前后翻，Q / E 面内旋转，回车拼合，Esc 取消试拼。
          </p>
        </details>
      </aside>
    </div>
  )
}
export function Bench(game: Game) {
  const label = useCaseLabel('majiayao')
  const { state } = game,
    count = state.finds.filter((f) => f.lifted).length,
    done = complete(state)
  return (
    <main className="wrap mj-main">
      <div className="mj-heading">
        <div>
          <span className="mj-kicker">{label} / 拼合实验台</span>
          <h1>{done ? '八片合拢，整壶复原' : count === 1 ? '翻看第一片陶片' : '沿断口拼回器形'}</h1>
        </div>
        <span className="mj-count">
          {count}/8 件入室 · {state.joins.length} 次拼合
        </span>
      </div>
      {done ? (
        <Restored state={state}>
          <a className="mj-text-btn" href="#archive">
            阅读本次复原案卷 <Icon name="chevron" size={15} />
          </a>
        </Restored>
      ) : (
        <Worktable {...game} />
      )}
      {!done && (
        <section className="mj-method">
          <h2>怎样认出两片原本相邻？</h2>
          <p>
            一件壶上会重复出现相似的旋纹。先沿彩线挑出可能相邻的两片，再侧过来看器壁能否接成平滑的弧面。
            最后看断口，一边的小凸齿应当正好落进另一边的缺口。即使遇到没有彩绘的底片，也能用后两条线索试拼。
          </p>
        </section>
      )}
    </main>
  )
}
