import { describe, expect, it } from 'vitest'
import { guidedTrail, initialDepth } from '../excavation/brush'
import { allPieces, centroid, fieldView, sharedSeam, stride, vessel } from './vessel'
import {
  applyEntry,
  blankState,
  complete,
  examine,
  groupFor,
  interpretJournal,
  mergeEntries,
  visibleGroups,
  type Action,
  type Entry,
  type State,
} from './journal'
import { pieces, museum } from './catalog'
import { defaultPose, homeView, identity, pickPiece, placementPose, transform, type TablePose } from './table'
import type { Vec3 } from './vessel'

const fitted = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 }
const send = (s: State, action: Action) => applyEntry(s, { time: 42, action })
function lift(s: State, id: number, entries: Entry[] = [], toTray?: true) {
  const surface = fieldView(id).surface
  function issue(action: Action) {
    const entry = { time: 100 + entries.length, action }
    expect(applyEntry(s, entry)).toBe(true)
    entries.push(entry)
  }
  for (let n = 0; n < 150 && s.finds[id].exposed < 100; n++)
    issue({ type: 'sweep', id, paths: [guidedTrail(s.finds[id].depth ?? initialDepth(surface), surface)] })
  expect(s.finds[id].exposed).toBe(100)
  issue({ type: 'record', id })
  issue({ type: 'lift', id, toTray })
}
describe('半山彩陶教学探方', () => {
  it('提取只进标本盘，手动逐片取放，盘中陶片不能移动或参与吸附', () => {
    const s = blankState(), entries: Entry[] = []
    const save = (action: Action) => {
      const entry = { time: entries.length, action }
      expect(applyEntry(s, entry)).toBe(true)
      entries.push(entry)
    }
    lift(s, 0, entries, true)
    lift(s, 1, entries, true)
    expect(visibleGroups(s)).toEqual([])
    const pose = placementPose({ ids: [0], pose: s.layout[0] }, [])
    const take: Action = { type: 'table-take', ids: [0], pose }
    expect(send(s, { ...take, ids: [2] })).toBe(false)
    expect(send(s, { ...take, ids: [0, 1] })).toBe(false)
    expect(send(s, { type: 'table-drop', ids: [0], pose })).toBe(false)
    save(take)
    expect(send(s, take)).toBe(false)
    const fit = { moving: 0, anchor: 1, target: [1], view: homeView }
    save({ type: 'table-drop', ids: [0], pose: s.layout[1], fit })
    expect(s.joins).toHaveLength(0)
    expect(visibleGroups(s)).toHaveLength(1)
    save({ type: 'table-take', ids: [1], pose: s.layout[1] })
    expect(s.joins).toHaveLength(0)
    save({ type: 'table-drop', ids: [0], pose: s.layout[1], fit })
    expect(visibleGroups(s).map((g) => g.ids)).toEqual([[0, 1]])
    expect(send(s, { type: 'table-return', ids: [1] })).toBe(false)
    const rotated = { ...s.layout[0], yaw: 1.38 }
    save({ type: 'table-drop', ids: [0, 1], pose: rotated })
    save({ type: 'table-return', ids: [0, 1] })
    expect(visibleGroups(s)).toEqual([])
    expect(send(s, { type: 'table-return', ids: [0, 1] })).toBe(false)
    expect(send(s, { type: 'table-drop', ids: [0, 1], pose })).toBe(false)
    expect(interpretJournal({ entries })).toEqual(s)
    const returned = placementPose({ ids: [0, 1], pose: s.layout[0] }, [])
    expect(returned.yaw).toBe(rotated.yaw)
    save({ type: 'table-take', ids: [0, 1], pose: returned })
    lift(s, 2, entries, true)
    expect(visibleGroups(s)).toEqual([{ ids: [0, 1], pose: returned }])
    expect(s.joins).toHaveLength(1)
    expect(interpretJournal({ entries })).toEqual(s)
  })
  it('旧版新增入室陶片避开已占用的摆位，先前移动的陶片留在原处', () => {
    const state = blankState()
    lift(state, 0)
    const pose = state.layout[0],
      old = transform(centroid([0]), pose)
    const seat = transform(centroid([1]), defaultPose([1]))
    const placed: TablePose = {
      ...pose,
      offset: [pose.offset[0] + seat[0] - old[0], pose.offset[1], pose.offset[2] + seat[2] - old[2]],
    }
    expect(send(state, { type: 'table-drop', ids: [0], pose: placed })).toBe(true)
    lift(state, 1)
    const newCenter = transform(centroid([1]), state.layout[1])
    expect(Math.hypot(newCenter[0] - seat[0], newCenter[2] - seat[2])).toBeGreaterThan(1.4)
    expect(state.layout[0]).toEqual(placed)
  })
  it('旧案卷中的提取和拼合可接着落桌，新的片组位置通过同一案卷恢复', () => {
    const entries: Entry[] = [],
      s = blankState()
    for (const id of [0, 1, 2]) lift(s, id, entries)
    function save(action: Action) {
      const entry = { time: entries.length + 1000, action }
      expect(applyEntry(s, entry)).toBe(true)
      entries.push(entry)
    }
    save({ type: 'join', anchor: 1, moving: 0, pose: fitted })
    const old = interpretJournal({ entries })
    expect(groupFor(old, 0)).toEqual([0, 1])
    expect(visibleGroups(old)).toEqual([])
    const pose = { ...defaultPose([2]), offset: [0, 0.8, -1.2] as Vec3 }
    save({ type: 'table-drop', ids: [2], pose })
    save({
      type: 'table-drop',
      ids: [0, 1],
      pose,
      fit: { moving: 1, anchor: 2, target: [2], view: homeView },
    })
    expect(s.groups).toEqual([[0, 1, 2]])
    expect(s.joins.map((j) => [j.a, j.b])).toEqual([
      [0, 1],
      [1, 2],
    ])
    const justJoined = s.layout[0]
    save({ type: 'table-drop', ids: [0, 1, 2], pose: { ...justJoined, yaw: justJoined.yaw + 0.5 } })
    expect(s.initialPoses[0]).toEqual(justJoined)
    expect(interpretJournal({ entries })).toEqual(s)
    expect(send(s, { type: 'table-drop', ids: [1], pose })).toBe(false)
  })
  it('远处、无对应断口或已经换组的目标不能吸附，取消拖动只保存位置', () => {
    const s = blankState()
    for (const id of [0, 1, 5]) lift(s, id)
    const pose = defaultPose([0])
    const tryFit = (id: number, target: number[]) =>
      send(s, { type: 'table-drop', ids: [id], pose, fit: { moving: id, anchor: 0, target, view: homeView } })
    expect(tryFit(5, [0])).toBe(true)
    expect(tryFit(1, [0, 5])).toBe(true)
    expect(
      send(s, {
        type: 'table-drop',
        ids: [1],
        pose: { ...pose, offset: [5, 1, 3] },
        fit: { moving: 1, anchor: 0, target: [0], view: homeView },
      }),
    ).toBe(true)
    expect(send(s, { type: 'table-drop', ids: [1], pose })).toBe(true)
    expect(s.joins).toHaveLength(0)
    expect(s.layout[1]).toEqual(pose)
    expect(send(s, { type: 'table-drop', ids: [7], pose })).toBe(false)
  })
  it('同一次放下按记录的容差回放，缺省、过小或无效容差只留下移动', () => {
    const entries: Entry[] = [], s = blankState()
    for (const id of [1, 2]) lift(s, id, entries)
    entries.push({ time: 200, action: { type: 'table-drop', ids: [2], pose: identity } })
    const pose: TablePose = { ...identity, offset: [0.46, 0, 0] }
    const fit = { moving: 1, anchor: 2, target: [2], view: { yaw: 0, pitch: 0 } }
    function replay(tolerance?: number) {
      const drop: Action = { type: 'table-drop', ids: [1], pose, fit: tolerance === undefined ? fit : { ...fit, tolerance } }
      return interpretJournal({ entries: [...entries, { time: 201, action: drop }] })
    }
    expect(replay(0.4).groups).toEqual([[1, 2]])
    for (const radius of [undefined, 0.36, -1, 8, NaN]) {
      const old = replay(radius)
      expect(old.joins).toHaveLength(0)
      expect(old.layout[1]).toEqual(pose)
    }
  })
  it('重叠时点中镜头前的可见三角面，空白处留下环绕操作', () => {
    const camera = { center: [0, 0, 0] as Vec3, yaw: 0, pitch: 0.55, scale: 0.2 }
    function inRay(id: number, distance: number) {
      const v = vessel().meshes[id].vertices
      const center = [0, 1, 2].map((k) => (v[k] + v[stride + k] + v[2 * stride + k]) / 3)
      const pose: TablePose = {
        ...identity,
        offset: [
          -center[0],
          distance * Math.sin(camera.pitch) - center[1],
          distance * Math.cos(camera.pitch) - center[2],
        ],
      }
      return { ids: [id], pose }
    }
    const far = inRay(2, -2.3),
      near = inRay(3, 2.3)
    for (const group of [far, near]) expect(pickPiece([group], camera, 800, 400, 400, 200)).toBe(group.ids[0])
    expect(pickPiece([near, far], camera, 800, 400, 400, 200)).toBe(3)
    expect(pickPiece([far, near], camera, 800, 400, 10, 10)).toBeUndefined()
  })
  it('刷新前后的待写入操作只重放一次，依次恢复笔画与片组位置', () => {
    const id = 1,
      surface = fieldView(id).surface
    const entry = {
      uid: 'first-sweep',
      time: 12,
      action: { type: 'sweep' as const, id, paths: [guidedTrail(initialDepth(surface), surface)] },
    }
    const j = mergeEntries({ entries: [] }, [entry, entry])
    expect(j.entries).toEqual([entry])
    expect(mergeEntries(j, [entry])).toBe(j)
    expect(interpretJournal(j).finds[id].exposed).toBeGreaterThan(0)
    const field = blankState(),
      entries: Entry[] = []
    for (const piece of [0, 1]) lift(field, piece, entries)
    const take = {
      uid: 'picked',
      time: 21,
      action: { type: 'place' as const, anchor: 0, moving: 1, pose: { ...fitted, yaw: 24 } },
    }
    const turn = {
      uid: 'turned',
      time: 22,
      action: { ...take.action, pose: { ...take.action.pose, yaw: 12 } },
    }
    const beforeReload = mergeEntries({ entries }, [take])
    const resumed = mergeEntries(beforeReload, [take, turn, turn])
    expect(resumed.entries.length).toBe(entries.length + 2)
    expect(interpretJournal(resumed).comparison?.pose.yaw).toBe(12)
  })
  it('每条共享断缘在两块陶片上使用相同的三维坐标，所有部件连通', () => {
    const model = vessel()
    expect(model.meshes).toHaveLength(8)
    expect(new Set(pieces.map((p) => p.grid)).size).toBe(8)
    expect(museum.accession).toBe('1992.165.9')
    const key = (x: number, y: number, z: number) => [x, y, z].map((n) => n.toFixed(5)).join(',')
    const edges = model.meshes.map(({ vertices: v }) => {
      const result = new Set<string>()
      for (let i = 0; i < v.length; i += stride) if (v[i + 8] === 2) result.add(key(v[i], v[i + 1], v[i + 2]))
      return result
    })
    for (const s of model.seams)
      for (let i = 0; i < s.lines.length; i += 3) {
        const p = key(s.lines[i], s.lines[i + 1], s.lines[i + 2])
        expect(edges[s.a].has(p) && edges[s.b].has(p)).toBe(true)
      }
    let reached = [0]
    for (let i = 0; i < 8; i++)
      reached = allPieces.filter((id) => reached.includes(id) || sharedSeam(reached, [id]))
    expect(reached).toEqual(allPieces)
    for (const id of allPieces) expect(fieldView(id).surface.footprint.length).toBeGreaterThan(100)
  })
  it('记录缺失、未出露、错误角度、错误距离和不相邻均不能形成拼合', () => {
    const s = blankState()
    expect(send(s, { type: 'record', id: 0 })).toBe(false)
    expect(send(s, { type: 'lift', id: 0 })).toBe(false)
    for (const id of [0, 1, 5]) lift(s, id)
    s.finds[5].lifted = false
    expect(send(s, { type: 'join', anchor: 1, moving: 5, pose: fitted })).toBe(false)
    s.finds[5].lifted = true
    for (const [anchor, moving, pose] of [
      [0, 5, fitted],
      [0, 1, { ...fitted, yaw: 22 }],
      [0, 1, { ...fitted, x: 0.4 }],
      [0, 1, { ...fitted, pitch: NaN }],
    ] as const) {
      expect(typeof examine(s, { anchor, moving, pose })).toBe('string')
      expect(send(s, { type: 'join', anchor, moving, pose })).toBe(false)
    }
    expect(s.joins).toHaveLength(0)
  })
  it.each([false, true])('八块能按不同顺序复原，刷新后同一份记录可重放 %s', (reverse) => {
    const entries: Entry[] = [],
      s = blankState()
    for (const i of allPieces) lift(s, i, entries)
    const seams = reverse ? [...vessel().seams].reverse() : vessel().seams
    for (const seam of seams) {
      if (groupFor(s, seam.a) === groupFor(s, seam.b)) continue
      const entry: Entry = {
        time: 900 + entries.length,
        action: { type: 'join', anchor: seam.b, moving: seam.a, pose: fitted },
      }
      expect(applyEntry(s, entry)).toBe(true)
      entries.push(entry)
    }
    expect(complete(s)).toBe(true)
    expect(s.groups).toEqual([allPieces])
    expect(s.joins).toHaveLength(7)
    const replay = interpretJournal({ entries })
    expect(replay).toEqual(s)
  })
})
