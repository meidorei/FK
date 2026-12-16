import { createNotebook } from '../notebook'
import { cargoFinds, dating, findFor, stages, type Stage } from './catalog'
import { cols, coverage, rows, type Point } from './sediment'
import { blankDive, datum, reduceDive, validPose, type Pose, type DiveAction, type DiveLog } from './dive'
import { applyWork, newWork, reachable, type Work, type WorkAction } from './fieldwork'
import { referenceLine } from './baseline'

export type Hold = 'c8' | 'c11'
export type Action =
  | DiveAction
  | WorkAction
  | { type: 'brush'; find: string; cells: number[] }
  | { type: 'record'; find: string }
  | { type: 'place'; find: string; hold: Hold | null }
  | { type: 'checkCargo' }
  | { type: 'date'; find: string; stage: Stage }
  | { type: 'mark'; point: Point }
  | { type: 'note'; text: string }
export type Journal = { entries: Action[]; view?: Pose }
export interface Survey {
  dive: DiveLog
  work: Work
  cleared: Record<string, number[]>
  records: string[]
  placements: Record<string, Hold | null>
  cargoChecked: boolean
  dates: Record<string, Stage>
  mark: Point | null
  note: string
}
const blank = (): Survey => ({
  dive: blankDive(),
  work: newWork(),
  cleared: {},
  records: [],
  placements: {},
  cargoChecked: false,
  dates: {},
  mark: null,
  note: '',
})
export const ready = (state: Survey, id: string) => {
  const f = findFor(id)
  return !!f && coverage(f.shape, state.cleared[id] ?? []) === 1
}
export const correctCargo = (s: Survey) => cargoFinds.every((f) => s.placements[f.id] === f.station)
export const correctDates = (s: Survey) => dating.every((d) => s.dates[d.find] === d.stage)
export const museumComplete = (s: Survey) => s.cargoChecked && correctCargo(s) && correctDates(s) && !!s.mark
export const complete = (s: Survey) => !!s.work.handover
// Normalised coordinates in the published full CT plate, lower-left longitudinal section.
// The orange arrow points to the sloping dark interface at its tip (figure 4).
export function onCrack({ x, y }: Point) {
  return x >= 0.191 && x <= 0.277 && Math.abs(y - (0.747 + (x - 0.2) * 0.24)) <= 0.026
}
export function reduce(s: Survey, a: Action): Survey {
  switch (a.type) {
    case 'fieldwork': {
      const legacy = !a.version && !s.work.baseline && a.op === 'touch'
      // Earlier dives measured against a tape already on the bed. Preserve that coordinate frame.
      if (legacy && a.target === 'zero' && a.pose?.lamp && reachable(a.pose, datum))
        return { ...s, work: { ...s.work, baseline: referenceLine } }
      const previous =
        legacy && ['woodHook', 'rimHook', 'atB'].includes(a.target)
          ? { ...s.work, baseline: referenceLine }
          : s.work
      const { work } = applyWork(previous, s.dive, a)
      return work === previous ? s : { ...s, work }
    }
    case 'diveDatum':
    case 'diveMeasure':
    case 'diveScale':
    case 'divePhoto':
    case 'diveSketch': {
      const dive = reduceDive(s.dive, a)
      if (s.dive === dive) return s
      return {
        ...s,
        dive,
        work: dive.datum && !s.work.baseline ? { ...s.work, baseline: referenceLine } : s.work,
      }
    }
    case 'brush': {
      if (!findFor(a.find) || s.records.includes(a.find)) return s
      const old = s.cleared[a.find] ?? []
      const cells = new Set(old)
      for (const c of a.cells) if (Number.isInteger(c) && c >= 0 && c < cols * rows) cells.add(c)
      return cells.size === old.length ? s : { ...s, cleared: { ...s.cleared, [a.find]: [...cells] } }
    }
    case 'record':
      return !ready(s, a.find) || s.records.includes(a.find) ? s : { ...s, records: [...s.records, a.find] }
    case 'place':
      if (
        !s.records.includes(a.find) ||
        !cargoFinds.some((f) => f.id === a.find) ||
        (a.hold !== null && a.hold !== 'c8' && a.hold !== 'c11') ||
        (s.placements[a.find] ?? null) === a.hold
      )
        return s
      return { ...s, placements: { ...s.placements, [a.find]: a.hold }, cargoChecked: false }
    case 'checkCargo':
      return s.cargoChecked || !cargoFinds.every((f) => s.placements[f.id]) ? s : { ...s, cargoChecked: true }
    case 'date':
      if (
        !s.records.includes(a.find) ||
        !dating.some((d) => d.find === a.find) ||
        !stages.some((t) => t.id === a.stage) ||
        s.dates[a.find] === a.stage
      )
        return s
      return { ...s, dates: { ...s.dates, [a.find]: a.stage } }
    case 'mark':
      return onCrack(a.point) && (s.mark?.x !== a.point.x || s.mark?.y !== a.point.y)
        ? { ...s, mark: a.point }
        : s
    case 'note':
      return a.text.trim().slice(0, 800) === s.note ? s : { ...s, note: a.text.trim().slice(0, 800) }
    default:
      return s
  }
}
export const replay = (j: Journal) => j.entries.reduce(reduce, blank())
export const key = 'tanfang-nanhai-v1'
export const notebook = createNotebook<Journal>(key, () => ({ entries: [] }))
export const readJournal = () => notebook((j) => j)
export const writeView = (view: Pose) => notebook((j) => (validPose(view) ? { ...j, view } : j))
export const writeAction = (a: Action) =>
  notebook((j) => {
    const before = replay(j)
    return reduce(before, a) === before ? j : { ...j, entries: [...j.entries, a] }
  })
export type Act = (a: Action) => Promise<boolean>
