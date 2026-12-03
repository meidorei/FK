import type { CaseData, Layer, Spot } from './case'
import oldSurfaces from './excavation/surfaces-v1.json' with { type: 'json' }
import {
  exposedFraction,
  initialDepth,
  strokeField,
  validTrail,
  type BrushSize,
  type Sample,
  type Surface,
} from './excavation/brush'

export const BRUSH_STEPS = 6
export type Action =
  | { type: 'brush' | 'take'; id: string }
  | { type: 'sweep'; id: string; path: Sample[]; size: BrushSize; surfaceVersion?: 2 }
  | { type: 'photo'; id: string; image: string }
  | { type: 'record'; id: string; layer: Layer; note: string }
  | { type: 'pair'; a: string; b: string; marks?: EdgeMarks }
  | { type: 'close'; conclusion: 'linked' | 'insufficient'; note: string }
export type Entry = { uid: string; time: number; action: Action }
export type Run = { id: string; started: number; entries: Entry[] }
export type FieldRecord = { late: boolean; layer: Layer; note: string; spot?: Spot }
export type Find = {
  progress: number
  taken: boolean
  depth?: Uint8Array
  record?: FieldRecord
  photo?: string
}
export type EdgeMarks = Record<string, [number, number, number]>
export type Comparison = { a: string; b: string; verified: boolean; row?: number; marks?: EdgeMarks }
export type Result = {
  finds: Record<string, Find>
  comparisons: Comparison[]
  conclusion?: Extract<Action, { type: 'close' }>
}
export type ReplayPoint = { id: string; spot?: Spot }
export function uniqueId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}
export function emptyRun(): Run {
  return { id: uniqueId(), started: Date.now(), entries: [] }
}
export function samePair(a: string, b: string, x: string, y: string) {
  return (a === x && b === y) || (a === y && b === x)
}
export function replayPoints(result: Result, pair: Pick<Comparison, 'a' | 'b'>): ReplayPoint[] {
  return [pair.a, pair.b].map((id) => ({ id, spot: result.finds[id]?.record?.spot }))
}
export function hasMainLink(data: CaseData, result: Result) {
  return result.comparisons.some(
    (p) =>
      p.verified &&
      samePair(p.a, p.b, data.mainPair[0], data.mainPair[1]) &&
      replayPoints(result, p).every((point) => point.spot),
  )
}
function emptyResult(data: CaseData): Result {
  return {
    finds: Object.fromEntries(data.specimens.map((s) => [s.id, { progress: 0, taken: false }])),
    comparisons: [],
  }
}
// Replaying and appending use the same transition rules. A late note never gains a coordinate.
function apply(data: CaseData, result: Result, action: Action): boolean {
  if (result.conclusion) return false
  if (action.type === 'close') {
    if (!Object.values(result.finds).some((f) => f.taken)) return false
    if (action.conclusion === 'linked' && !hasMainLink(data, result)) return false
    result.conclusion = action
    return true
  }
  if (action.type === 'pair') {
    if (action.a === action.b || !result.finds[action.a]?.taken || !result.finds[action.b]?.taken)
      return false
    if (result.comparisons.some((p) => samePair(action.a, action.b, p.a, p.b))) return false
    const row = data.pairs.find((p) => p.ids.includes(action.a) && p.ids.includes(action.b))
    const marks: EdgeMarks = {}
    for (const id of [action.a, action.b]) {
      const p = action.marks?.[id]
      if (Array.isArray(p) && p.length === 3 && p.every((v) => Number.isFinite(v) && Math.abs(v) <= 2)) marks[id] = p
    }
    result.comparisons.push({ a: action.a, b: action.b, verified: !!row, row: row?.sourceRow,
      ...(Object.keys(marks).length ? { marks } : {}) })
    return true
  }
  const f = result.finds[action.id]
  const specimen = data.specimens.find((s) => s.id === action.id)
  if (!f || !specimen) return false
  if (action.type === 'sweep') {
    if (f.taken || !validTrail(action.path) || !['fine', 'broad'].includes(action.size)) return false
    const current = data.surfaces[action.id]
    const surface = action.surfaceVersion
      ? current
      : ((oldSurfaces as Record<string, Surface>)[action.id] ?? current)
    const base = f.depth ?? initialDepth(surface, f.progress)
    const next = strokeField(base, action.path, action.size)
    if (!next.some((v, i) => v !== base[i])) return false
    f.depth = next
    const start = exposedFraction(initialDepth(surface), surface)
    const fraction = exposedFraction(next, surface)
    const ratio = Math.max(0, (fraction - start) / (1 - start))
    f.progress =
      ratio >= 0.85 || f.progress === BRUSH_STEPS ? BRUSH_STEPS : Math.max(f.progress, ratio * BRUSH_STEPS)
    // An archived complete exposure stays complete when a pale area of the original matte is restored.
    if (!action.surfaceVersion && fraction === 1)
      for (const cell of current.footprint) next[cell] = Math.max(230, next[cell])
    return true
  }
  if (action.type === 'brush') {
    if (f.taken || f.progress >= BRUSH_STEPS) return false
    f.progress++
    return true
  }
  if (f.progress < BRUSH_STEPS) return false
  if (action.type === 'take') {
    if (f.taken) return false
    f.taken = true
    return true
  }
  if (action.type === 'photo') {
    if (f.taken || f.photo || !action.image.startsWith('data:image/')) return false
    f.photo = action.image
    return true
  }
  if (action.type === 'record') {
    if (f.record || ![1, 2, 3].includes(action.layer)) return false
    if (!f.taken && action.layer !== specimen.spot.layer) return false
    f.record = f.taken
      ? { late: true, layer: action.layer, note: action.note }
      : { late: false, layer: specimen.spot.layer, spot: { ...specimen.spot }, note: action.note }
    return true
  }
  return false
}
export function interpret(data: CaseData, run: Run): Result {
  const result = emptyResult(data)
  for (const e of run.entries) apply(data, result, e.action)
  return result
}
export function append(data: CaseData, run: Run, entry: Entry): Run {
  if (run.entries.some((e) => e.uid === entry.uid)) return run
  const action =
    entry.action.type === 'sweep' ? { ...entry.action, surfaceVersion: 2 as const } : entry.action
  return apply(data, interpret(data, run), action)
    ? { ...run, entries: [...run.entries, { ...entry, action }] }
    : run
}
