import { describe, expect, it } from 'vitest'
import {
  ALL_PARTS,
  evidenceOf,
  identifyPart,
  initialObservation,
  isComplete,
  selectPart,
  type ObservationState,
} from './observation'

function allIdentified(): ObservationState {
  let state = initialObservation()
  for (const part of ALL_PARTS) state = identifyPart(state, part)
  return state
}

describe('bronze-jue observation rules', () => {
  it('starts empty and immutable', () => {
    const a = initialObservation()
    const b = initialObservation()
    expect(a).toEqual({ identified: [], selected: null })
    expect(a).not.toBe(b)
  })

  it('identifies a part and sets it as selected', () => {
    const state = identifyPart(initialObservation(), 'spout')
    expect(state.identified).toEqual(['spout'])
    expect(state.selected).toBe('spout')
  })

  it('does not duplicate an already identified part', () => {
    const state = identifyPart(initialObservation(), 'spout')
    const again = identifyPart(state, 'spout')
    expect(again.identified).toEqual(['spout'])
    expect(again.selected).toBe('spout')
  })

  it('selects a part without identifying it', () => {
    const state = selectPart(initialObservation(), 'legs')
    expect(state.identified).toEqual([])
    expect(state.selected).toBe('legs')
  })

  it('completes only when all six parts are identified', () => {
    expect(isComplete(initialObservation())).toBe(false)
    let state = initialObservation()
    for (let i = 0; i < ALL_PARTS.length - 1; i++) {
      state = identifyPart(state, ALL_PARTS[i])
      expect(isComplete(state)).toBe(false)
    }
    state = identifyPart(state, ALL_PARTS[ALL_PARTS.length - 1])
    expect(isComplete(state)).toBe(true)
  })

  it('writes evidence with identified part names', () => {
    const state = identifyPart(initialObservation(), 'spout')
    const text = evidenceOf(state)
    expect(text).toContain('流')
    expect(text).toContain('1/6')
    const full = evidenceOf(allIdentified())
    expect(full).toContain('流')
    expect(full).toContain('尾')
    expect(full).toContain('鋬')
    expect(full).toContain('柱')
    expect(full).toContain('三足')
    expect(full).toContain('纹饰带')
    expect(full).toContain('6/6')
  })
})