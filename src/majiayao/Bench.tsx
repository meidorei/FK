import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../icons'
import { useCaseLabel } from '../caseCatalog'
import { pieces } from './catalog'
import type { Game } from './Field'
import { Restored } from './Gallery'
import { complete, type Action } from './journal'
import { ModelCanvas } from './ModelView'
import type { Camera, Frame } from './render'
import {
  clamp,
  homeView,
  moveOnTable,
  nearestFit,
  pickPiece,
  raisedPose,
  sameGroup,
  tableGroups,
  turnOnTable,
  type Fit,
  type TableGroup,
  type ViewAngle,
} from './table'
import { tableBounds, TableSurface } from './TableSurface'
import { usePanelSize } from './usePanelSize'
import { sharedSeam, type Seam } from './vessel'

type Gesture = {
  mode: 'move' | 'turn' | 'orbit'
  start?: TableGroup
  origin: [number, number]
  view: ViewAngle
  dx: number
  dy: number
  draft?: TableGroup
}
type Pending = { group: TableGroup; token: number }
const groupLabel = (ids: number[]) =>
  ids.length === 1 ? pieces[ids[0]].id : pieces[ids[0]].id + ' +' + (ids.length - 1)

function Worktable({ state, act }: Game) {
  const box = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const { w, h } = usePanelSize(box)
  const [view, setView] = useState(homeView),
    [zoom, setZoom] = useState(1)
  const [chosen, choose] = useState(state.comparison?.moving ?? state.groups[0][0])
  const [draft, setDraft] = useState<TableGroup>(),
    [lifting, setLifting] = useState(false)
  const [pending, setPending] = useState<Record<number, Pending>>({}),
    sequence = useRef(0)
  const [aim, setAim] = useState(false),
    [notice, setNotice] = useState('')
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
  const base = useMemo(() => tableGroups(state.groups, state.layout), [state])
  const groups = useMemo(
    () =>
      base.map((group) => {
        if (draft && sameGroup(group.ids, draft.ids)) return draft
        const local = pending[group.ids[0]]?.group
        return local && sameGroup(local.ids, group.ids) ? local : group
      }),
    [base, draft, pending],
  )
  const selectedGroup = groups.find((g) => g.ids.includes(chosen)) ?? groups[0]
  const selected = selectedGroup.ids.includes(chosen) ? chosen : selectedGroup.ids[0]
  const fit = aim ? nearestFit(selectedGroup, groups, view) : undefined
  const camera: Camera = useMemo(
    () => ({
      center: [0, 0.42, 0],
      ...view,
      scale: zoom * Math.min(0.238, w / h / 8.35, 1 / (4.2 + 2.5 * Math.abs(Math.sin(view.yaw)))),
    }),
    [view, zoom, w, h],
  )
  const display = useMemo(
    () =>
      lifting && draft
        ? groups.map((g) => (g === draft ? { ...g, pose: raisedPose(g.pose, view) } : g))
        : groups,
    [lifting, draft, groups, view],
  )
  const frame: Frame = useMemo(
    () => ({ camera, parts: display, lines: fit ? [fit.seam] : joinedEdge ? [joinedEdge] : [] }),
    [camera, display, fit?.seam, joinedEdge],
  )
  const labels = useMemo(
    () => display.map((g) => ({ g, b: tableBounds(g, camera, w, h) })),
    [display, camera, w, h],
  )
  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (!gesture.current)
        setZoom((z) => clamp(z * Math.exp(-clamp(e.deltaY, -200, 200) * 0.0017), 0.65, 2.25))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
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
    const r = e.currentTarget.getBoundingClientRect()
    const hit = pickPiece(groups, camera, w, h, e.clientX - r.left, e.clientY - r.top)
    if (hit === undefined && e.button === 2) return false
    const group = hit === undefined ? undefined : groups.find((g) => g.ids.includes(hit))
    if (hit !== undefined) choose(hit)
    setJoinedEdge(undefined)
    gesture.current = {
      mode: !group ? 'orbit' : e.button === 2 ? 'turn' : 'move',
      start: group,
      origin: [e.clientX - r.left, e.clientY - r.top],
      view,
      dx: 0,
      dy: 0,
    }
    setAim(false)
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
    const start = g.start!,
      unit = camera.scale * h
    const pose =
      g.mode === 'turn'
        ? turnOnTable(start, g.dx * 0.012, g.dy * 0.012)
        : moveOnTable(start, g.dx / unit, g.dy / unit, g.view)
    g.draft = { ids: start.ids, pose }
    setDraft(g.draft)
    setLifting(g.mode === 'move')
    setAim(g.mode === 'move')
  }
  function end(inside: boolean) {
    const g = gesture.current
    gesture.current = null
    if (!g) return
    if (g.draft) {
      const match = inside && g.mode === 'move' ? nearestFit(g.draft, groups, g.view) : undefined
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
    setAim(false)
  }
  function select(id: number) {
    choose(id)
    setJoinedEdge(undefined)
    setAim(false)
    setNotice('')
    canvas.current?.focus({ preventScroll: true })
  }
  function keyboard(e: KeyboardEvent<HTMLCanvasElement>) {
    if (gesture.current) return
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-0.12, 0],
      ArrowRight: [0.12, 0],
      ArrowUp: [0, -0.12],
      ArrowDown: [0, 0.12],
    }
    const rotations: Record<string, [number, number, number]> = {
      a: [-0.18, 0, 0],
      d: [0.18, 0, 0],
      w: [0, -0.18, 0],
      s: [0, 0.18, 0],
      q: [0, 0, -0.18],
      e: [0, 0, 0.18],
    }
    const step = directions[e.key],
      turn = rotations[e.key.toLowerCase()]
    if (e.key === 'Enter') {
      e.preventDefault()
      const match = nearestFit(selectedGroup, groups, view)
      if (match) drop(selectedGroup, match)
      setAim(false)
      setNotice(match ? '' : '还未靠近相配的断口。可以转一转陶片，看看断缘两侧的纹带。')
    } else if (step || turn) {
      e.preventDefault()
      const pose = step ? moveOnTable(selectedGroup, ...step, view) : turnOnTable(selectedGroup, ...turn)
      drop({ ...selectedGroup, pose })
      setAim(!!step)
      setNotice('')
    }
  }
  const activePiece = pieces[selected]
  return (
    <div className="mj-columns mj-bench">
      <section className="mj-table-panel">
        <div className="mj-board" ref={box}>
          <TableSurface groups={display} camera={camera} w={w} h={h} />
          <ModelCanvas
            label="三维断口拼合工作台"
            frame={frame}
            canvasRef={canvas}
            keys={keyboard}
            drag={{ start, move, end, secondary: true }}
          />
          {labels.map(({ g, b }) => (
            <span
              key={g.ids[0]}
              aria-hidden="true"
              className={'mj-piece-tag' + (g.ids.includes(selected) ? ' active' : '')}
              style={{ left: (b.left + b.right) / 2, top: b.bottom + 5 }}
            >
              {groupLabel(g.ids)}
            </span>
          ))}
          <div className="mj-table-scale" aria-hidden="true">
            <i style={{ width: (camera.scale * h * 10) / 17 }} />
            10 cm
          </div>
        </div>
        <div className="mj-table-toolbar">
          <span>
            <Icon name="compare" size={16} /> 拖动陶片试拼 <i>·</i> 右键翻面
          </span>
          <div>
            <button
              aria-label="缩小拼合台"
              disabled={zoom <= 0.65}
              onClick={() => setZoom((z) => Math.max(0.65, z / 1.2))}
            >
              −
            </button>
            <output aria-label="桌面缩放">{Math.round(zoom * 100)}%</output>
            <button
              aria-label="放大拼合台"
              disabled={zoom >= 2.25}
              onClick={() => setZoom((z) => Math.min(2.25, z * 1.2))}
            >
              ＋
            </button>
            <button
              onClick={() => {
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
          <Icon name={fit ? 'compare' : recent ? 'check' : 'info'} size={17} />
          {fit
            ? pieces[fit.seam.a].id +
              ' 与 ' +
              pieces[fit.seam.b].id +
              ' 的断口吻合，' +
              (lifting ? '松手拼合。' : '按回车拼合。')
            : notice ||
              (recent
                ? pieces[recent.a].id + ' 与 ' + pieces[recent.b].id + ' 已拼合，可以拿起整个片组继续。'
                : '观察断缘两旁的黑彩走向，把相配的边缘拖近，金线亮起时松手。')}
        </div>
      </section>
      <aside className="mj-aside">
        <section className="mj-panel mj-tray">
          <div className="mj-panel-head">
            <h2>台上标本</h2>
            <span>{groups.length} 组</span>
          </div>
          <div className="mj-tray-pieces">
            {pieces.map(
              (piece, id) =>
                state.finds[id].lifted && (
                  <button
                    key={piece.id}
                    aria-label={'选中 ' + piece.id + ' ' + piece.name}
                    aria-pressed={selected === id}
                    onClick={() => select(id)}
                  >
                    {piece.id}
                    <small>{piece.name}</small>
                  </button>
                ),
            )}
          </div>
        </section>
        <section className="mj-panel mj-piece-note">
          <small className="mj-kicker">
            {activePiece.id} · {state.finds[selected].record?.grid}
          </small>
          <h2>{activePiece.name}</h2>
          <p>{activePiece.lesson}</p>
          {selectedGroup.ids.length > 1 && (
            <p className="mj-members">已拼片组　{selectedGroup.ids.map((id) => pieces[id].id).join(' / ')}</p>
          )}
          <button
            className="mj-text-btn"
            onClick={() => {
              drop({ ...selectedGroup, pose: turnOnTable(selectedGroup, 0, Math.PI) })
              select(selected)
            }}
          >
            <Icon name="flip" size={15} />
            翻看另一面
          </button>
        </section>
        <details className="mj-table-help">
          <summary>桌面操作</summary>
          <p>
            拖空白处环绕，滚轮缩放。用键盘时，先选台上标本，方向键移动，A / D 左右转，W / S 翻面，Q / E
            面内转，回车试拼。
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
          <h1>{done ? '八片合拢，整壶复原' : '沿断口拼回器形'}</h1>
        </div>
        <span className="mj-count">
          {count}/8 件入室 · {state.joins.length} 次拼合
        </span>
      </div>
      {done ? (
        <>
          <Restored />
          <a className="mj-text-btn" href="#archive">
            阅读本次复原案卷 <Icon name="chevron" size={15} />
          </a>
        </>
      ) : count ? (
        <Worktable {...game} />
      ) : (
        <section className="mj-empty">
          <Icon name="compare" size={32} />
          <h2>拼合台等待标本</h2>
          <p>在探点清土、登记并提取陶片，第一片入室后就能拿起来翻看。</p>
          <a className="btn primary" href="#field">
            返回发掘现场
          </a>
        </section>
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
