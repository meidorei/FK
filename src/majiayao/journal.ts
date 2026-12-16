import { exposurePercent, initialDepth, strokeField, validTrail, type Sample } from '../excavation/brush'
import { createNotebook } from '../notebook'
import { uniqueId } from '../investigation'
import { pieces } from './catalog'
import { allPieces, fieldView, sharedSeam, type Seam } from './vessel'
import {
  arrivalPose,
  defaultPose,
  fitDistance,
  joinedGroup,
  sameGroup,
  tableGroups,
  type TablePose,
  type ViewAngle,
} from './table'

export type Pose = { x: number; y: number; yaw: number; pitch: number; roll: number }
export type Comparison = { anchor: number; moving: number; pose: Pose }
export type Action =
  | { type: 'sweep'; id: number; paths: Sample[][] }
  | { type: 'record'; id: number; spot?: { grid: string; depth: number } }
  | { type: 'lift'; id: number; toTray?: true }
  | { type: 'table-take'; ids: number[]; pose: TablePose }
  | { type: 'table-return'; ids: number[] }
  | ({ type: 'place' | 'join' } & Comparison)
  | {
      type: 'table-drop'
      ids: number[]
      pose: TablePose
      fit?: { moving: number; anchor: number; target: number[]; view: ViewAngle; tolerance?: number }
    }
export type Entry = { uid?: string; time: number; action: Action }
export type Journal = { entries: Entry[] }
type Find = {
  depth?: Uint8Array
  exposed: number
  record?: { grid: string; depth: number; time: number }
  lifted: boolean
}
export type State = {
  finds: Find[]
  groups: number[][]
  // 旧案卷没有取放记录，仍按原规则回放，打开新版工作台时从空台开始。
  onTable?: number[]
  layout: Record<number, TablePose>
  initialPoses: Record<number, TablePose>
  joins: { a: number; b: number; time: number }[]
  comparison?: Comparison
}
export const key = 'tanfang-majiayao-v1'
export const changeJournal = createNotebook<Journal>(key, () => ({ entries: [] }))
const validId = (id: number) => Number.isInteger(id) && id >= 0 && id < pieces.length
const validPose = (p: Pose) => p && [p.x, p.y, p.yaw, p.pitch, p.roll].every(Number.isFinite)
export const groupFor = (s: State, id: number) => s.groups.find((g) => g.includes(id)) ?? []
export const visibleGroups = (s: State) =>
  tableGroups(s.groups.filter((ids) => s.onTable?.includes(ids[0])), s.layout)
