import { describe, expect, it } from 'vitest'
import raw from '../public/cases/h690/case.json'
import surfaces from '../public/cases/h690/surface-map.json'
import { partName, type CaseData } from './case'
import { specimenNotes } from './excavation/specimenNotes'
import {
  append,
  BRUSH_STEPS,
  hasMainLink,
  interpret,
  replayPoints,
  type Action,
  type Run,
} from './investigation'
import { makePottery } from './model/pottery'
import { specimenMesh } from './model/specimenMesh'
import oldSurfaces from './excavation/surfaces-v1.json'
import { GRID_W, GRID_H, exposurePercent, guidedTrail, initialDepth, strokeField } from './excavation/brush'

const data = { ...raw, surfaces } as CaseData
const [a, b] = data.mainPair
function session() {
  let run: Run = { id: 'test', started: 1, entries: [] },
    sequence = 0
  function use(action: Action) {
    sequence++
    run = append(data, run, { uid: String(sequence), time: sequence, action })
  }
  function expose(id: string) {
    for (let n = 0; n < BRUSH_STEPS; n++) use({ type: 'brush', id })
  }
  function collect(id: string, record = true) {
    expose(id)
    const s = data.specimens.find((x) => x.id === id)!
    if (record) use({ type: 'record', id, layer: s.spot.layer, note: '现场登记' })
    use({ type: 'take', id })
  }
  return { use, expose, collect, read: () => interpret(data, run), run: () => run }
}
describe('发掘和证据规则', () => {
  it('每个档案编号都有独立的双面观察说明，沿片和裆部保留原有分类', () => {
    expect(Object.keys(specimenNotes).sort()).toEqual(data.specimens.map((s) => s.id).sort())
    const notes = Object.values(specimenNotes)
    for (const field of ['title', 'exterior', 'interior', 'exercise'] as const)
      expect(new Set(notes.map((note) => note[field])).size).toBe(data.specimens.length)
    for (const note of notes) expect(note.exterior).not.toEqual(note.interior)
    expect(partName(data.specimens.find((s) => s.id === 'JD00412')!.part)).toBe('裆部片')
    expect(partName(data.specimens.find((s) => s.id === 'JD02017')!.part)).toBe('口沿片')
  })
  it('按原轮廓完成的旧案保留完整出露、同期登记和提取', () => {
    const id = 'JD02017',
      surface = oldSurfaces[id]
    const old: Run = { id: 'before-matte-repair', started: 1, entries: [] }
    let depth: Uint8Array = initialDepth(surface)
    for (let i = 0; i < 45 && exposurePercent(depth, surface) < 100; i++) {
      const path = guidedTrail(depth, surface)
      old.entries.push({ uid: String(i), time: i, action: { type: 'sweep', id, path, size: 'broad' } })
      depth = strokeField(depth, path, 'broad')
    }
    const f = interpret(data, old).finds[id]
    expect(exposurePercent(f.depth!, data.surfaces[id])).toBe(100)
    old.entries.push(
      { uid: 'record', time: 60, action: { type: 'record', id, layer: 3, note: '原位' } },
      { uid: 'take', time: 61, action: { type: 'take', id } },
    )
    const archived = interpret(data, old).finds[id]
    expect(archived.taken).toBe(true)
    expect(archived.record?.spot?.grid).toBe('E3')
  })
  it('标本模型保留照片中的内凹断缘，并在缺口两侧连接内外壁', () => {
    const size = 64,
      data = new Uint8ClampedArray(size * size * 4)
    for (let y = 6; y < 58; y++)
      for (let x = 7; x < 58; x++) if (x >= 33 || y < 21 || y > 44) data[(y * size + x) * 4 + 3] = 255
    const { vertices, indices } = specimenMesh({ width: size, data }, false)
    function covers(px: number, py: number) {
      const x = ((px + 0.5) * 2) / size - 1,
        y = 1 - ((py + 0.5) * 2) / size
      for (let t = 0; t < indices.length; t += 3) {
        const a = indices[t] * 4,
          b = indices[t + 1] * 4,
          c = indices[t + 2] * 4
        if (vertices[a + 3] !== 0) continue
        const cross = (p: number, q: number) =>
          (vertices[q] - vertices[p]) * (y - vertices[p + 1]) -
          (vertices[q + 1] - vertices[p + 1]) * (x - vertices[p])
        if (Math.min(cross(a, b), cross(b, c), cross(c, a)) >= -1e-7) return true
      }
      return false
    }
    expect(covers(20, 31)).toBe(false)
    expect(covers(20, 13)).toBe(true)
    expect(covers(20, 48)).toBe(true)
    expect(new Set(indices.map((i) => vertices[i * 4 + 3]))).toEqual(new Set([0, 1, 2]))
  })
  it('所有标本的最后一小块浮土清净后才显示 100%', () => {
    for (const s of data.specimens) {
      const surface = data.surfaces[s.id]
      const almost = new Uint8Array(GRID_W * GRID_H).fill(255)
      almost[surface.footprint[0]] = 220
      expect(exposurePercent(almost, surface)).toBe(99)
      let depth: Uint8Array = initialDepth(surface)
      for (let i = 0; i < 45 && exposurePercent(depth, surface) < 100; i++)
        depth = strokeField(depth, guidedTrail(depth, surface), 'broad')
      expect(exposurePercent(depth, surface)).toBe(100)
      expect(exposurePercent(initialDepth(surface, 6), surface)).toBe(100)
    }
  })
  it('按住来回刷与分两笔往返清开同样的覆土', () => {
    const surface = data.surfaces[a]
    const before = initialDepth(surface)
    const [start, end] = guidedTrail(before, surface)
    const outward = strokeField(before, [start, end], 'broad')
    const twoPasses = strokeField(outward, [end, start], 'broad')
    const held = strokeField(before, [start, end, start], 'broad')
    expect(held).toEqual(twoPasses)
    expect(held).not.toEqual(outward)
  })
  it('近景仅清理刷毛覆盖的格子，反复扫空地不会解锁标本', () => {
    const s = session()
    for (let i = 0; i < 12; i++)
      s.use({
        type: 'sweep',
        id: a,
        path: [
          [0.03, 0.04],
          [0.13, 0.06],
        ],
        size: 'broad',
      })
    expect(s.read().finds[a].progress).toBe(0)
    s.use({ type: 'take', id: a })
    expect(s.read().finds[a].taken).toBe(false)
    const surface = data.surfaces[a]
    s.use({ type: 'sweep', id: a, path: guidedTrail(initialDepth(surface), surface), size: 'fine' })
    expect(s.read().finds[a].progress).toBeGreaterThan(0)
    expect(s.read().finds[a].progress).toBeLessThan(BRUSH_STEPS)
    expect(s.read().finds[b].depth).toBeUndefined()
    expect(interpret(data, JSON.parse(JSON.stringify(s.run()))).finds[a].depth).toEqual(
      s.read().finds[a].depth,
    )
  })
  it('十五件标本均可逐笔清理并提取', () => {
    const sessionData = session()
    for (const s of data.specimens) {
      const surface = data.surfaces[s.id]
      let f = sessionData.read().finds[s.id]
      for (let i = 0; i < 40 && f.progress < BRUSH_STEPS; i++) {
        sessionData.use({
          type: 'sweep',
          id: s.id,
          path: guidedTrail(f.depth ?? initialDepth(surface), surface),
          size: 'broad',
        })
        f = sessionData.read().finds[s.id]
      }
      expect(f.progress).toBe(BRUSH_STEPS)
      sessionData.use({ type: 'take', id: s.id })
      expect(sessionData.read().finds[s.id].taken).toBe(true)
    }
  })
  it('E1 只改变刷过的探点，未出露不能入袋', () => {
    const s = session()
    s.use({ type: 'take', id: a })
    s.use({ type: 'brush', id: b })
    expect(s.read().finds[a]).toEqual({ progress: 0, taken: false })
    expect(s.read().finds[b].progress).toBe(1)
  })
  it('E2 同期记录保存模拟坐标，原档第十三层独立保留', () => {
    const s = session()
    s.collect(b)
    const f = s.read().finds[b]
    expect(f.record?.spot).toEqual(data.specimens.find((x) => x.id === b)?.spot)
    expect(f.record?.layer).toBe(3)
    expect(data.specimens.find((x) => x.id === b)?.archiveLayer).toBe(13)
  })
  it('E2 事后补记可以与真实层位不同，始终没有坐标', () => {
    const s = session()
    s.collect(b, false)
    s.use({ type: 'record', id: b, layer: 2, note: '记忆' })
    expect(s.read().finds[b].record).toEqual({ late: true, layer: 2, note: '记忆' })
  })
  it('E3 未核验组合保留未知状态，反向重试不重复记录', () => {
    const s = session(),
      c = 'JD00042'
    s.collect(a)
    s.collect(c)
    s.use({ type: 'pair', a, b: c })
    s.use({ type: 'pair', a: c, b: a })
    expect(s.read().comparisons).toEqual([{ a, b: c, verified: false, row: undefined }])
  })
  it('E4 两份同期记录支持连线，未入袋配对被忽略', () => {
    const s = session()
    s.use({ type: 'pair', a, b })
    expect(s.read().comparisons).toHaveLength(0)
    s.collect(a)
    s.collect(b)
    s.use({ type: 'pair', a: b, b: a })
    expect(replayPoints(s.read(), { a, b }).every((p) => p.spot)).toBe(true)
    expect(hasMainLink(data, s.read())).toBe(true)
  })
  it('E4、E5 已核验但漏记不能签署跨层结论，可签证据不足', () => {
    const s = session()
    s.collect(a)
    s.collect(b, false)
    s.use({ type: 'record', id: b, layer: 3, note: '' })
    s.use({ type: 'pair', a, b })
    expect(s.read().comparisons[0].verified).toBe(true)
    expect(replayPoints(s.read(), { a, b })[1].spot).toBeUndefined()
    s.use({ type: 'close', conclusion: 'linked', note: '' })
    expect(s.read().conclusion).toBeUndefined()
    s.use({ type: 'close', conclusion: 'insufficient', note: '缺现场定位' })
    expect(s.read().conclusion?.conclusion).toBe('insufficient')
  })
  it('E5 归档不可改写，重新读取相同事件得到相同案卷', () => {
    const s = session()
    s.collect(a)
    s.collect(b)
    s.use({ type: 'pair', a, b })
    s.use({ type: 'close', conclusion: 'linked', note: '仅证实联系' })
    const before = s.run()
    s.use({ type: 'brush', id: 'JD00042' })
    expect(s.run()).toBe(before)
    expect(interpret(data, JSON.parse(JSON.stringify(before)))).toEqual(s.read())
  })
  it('同一事件重试只计一次', () => {
    const empty: Run = { id: 'retry', started: 0, entries: [] }
    const e = { uid: 'unique', time: 1, action: { type: 'brush' as const, id: a } }
    const once = append(data, empty, e)
    expect(append(data, once, e)).toBe(once)
  })
  it('展品网格包含外壁、内壁与断口，所有三角形引用实际顶点', () => {
    const { vertices, indices } = makePottery()
    const surfaces = new Set<number>()
    for (let i = 3; i < vertices.length; i += 4) surfaces.add(vertices[i])
    expect(surfaces).toEqual(new Set([0, 1, 2]))
    expect(indices.length % 3).toBe(0)
    expect(indices.every((i) => i < vertices.length / 4)).toBe(true)
  })
})
