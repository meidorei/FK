import { describe, expect, it } from 'vitest'
import { blankDive, entryPose, face, type Pose } from './dive'
import { bedDistance, fromLine, onLine, referenceLine } from './baseline'
import { reduce, replay } from './journal'
import {
  applyWork,
  at,
  bedPoint,
  boundary,
  availableTask,
  contactGap,
  contactReady,
  grainEvidence,
  intersect,
  newWork,
  project,
  pin,
  rim,
  sampleLabel,
  shotIssue,
  stepFor,
  taskStep,
  targetFor,
  wallPoint,
  type Operation,
  type Step,
  type Work,
} from './fieldwork'

const old = blankDive()
const cameraPose: Pose = { ...entryPose, x: -0.85, z: 2.59, h: 1.0, sideLight: true }
const before = { pose: cameraPose, method: 'sketch' as const, lines: [] }
function prepared(): Work {
  return {
    ...newWork(),
    baseline: referenceLine,
    readings: {
      timber: { chainage: 1.6, side: '东', offset: 0.7 },
      rim: { chainage: 3.3, side: '西', offset: 0.6 },
    },
    pin: true,
    loose: true,
    frame: true,
    scale: true,
  }
}
function apply(w: Work, op: Operation, p = face(cameraPose, targetFor(stepFor(w, old), w))) {
  return applyWork(w, old, { ...op, pose: p, type: 'fieldwork' })
}
describe('一潜的原位证据与交接', () => {
  it('补当前最接近贯通的一段，保留壁面，并按缺失的记录找可动手的前置任务', () => {
    expect(contactGap([19, 20, 21, 27, 29])).toBe(28)
    expect(contactGap([19, 21, 27, 28, 29])).toBe(20)
    expect(contactGap([19, 20, 21, 27, 28, 29])).toBeUndefined()
    expect(availableTask('section', newWork(), old)).toBe('original')
    expect(availableTask('basket', newWork(), old)).toBe('finds')
    expect(availableTask('basket', { ...newWork(), loose: true }, old)).toBe('original')
  })
  it('可先看钢钎或散片，换任务保留尺端，旧尺操作不会改动后来挂上的尺', () => {
    let w = newWork()
    function visit(step: Step, op: Operation) {
      const site = targetFor(step, w)
      const pose = face({ ...cameraPose, x: site.east - 0.18, z: site.north - 0.35 }, site)
      w = apply(w, op, pose).work
    }
    visit('woodHook', { op: 'touch', target: 'woodHook' })
    visit('pin', { op: 'touch', target: 'pin' })
    visit('loose', { op: 'touch', target: 'loose' })
    expect(w).toMatchObject({ pin: true, loose: true, baseline: null, tape: { site: 'timber' } })
    const beforeBaseline = w
    visit('woodTape', { op: 'foot', site: 'timber', foot: 1.5 })
    expect(w).toBe(beforeBaseline)
    w = { ...w, baseline: referenceLine }
    visit('woodTape', { op: 'foot', site: 'timber', foot: 1.5 })
    expect(w.tape?.foot).toBe(1.5)
    expect(taskStep('steel', w, old)).toBeNull()
    visit('frame', { op: 'touch', target: 'frame' })
    visit('rimHook', { op: 'touch', target: 'rimHook' })
    const switched = w
    visit('rimTape', { op: 'foot', site: 'timber', foot: 1.6 })
    expect(w).toBe(switched)
    visit('rimTape', { op: 'foot', foot: rim.north })
    visit('rimTape', { op: 'read' })
    expect(w.readings.rim?.chainage).toBe(rim.north)
    expect(taskStep('wood', w, old)).toBe('woodHook')
    expect(apply(w, { op: 'touch', target: 'pin' }, face(cameraPose, pin)).work).toBe(w)
  })
  it('在所选零端与方向上放尺，错点可重选，读数和图上点共用实放的坐标系', () => {
    const a = { east: 0.24, north: -0.16 },
      b = { east: -0.22, north: 3.82 }
    const placing = (tool: 'zero' | 'orient', point: typeof a) => {
      const s = at([point.east, 0.077, point.north])
      return {
        type: 'fieldwork' as const,
        version: 2 as const,
        op: 'placeTool' as const,
        tool,
        point,
        pose: face({ ...entryPose, x: point.east, z: point.north - 0.55 }, s),
      }
    }
    const first = placing('zero', a),
      second = placing('orient', b)
    const partial = replay({ entries: [first] })
    expect(partial.work.baseline).toEqual({ a })
    const short = placing('orient', { east: 0.15, north: 1.1 })
    expect(applyWork(partial.work, old, short).hint).toContain('尺带还松')
    expect(reduce(partial, short)).toBe(partial)
    const placed = replay({ entries: [first, second] }).work
    const line = placed.baseline!
    expect(bedDistance(line.a, line.b!)).toBeCloseTo(4, 10)
    expect(line.b!.east).toBeLessThan(0)
    const local = onLine(line, rim),
      pos = fromLine(line, local.along, local.across)
    expect(pos.east).toBeCloseTo(rim.east, 10)
    expect(pos.north).toBeCloseTo(rim.north, 10)
    let w = apply(placed, { op: 'touch', target: 'rimHook' }, face(cameraPose, rim)).work
    const foot = Math.round(local.along * 10) / 10
    const hand = face({ ...cameraPose, x: 0.08, z: 2.8 }, targetFor('rimTape', w))
    w = apply(w, { op: 'foot', foot }, hand).work
    w = apply(w, { op: 'read' }, hand).work
    expect(w.readings.rim).toEqual({
      chainage: foot,
      offset: Math.round(Math.abs(local.across) * 10) / 10,
      side: '西',
    })
    expect(w.readings.rim!.chainage).not.toBe(rim.north)
  })
  it('旧版在预铺基线上读过数的档案沿用原点，新潜水只登记钢钎时仍可自行布线', () => {
    const pose = face({ ...entryPose, x: -0.25, z: 2.58 }, rim)
    const hook = { type: 'fieldwork' as const, op: 'touch' as const, target: 'rimHook' as const, pose }
    const legacy = replay({
      entries: [
        hook,
        { type: 'fieldwork', op: 'foot', foot: 3.3, pose },
        { type: 'fieldwork', op: 'read', pose },
      ],
    })
    expect(legacy.work.baseline).toEqual(referenceLine)
    expect(legacy.work.readings.rim).toMatchObject({ chainage: 3.3, offset: 0.6 })
    expect(replay({ entries: [{ ...hook, version: 2 }] }).work.baseline).toBeNull()
    const steelPose = face({ ...entryPose, x: 0.63, z: 1, sideLight: true }, pin)
    expect(
      replay({ entries: [{ type: 'fieldwork', op: 'touch', target: 'pin', pose: steelPose }] }).work.baseline,
    ).toBeNull()
  })
  it('打捞与样管交接各按现场证据放行，钢钎选记不阻断结案', () => {
    const w: Work = {
      ...prepared(),
      pin: false,
      stopped: true,
      evidence: grainEvidence[0],
      records: { before, after: before },
      atB: true,
      repeats: [{ end: 'rim', b: 0.7, a: 3.3, offset: 0.6, delta: 0 }],
      checked: true,
      recovery: 'packed',
    }
    const partial = { ...w, records: { before }, recovery: 'supported' as const }
    expect(apply(partial, { op: 'touch', target: 'lift' }).hint).toContain('复拍')
    expect(apply(w, { op: 'touch', target: 'basket' }).hint).toContain('泥样')
    const ready: Work = {
      ...w,
      recovery: 'sent',
      tubes: [{ layer: '上层', point: { u: 0.4, v: 0.2 }, depth: 4.3, label: sampleLabel('上层') }],
    }
    const note: Operation = { op: 'finish', known: '已核对散片原位。', open: '右端界线仍待复核。' }
    expect(apply({ ...ready, repeats: [] }, note).hint).toContain('断口复测')
    const done = apply(ready, note).work
    expect(done.handover?.known).toBe('已核对散片原位。')
    expect(done.pin).toBe(false)
    expect(stepFor(done, old)).toBe('done')
  })
  it('从清理面一侧拍摄，旧照片须对回朝向，方格草图按方位与后照相配', () => {
    const work = prepared(),
      subject = targetFor('before', work)
    const front = face(cameraPose, subject),
      back = face({ ...cameraPose, z: 3.95 }, subject)
    expect(shotIssue(back, 1.6)).toContain('泥壁正面')
    expect(shotIssue(front, 1.6, { method: 'sketch', pose: back, lines: [] })).toBe('')
    expect(shotIssue(front, 1.6, { method: 'photo', pose: back })).toContain('同一侧复拍')
    const sampled = {
      ...work,
      records: { before, after: before },
      stopped: true,
      evidence: grainEvidence[0],
      cells: [26],
    }
    expect(apply(sampled, { op: 'sample', point: { u: 0.3, v: 0.2 }, layer: '上层' }, back).hint).toContain(
      '泥壁正面',
    )
  })
  it('两种渲染的屏幕拾取能还原实际泥壁点和土面点', () => {
    const p = face({ ...cameraPose, yaw: 0.2 }, at(wallPoint({ u: 0.4, v: 0.52 })))
    for (const aspect of [0.81, 1.65, 2.14])
      for (const q of [
        { u: 0.12, v: 0.13 },
        { u: 0.74, v: 0.69 },
      ]) {
        for (const [fn, axis] of [
          [wallPoint, 2],
          [bedPoint, 1],
        ] as const) {
          const point = fn(q),
            screen = project(p, point, aspect)!,
            hit = intersect(p, screen, aspect, axis, point[axis])!
          point.forEach((n, i) => expect(hit[i]).toBeCloseTo(n, 7))
        }
      }
  })
  it('旧影像不能填补清理前记录，保留的北壁不能清掉，先后记录不能补造', () => {
    const w = prepared()
    const early = {
      ...old,
      sheets: {
        rim: {
          method: 'photo' as const,
          image: 'data:image/jpeg;base64,old',
          depth: 24,
          bearing: 0,
          visibility: 3,
        },
      },
    }
    expect(stepFor(w, early)).toBe('before')
    expect(apply(w, { op: 'brush', cells: [17] }).work).toBe(w)
    let s = { ...w, records: { before } }
    expect(apply(s, { op: 'brush', cells: [32, 34, 39] }).work).toBe(s)
    expect(contactReady([17, 18, 19])).toBe(false)
    const cells = [17, 18, 19, 25, 26, 27]
    expect(contactReady(cells)).toBe(true)
    const clean = apply(s, { op: 'brush', cells }).work
    const stopped = apply(clean, { op: 'stop' }).work
    expect(stopped.cells).toEqual(cells)
    expect(stepFor(stopped, old)).toBe('trace')
    expect(apply(stopped, { op: 'record', moment: 'before', method: 'sketch', aspect: 1.6 }).work).toBe(
      stopped,
    )
  })
  it('散泥、混层、被遮的剖面和错签不入样管，一支也能继续，另一层可以取对照', () => {
    const w: Work = {
      ...prepared(),
      records: { before, after: before },
      stopped: true,
      cells: [17, 18, 19, 25, 26, 27, 28],
      evidence: grainEvidence[0],
    }
    const point = { u: 0.41, v: 0.22 }
    expect(apply(w, { op: 'sample', layer: '上层', point: { u: -1, v: 0 } }).hint).toContain('散泥')
    expect(apply(w, { op: 'sample', layer: '上层', point: { u: 0.42, v: boundary(0.42) } }).hint).toContain(
      '混入',
    )
    expect(apply(w, { op: 'sample', layer: '上层', point: { u: 0.89, v: 0.2 } }).hint).toContain('遮住')
    const open = apply(w, { op: 'sample', layer: '上层', point }).work
    expect(open.tubes[0].depth).toBe(4.8)
    expect(apply(open, { op: 'label', point, label: sampleLabel('下层') }).work).toBe(open)
    expect(apply(open, { op: 'label', point: { u: 0.1, v: 0.8 }, label: sampleLabel('上层') }).work).toBe(
      open,
    )
    const sealed = apply(open, { op: 'label', point, label: sampleLabel('上层') }).work
    expect(stepFor(sealed, old)).toBe('atB')
    const compare = apply(sealed, { op: 'compare' }, face(cameraPose, at(wallPoint(point)))).work
    expect(apply(compare, { op: 'sample', layer: '上层', point }).work).toBe(compare)
    const second = apply(compare, { op: 'sample', layer: '下层', point: { ...point, v: 0.82 } }).work
    expect(second.tubes.map((t) => t.layer)).toEqual(['上层', '下层'])
  })
  it('从四米端换算到同一零点，两次选错仍保留原始端点和读数', () => {
    let w: Work = {
      ...prepared(),
      records: { before, after: before },
      stopped: true,
      evidence: grainEvidence[0],
      tubes: [{ layer: '上层', point: { u: 0.3, v: 0.2 }, depth: 4.3, label: sampleLabel('上层') }],
      atB: true,
    }
    const aim = face({ ...cameraPose, x: -0.12, z: 2.62 }, rim)
    for (const [end, foot] of [
      ['other', 3.4],
      ['rim', 3.6],
      ['rim', 3.3],
    ] as const) {
      w = apply(w, { op: 'end', end }, aim).work
      const footPose = face({ ...cameraPose, x: -0.05, z: 2.77 }, targetFor('repeatTape', w))
      w = apply(w, { op: 'foot', foot }, footPose).work
      w = apply(w, { op: 'read' }, footPose).work
    }
    expect(w.repeats.map((r) => r.b)).toEqual([0.6, 0.4, 0.7])
    expect(w.repeats.map((r) => r.end)).toEqual(['other', 'rim', 'rim'])
    expect(w.repeats[0].delta).toBeGreaterThan(0.1)
    expect(w.repeats[2].delta).toBe(0)
    expect(stepFor(w, old)).toBe('review')
    expect(apply(w, { op: 'touch', target: 'send' }).work).toBe(w)
  })
})