export const complete = (s: State) => s.groups.some((g) => g.length === pieces.length)
export const degrees = (a: number) => (((a % 360) + 540) % 360) - 180
export const blankState = (): State => ({
  finds: allPieces.map(() => ({ exposed: 0, lifted: false })),
  groups: [],
  layout: {},
  initialPoses: {},
  joins: [],
})
export function examine(s: State, c: Comparison) {
  if (!validPose(c.pose)) return '片组位置无效，请重新放置。'
  if (!s.finds[c.anchor]?.lifted || !s.finds[c.moving]?.lifted) return '先提取两块陶片。'
  const a = groupFor(s, c.anchor),
    b = groupFor(s, c.moving)
  if (a === b) return '这两片已经接在一起。'
  const seam = sharedSeam(a, b)
  if (!seam) return '两组没有共享断口，换一块比较。'
  if ([c.pose.yaw, c.pose.pitch, c.pose.roll].some((a) => Math.abs(degrees(a)) > 7))
    return '断面方向仍有夹角，转动活动片组再试。'
  if (Math.hypot(c.pose.x, c.pose.y) > 0.115) return '方向相合，平移活动片组让两条断缘相接。'
  return seam
}
function mergeGroups(s: State, first: number[], second: number[], match: Seam, time: number) {
  const merged = joinedGroup({ ids: first, pose: s.layout[first[0]] ?? defaultPose(first) }, second)
  delete s.layout[first[0]]
  delete s.layout[second[0]]
  delete s.initialPoses[first[0]]
  delete s.initialPoses[second[0]]
  s.layout[merged.ids[0]] = merged.pose
  s.initialPoses[merged.ids[0]] = merged.pose
  s.groups = s.groups.filter((g) => g !== first && g !== second)
  s.groups.push(merged.ids)
  s.joins.push({ a: match.a, b: match.b, time })
  s.comparison = undefined
}
export function applyEntry(s: State, entry: Entry): boolean {
  const a = entry.action
  if (a.type === 'table-take' || a.type === 'table-return' || a.type === 'table-drop') {
    if (!Array.isArray(a.ids) || !a.ids.length || !validId(a.ids[0])) return false
    const group = groupFor(s, a.ids[0])
    if (!sameGroup(group, a.ids)) return false
    const key = group[0]
    if (a.type === 'table-return') {
      if (!s.onTable?.includes(key)) return false
      s.onTable = s.onTable.filter((id) => !group.includes(id))
      return true
    }
    if (a.type === 'table-drop' && s.onTable && !s.onTable.includes(key)) return false
    const p = a.pose
    if (
      !p ||
      !Array.isArray(p.offset) ||
      p.offset.length !== 3 ||
      !p.offset.every((n) => Number.isFinite(n) && Math.abs(n) < 12) ||
      ![p.yaw, p.pitch, p.roll].every(Number.isFinite)
    )
      return false
    if (a.type === 'table-take') {
      if (s.onTable?.includes(key)) return false
      s.onTable = [...(s.onTable ?? []), ...group]
      s.layout[key] = p
      return true
    }
    const fit = a.fit
    if (fit && group.includes(fit.moving) && validId(fit.anchor) && !group.includes(fit.anchor)) {
      const target = groupFor(s, fit.anchor)
      const seam = sharedSeam([fit.anchor], [fit.moving])
      if (
        target.length &&
        (!s.onTable || s.onTable.includes(fit.anchor)) &&
        sameGroup(target, fit.target) &&
        seam &&
        Number.isFinite(fit.view?.yaw) &&
        Number.isFinite(fit.view?.pitch) &&
        Number.isFinite(fitDistance(seam, p, s.layout[target[0]] ?? defaultPose(target), fit.view, fit.tolerance))
      ) {
        mergeGroups(s, target, group, seam, entry.time)
        return true
      }
    }
    s.layout[group[0]] = p
    return true
  }
  if (a.type === 'place' || a.type === 'join') {
    if (s.onTable) return false
    if (!validId(a.anchor) || !validId(a.moving) || !s.finds[a.anchor].lifted || !s.finds[a.moving].lifted)
      return false
    const first = groupFor(s, a.anchor),
      second = groupFor(s, a.moving)
    if (first === second || !validPose(a.pose)) return false
    if (a.type === 'place') {
      s.comparison = { anchor: a.anchor, moving: a.moving, pose: a.pose }
      return true
    }
    const match = examine(s, a)
    if (typeof match === 'string') return false
    mergeGroups(s, first, second, match, entry.time)
    return true
  }
  if (!('id' in a) || !validId(a.id)) return false
  const f = s.finds[a.id]
  if (f.lifted) return false
  if (a.type === 'sweep') {
    if (f.exposed === 100 || !a.paths.length || a.paths.length > 8 || !a.paths.every(validTrail)) return false
    const surface = fieldView(a.id).surface
    let depth = f.depth ?? initialDepth(surface)
    for (const path of a.paths) depth = strokeField(depth, path, 'broad')
    f.depth = depth
    f.exposed = exposurePercent(depth, surface)
    return true
  }
  if (f.exposed !== 100) return false
  if (a.type === 'record') {
    if (f.record) return false
    const spot = a.spot ?? pieces[a.id]
    f.record = { grid: spot.grid, depth: spot.depth, time: entry.time }
  } else if (a.type === 'lift') {
    if (!f.record) return false
    f.lifted = true
    if (a.toTray) s.onTable ??= []
    s.layout[a.id] = s.onTable ? defaultPose([a.id]) : arrivalPose(a.id, tableGroups(s.groups, s.layout))
    s.initialPoses[a.id] = s.layout[a.id]
    s.groups.push([a.id])
  } else return false
  return true
}
export function interpretJournal(journal: Journal) {
  const state = blankState()
  for (const e of journal.entries) applyEntry(state, e)
  return state
}
type PendingEntry = Entry & { uid: string }
const pendingKey = key + '-pending'
let memoryPending: PendingEntry[] = []
function readPending(): PendingEntry[] {
  try {
    const raw = changeJournal.session.getItem(pendingKey)
    return raw ? JSON.parse(raw) : memoryPending
  } catch {
    return memoryPending
  }
}
function keepPending(entries: PendingEntry[]) {
  memoryPending = entries
  try {
    if (entries.length) changeJournal.session.setItem(pendingKey, JSON.stringify(entries))
    else changeJournal.session.removeItem(pendingKey)
  } catch {
    // In a restricted tab IndexedDB can still commit the in-memory queue.
  }
}
// A refresh may interrupt an IndexedDB transaction after the user has already seen the change.
// IDs let the next page drain the tab's saved inputs exactly once, including a previously committed one.
export function mergeEntries(journal: Journal, batch: PendingEntry[]): Journal {
  const ids = new Set(journal.entries.map((e) => e.uid))
  const state = interpretJournal(journal),
    accepted: PendingEntry[] = []
  for (const e of batch) {
    if (ids.has(e.uid)) continue
    ids.add(e.uid)
    if (applyEntry(state, e)) accepted.push(e)
  }
  return accepted.length ? { entries: [...journal.entries, ...accepted] } : journal
}
async function flush(batch: PendingEntry[]) {
  const saved = await changeJournal((j) => mergeEntries(j, batch))
  const finished = new Set(batch.map((e) => e.uid))
  keepPending(readPending().filter((e) => !finished.has(e.uid)))
  return saved
}
export function readJournal() {
  const batch = readPending()
  return batch.length ? flush(batch) : changeJournal((s) => s)
}
export function writeAction(action: Action) {
  let saved = action
  if (action.type === 'record' && validId(action.id)) {
    const { grid, depth } = pieces[action.id]
    saved = { ...action, spot: { grid, depth } }
  }
  const batch = [...readPending(), { uid: uniqueId(), time: Date.now(), action: saved }]
  keepPending(batch)
  return flush(batch)
}
