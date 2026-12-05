import { exposurePercent, GRID_H, GRID_W, strokeField, validTrail, type Sample } from '../excavation/brush'
import { byId, evidenceFor, portableFind, type Feature, type Locus } from './landscape'

export interface Hypothesis {
  text: string
  citations: string[]
}
export interface DigBook {
  soil: Record<string, string>
  discoveries: string[]
  hypotheses: Record<string, Hypothesis>
  observations?: Record<string, string>
  marks?: Record<string, [number, number, number]>
}
export type DigAction =
  | { kind: 'brush-site'; locus: string; path: Sample[] }
  | { kind: 'register-find'; locus: string; feature: string }
  | { kind: 'observe-find'; id: string; text: string; mark?: [number, number, number] | null }
  | { kind: 'site-interpretation'; locus: string; text: string; citations: string[] }
export const emptyDig: DigBook = { soil: {}, discoveries: [], hypotheses: {} }
const blank = new Uint8Array(GRID_W * GRID_H)
export function depthOf(encoded?: string): Uint8Array {
  if (!encoded) return blank
  const binary = atob(encoded)
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}
export function accessibleLocus(book: DigBook, requested: Locus): Locus {
  let l = requested
  while (l.under && !book.discoveries.includes(l.under + '/outline')) l = byId.get(l.under)!
  return l
}
export const revealed = (depth: Uint8Array, f: Feature) =>
  exposurePercent(depth, f.surface) >= (f.key === 'outline' || f.key === 'wall' ? 34 : 58)
export function applyDig(book: DigBook, action: DigAction): DigBook {
  if (action.kind === 'observe-find') {
    const feature = evidenceFor(action.id)
    const text = action.text.trim().slice(0, 360)
    if (!text || !feature || !portableFind(feature.key) || !book.discoveries.includes(action.id)) return book
    const previous = book.marks?.[action.id],
      mark = action.mark === undefined ? previous : action.mark
    if (
      mark &&
      (feature.key === 'grain' ||
        mark.length !== 3 ||
        !mark.every((v) => Number.isFinite(v) && Math.abs(v) <= 3))
    )
      return book
    const same = mark ? previous?.every((n, i) => n === mark[i]) : !previous
    if (book.observations?.[action.id] === text && same) return book
    const marks = { ...book.marks }
    if (mark) marks[action.id] = [...mark]
    else delete marks[action.id]
    return { ...book, observations: { ...book.observations, [action.id]: text }, marks }
  }
  if (action.kind === 'site-interpretation') {
    if (action.locus !== 'site' && !byId.has(action.locus)) return book
    const citations = [...new Set(action.citations)],
      text = action.text.trim().slice(0, 600)
    if (
      !text ||
      !citations.length ||
      citations.some((id) => !book.discoveries.includes(id) || !evidenceFor(id))
    )
      return book
    return { ...book, hypotheses: { ...book.hypotheses, [action.locus]: { text, citations } } }
  }
  const l = byId.get(action.locus)
  if (!l || accessibleLocus(book, l) !== l) return book
  const depth = depthOf(book.soil[l.id])
  if (action.kind === 'brush-site') {
    if (!validTrail(action.path)) return book
    const next = strokeField(depth, action.path, 'broad')
    if (next.every((n, i) => n === depth[i])) return book
    return { ...book, soil: { ...book.soil, [l.id]: btoa(String.fromCharCode(...next)) } }
  }
  const f = l.features.find((item) => item.key === action.feature),
    id = l.id + '/' + action.feature
  if (!f || !revealed(depth, f) || book.discoveries.includes(id)) return book
  return { ...book, discoveries: [...book.discoveries, id] }
}
