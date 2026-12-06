import { describe, expect, it } from 'vitest'
import { cargoFinds, dating, finds } from './catalog'
import {
  complete,
  museumComplete,
  correctCargo,
  correctDates,
  onCrack,
  reduce,
  replay,
  type Action,
  type Hold,
} from './journal'
import { brushSegment, cellPoint, coverage, targetCells } from './sediment'

const initial = () => replay({ entries: [] })
function fieldActions(): Action[] {
  return finds.flatMap(
    (f) =>
      [
        { type: 'brush', find: f.id, cells: targetCells(f.shape) },
        { type: 'record', find: f.id },
      ] as Action[],
  )
}
describe('南海Ⅰ号现场与研究记录', () => {
  it('同一片海泥只清一次，远离露头的笔迹不产生原位发现', () => {
    const s = initial()
    const cells = brushSegment({ x: 0, y: 0 }, { x: 40, y: 25 })
    const a: Action = { type: 'brush', find: 'pin', cells }
    const t = reduce(s, a)
    expect(reduce(t, a)).toBe(t)
    expect(coverage('pin', cells)).toBe(0)
    expect(reduce(t, { type: 'record', find: 'pin' })).toBe(t)
    expect(reduce(t, { type: 'place', find: 'jar', hold: 'c8' })).toBe(t)
    expect(reduce(t, { type: 'date', find: 'pin', stage: 'survey' })).toBe(t)
    for (const cell of brushSegment({ x: 90, y: 210 }, { x: 490, y: 210 }))
      expect(Math.abs(cellPoint(cell).y - 210)).toBeLessThanOrEqual(34)
  })
  it('保留错误摆放，移动后要重新核对，只在档案支持的层面结案', () => {
    const entries = fieldActions()
    for (const f of cargoFinds) entries.push({ type: 'place', find: f.id, hold: f.station as Hold })
    entries.push({ type: 'place', find: 'jar', hold: 'c11' }, { type: 'checkCargo' })
    let s = replay({ entries })
    expect(s.records).toHaveLength(6)
    expect(s.cargoChecked).toBe(true)
    expect(correctCargo(s)).toBe(false)
    s = reduce(s, { type: 'place', find: 'jar', hold: 'c8' })
    expect(s.cargoChecked).toBe(false)
    s = reduce(s, { type: 'checkCargo' })
    for (const d of dating) s = reduce(s, { type: 'date', find: d.find, stage: d.stage })
    expect(correctDates(s)).toBe(true)
    expect(complete(s)).toBe(false)
    expect(onCrack({ x: 0.83, y: 0.72 })).toBe(false)
    expect(reduce(s, { type: 'mark', point: { x: 0.83, y: 0.72 } })).toBe(s)
    s = reduce(s, { type: 'mark', point: { x: 0.228, y: 0.756 } })
    expect(museumComplete(s)).toBe(true)
    expect(complete(s)).toBe(false)
    expect(s.dive.datum).toBe(false)
  })
})
