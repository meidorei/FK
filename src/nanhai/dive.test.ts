import { describe, expect, it } from 'vitest'
import {
  atWork,
  blankDive,
  bodyCentre,
  canPhotograph,
  datum,
  diveDone,
  entryPose,
  face,
  reduceDive,
  sight,
  swim,
  tapeLength,
  validPose,
  visibility,
  water,
  type DiveAction,
  type SiteId,
} from './dive'
import { replay } from './journal'

describe('第一人称海底调查', () => {
  const [wood, rim] = water.sites
  const view = (s: typeof wood) => face({ ...entryPose, x: s.east, z: s.north - 0.7, h: 0.94 }, s)
  const photo = 'data:image/jpeg;base64,fixture'
  it('朝向改变游动方向，悬停不下沉，近底游动扰泥，静止后逐渐沉降', () => {
    const start = { ...entryPose, yaw: Math.PI / 2, h: 0.44 }
    const next = swim(start, 1, 0, 0, 1)
    expect(next.x - start.x).toBeCloseTo(1.05)
    expect(next.z).toBe(start.z)
    expect(next.h).toBe(start.h)
    expect(next.silt).toBeGreaterThan(0.8)
    expect(visibility(next)).toBeLessThan(visibility(start))
    const still = swim(next, 0, 0, 0, 3)
    expect(still.silt).toBeLessThan(next.silt)
    expect(still.h).toBe(next.h)
    expect(swim(still, 0, 0, -1, 20).h).toBe(0.4)
    expect(swim(still, 0, 0, 1, 20).h).toBe(4.5)
    expect(validPose({ ...next, pitch: NaN })).toBe(false)
  })
  it('对准只转动视角，远处与背向均不能登记，斜距不能冒充垂距', () => {
    const start = face(entryPose, wood),
      log = blankDive()
    expect([start.x, start.z, start.h]).toEqual([entryPose.x, entryPose.z, entryPose.h])
    expect(sight(start, wood).range).toBeGreaterThan(2)
    expect(atWork(start, wood)).toBe(false)
    const aim = view(wood),
      measure: DiveAction = { type: 'diveMeasure', site: 'timber', foot: wood.north, pose: aim }
    expect(reduceDive(log, measure)).toBe(log)
    const calibrated = reduceDive(log, { type: 'diveDatum', pose: face(entryPose, datum) })
    expect(calibrated.datum).toBe(true)
    expect(reduceDive(calibrated, { ...measure, pose: start })).toBe(calibrated)
    expect(reduceDive(calibrated, { ...measure, pose: { ...aim, yaw: Math.PI } })).toBe(calibrated)
    expect(tapeLength(wood, wood.north + 0.5)).toBeGreaterThan(tapeLength(wood, wood.north))
    expect(reduceDive(calibrated, { ...measure, foot: wood.north + 0.5 })).toBe(calibrated)
    expect(reduceDive(calibrated, measure).readings.timber).toEqual({
      chainage: 1.6,
      side: '东',
      offset: 0.7,
    })
  })
  it('摄影检查目标、比例尺、照明与浑浊度，草图能独立完成任务并补拍', () => {
    expect(canPhotograph(view(wood), wood, 1.65)).toBe(false)
    const aim = face(view(wood), bodyCentre(wood)),
      clear = { type: 'divePhoto', site: 'timber', pose: aim, aspect: 1.65, image: photo } as const
    expect(canPhotograph(aim, wood, 1.65)).toBe(true)
    expect(canPhotograph({ ...aim, lamp: false }, wood, 1.65)).toBe(false)
    expect(canPhotograph({ ...aim, silt: 0.9 }, wood, 1.65)).toBe(false)
    expect(canPhotograph({ ...aim, turbid: true }, wood, 1.65)).toBe(false)
    expect(canPhotograph({ ...aim, pitch: 0 }, wood, 1.65)).toBe(false)
    const entries: DiveAction[] = [{ type: 'diveDatum', pose: face(entryPose, datum) }]
    for (const s of [wood, rim]) {
      const pose = view(s),
        site = s.id as SiteId
      entries.push(
        { type: 'diveMeasure', site, pose, foot: s.north },
        { type: 'diveSketch', site, pose },
      )
    }
    const log = replay({ entries }).dive
    expect(diveDone(log)).toBe(true)
    expect(log.readings.rim?.side).toBe('西')
    expect(log.sheets.timber?.method).toBe('sketch')
    expect(reduceDive(log, clear)).toBe(log)
    const scaled = reduceDive(log, { type: 'diveScale', site: 'timber', pose: view(wood) })
    expect(reduceDive(scaled, { ...clear, pose: { ...aim, lamp: false } })).toBe(scaled)
    const captured = reduceDive(scaled, clear)
    expect(captured.sheets.timber?.image).toBe(photo)
    expect(captured.sheets.timber?.earlierSketch?.bearing).toBe(log.sheets.timber?.bearing)
    expect(captured.sheets.timber?.earlierSketch?.visibility).toBeGreaterThan(0)
    expect(reduceDive(captured, { type: 'diveSketch', site: 'timber', pose: aim })).toBe(captured)
  })
})
