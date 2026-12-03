import { append, emptyRun, uniqueId, type Action, type Run } from './investigation'
import type { CaseData } from './case'
import { createNotebook } from './notebook'

interface Saved {
  active: string
  runs: Run[]
}
function initial(): Saved {
  const run = emptyRun()
  return { active: run.id, runs: [run] }
}
const change = createNotebook<Saved>('tanfang-h690-v1', initial)
export const readSaved = () => change((s) => s)
export function commit(data: CaseData, runId: string, action: Action) {
  const entry = { uid: uniqueId(), time: Date.now(), action }
  return change((s) => {
    const index = s.runs.findIndex((r) => r.id === runId)
    if (index < 0) return s
    const run = append(data, s.runs[index], entry)
    if (run === s.runs[index]) return s
    const runs = s.runs.slice()
    runs[index] = run
    return { ...s, runs }
  })
}
export const startRun = () =>
  change((s) => {
    const run = emptyRun()
    return { active: run.id, runs: [run, ...s.runs] }
  })
export const chooseRun = (id: string) =>
  change((s) => (s.runs.some((r) => r.id === id) ? { ...s, active: id } : s))
export type { Saved }
