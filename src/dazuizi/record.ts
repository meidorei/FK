import { createNotebook } from '../notebook'
import { catalog } from './plan'

export { catalog }
export type Interpretation = 'storage' | 'insufficient'
export type Survey = {
  margins: number[]
  marginTurns?: Record<number, number>
  planMargins?: number[]
  planTurns?: Record<number, number>
  jars: number[]
  jarMarks?: Record<number, number>
  samples: number[]
  sampleNotes?: Record<number, string>
  conclusion?: Interpretation
  note: string
}
export type Observation =
  | { kind: 'margin'; index: number; turn?: number }
  | { kind: 'jar'; index: number }
  | { kind: 'sample'; index: number; detail?: string }
  | { kind: 'conclude'; answer: Interpretation; note: string }
export const blankSurvey = (): Survey => ({ margins: [], jars: [], samples: [], note: '' })
export function observe(state: Survey, action: Observation): Survey {
  if (action.kind === 'conclude') {
    if (!['storage', 'insufficient'].includes(action.answer) || !state.samples.length) return state
    if (action.answer === 'storage' && (state.margins.length < 4 || state.jars.length < 2)) return state
    return { ...state, conclusion: action.answer, note: action.note.trim().slice(0, 600) }
  }
  const field = action.kind === 'margin' ? 'margins' : action.kind === 'jar' ? 'jars' : 'samples'
  const limit = action.kind === 'margin' ? 4 : catalog.jars.length
  if (!Number.isInteger(action.index) || action.index < 0 || action.index >= limit) return state
  const alreadySaved = state[field].includes(action.index)
  if (alreadySaved) {
    const current =
      action.kind === 'margin'
        ? state.planMargins?.includes(action.index)
        : action.kind === 'jar'
          ? state.jarMarks?.[action.index] === catalog.jars[action.index].planMark
          : true
    if (current) return state
  }
  if (field === 'samples' && !state.jars.includes(action.index)) return state
  if (
    action.kind === 'margin' &&
    action.turn !== undefined &&
    (!Number.isFinite(action.turn) || action.turn < 0 || action.turn >= 1)
  )
    return state
  return {
    ...state,
    [field]: alreadySaved ? state[field] : [...state[field], action.index].sort((a, b) => a - b),
    ...(action.kind === 'margin' ? { planMargins: [...(state.planMargins ?? []), action.index].sort() } : {}),
    ...(action.kind === 'jar'
      ? { jarMarks: { ...state.jarMarks, [action.index]: catalog.jars[action.index].planMark } }
      : {}),
    ...(action.kind === 'margin' && action.turn !== undefined
      ? {
          marginTurns: {
            ...state.marginTurns,
            [action.index]: state.marginTurns?.[action.index] ?? action.turn,
          },
          planTurns: { ...state.planTurns, [action.index]: action.turn },
        }
      : {}),
    ...(action.kind === 'sample' && action.detail?.trim()
      ? { sampleNotes: { ...state.sampleNotes, [action.index]: action.detail.trim().slice(0, 180) } }
      : {}),
  }
}
const change = createNotebook<Survey>('tanfang-dazuizi-f3-v1', blankSurvey)
export const readSurvey = () => change((s) => s)
export const saveObservation = (action: Observation) => change((s) => observe(s, action))
