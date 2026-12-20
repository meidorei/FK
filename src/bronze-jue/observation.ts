export type PartId = 'spout' | 'tail' | 'handle' | 'pillars' | 'legs' | 'decor'

export type ObservationState = {
  identified: PartId[]
  selected: PartId | null
}

export const ALL_PARTS: readonly PartId[] = ['spout', 'tail', 'handle', 'pillars', 'legs', 'decor']

export const PART_NAMES: Record<PartId, string> = {
  spout: '流',
  tail: '尾',
  handle: '鋬',
  pillars: '柱',
  legs: '三足',
  decor: '纹饰带',
}

export function initialObservation(): ObservationState {
  return { identified: [], selected: null }
}

export function identifyPart(state: ObservationState, part: PartId): ObservationState {
  if (state.identified.includes(part)) {
    return { ...state, selected: part }
  }
  return { ...state, identified: [...state.identified, part], selected: part }
}

export function selectPart(state: ObservationState, part: PartId): ObservationState {
  return { ...state, selected: part }
}

export function isComplete(state: ObservationState): boolean {
  return state.identified.length === ALL_PARTS.length
}

export function evidenceOf(state: ObservationState): string {
  const identified = state.identified.length
    ? state.identified.map((p) => PART_NAMES[p]).join('、')
    : '尚未识别任何部位'
  return `已识别部位：${identified}（${state.identified.length}/${ALL_PARTS.length}）`
}