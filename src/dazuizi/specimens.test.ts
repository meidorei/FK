import { describe, expect, it } from 'vitest'
import { byId, loci, portableFind } from './landscape'
import { applyDig, emptyDig } from './digRecord'
import { meshBounds, portableMesh } from './specimenGeometry'
import { pickSpecimen } from './specimenPick'
import { referenceSpecimens, specimenFor } from './specimens'
import { siteRoute } from './siteRoutes'
import { screenPoint, type SiteCamera } from './siteRenderer'
import type { V3 } from './siteMesh'

const overhead: SiteCamera = { w: 400, h: 400, scale: 120, x: 0, y: 0, z: 0, yaw: 0, pitch: Math.PI / 2 }
const pointAt = (kind: Parameters<typeof portableMesh>[0], point: V3, camera = overhead, field = false) => {
  const pixel = screenPoint(point, camera)
  return pickSpecimen(portableMesh(kind, field), camera, pixel[0], pixel[1]).point
}
describe('文物观察台', () => {
  it('全部可移动发现都能回到唯一出土位置，有测量轴的标本按同一单位建模', () => {
    for (const l of loci)
      for (const f of l.features) {
        const sample = specimenFor(l.id + '/' + f.key)
        expect(!!sample).toBe(portableFind(f.key))
        if (sample && f.key !== 'grain') expect(portableMesh(f.key).length).toBeGreaterThan(100)
      }
    for (const rec of referenceSpecimens) {
      const item = specimenFor(rec.id)!
      expect(item.record).toBe(rec)
      if (item.feature.key === 'grain') continue
      expect(item.feature.source.endsWith('_' + rec.record)).toBe(true)
      const { min, max } = meshBounds(portableMesh(item.feature.key)),
        unit = rec.acrossCm! / 2
      expect((max[0] - min[0]) * unit).toBeCloseTo(rec.acrossCm!, 5)
      if (rec.widthCm) expect((max[2] - min[2]) * unit).toBeCloseTo(rec.widthCm, 5)
      if (rec.heightCm) expect((max[1] - min[1]) * unit).toBeCloseTo(rec.heightCm, 5)
    }
  })
  it.each([false, true])('俯视能穿过纺轮，石饼凹窝留底，器座对孔从侧面透过，两档网格 %s', (field) => {
    for (const kind of ['spindle', 'largeSpindle'] as const) {
      expect(pointAt(kind, [0, 0, 0], overhead, field)).toBeUndefined()
      expect(pointAt(kind, [0.52, 0, 0], overhead, field)).toBeDefined()
    }
    for (const pitch of [Math.PI / 2, -Math.PI / 2]) {
      const middle = pointAt('diskStone', [0, 0, 0], { ...overhead, pitch }, field)!
      const edge = pointAt('diskStone', [0.56, 0, 0], { ...overhead, pitch }, field)!
      expect(middle).toBeDefined()
      expect((edge[1] - middle[1]) * Math.sign(pitch)).toBeGreaterThan(0.12)
      expect(pointAt('sinker', [0, 0, 0], { ...overhead, pitch }, field)).toBeDefined()
    }
    const side = { ...overhead, pitch: 0 }
    expect(pointAt('stand', [0, 0.735, 0], side, field)).toBeUndefined()
    expect(pointAt('stand', [0.46, 0.735, 0], side, field)).toBeDefined()
    expect(pointAt('stand', [0, 1.12, 0], side, field)).toBeDefined()
    expect(pointAt('stand', [0, 0, 0], overhead, field)).toBeUndefined()
  })
  it('双窝石的两个低处由连续石脊分开；红白残色只留在观察面中央', () => {
    const top = (x: number) => pointAt('doubleSocket', [x, 0, 0])![1]
    expect(top(0) - top(-0.36)).toBeGreaterThan(0.13)
    expect(top(0) - top(0.37)).toBeGreaterThan(0.13)
    for (const kind of ['redPalette', 'whitePalette'] as const) {
      const mesh = portableMesh(kind),
        h = meshBounds(mesh).max[1]
      const colored = mesh.filter((f) =>
        kind === 'redPalette' ? (f.color >> 16) - ((f.color >> 8) & 255) > 52 : f.color >> 16 > 190,
      )
      expect(colored.length).toBeGreaterThan(12)
      expect(colored.every((f) => Math.abs(f.p[0][0]) < 0.77 && f.p[0][1] > h * 0.65)).toBe(true)
    }
  })
  it('图录阅读不能生成现场证据；存档只允许给已登记的可移动发现保存和修改表面标记', () => {
    const action = {
      kind: 'observe-find' as const,
      id: 'F8/spindle',
      text: '石盘中央有通孔',
      mark: [0.32, 0.38, 0.25] as V3,
    }
    expect(applyDig(emptyDig, action)).toBe(emptyDig)
    const old = { ...emptyDig, discoveries: ['F8/spindle', 'F8/outline'] }
    expect(applyDig(old, { ...action, id: 'F8/outline' })).toBe(old)
    expect(applyDig(old, { ...action, mark: [NaN, 0, 0] })).toBe(old)
    const next = applyDig(old, action)
    expect(next.marks?.[action.id]).toEqual(action.mark)
    expect(next.observations?.[action.id]).toBe(action.text)
    const updated = applyDig(JSON.parse(JSON.stringify(next)), {
      ...action,
      text: '翻面也看到孔口',
      mark: undefined,
    })
    expect(updated.marks?.[action.id]).toEqual(action.mark)
    expect(applyDig(updated, { ...action, mark: null }).marks).toEqual({})
    expect(updated.discoveries).toEqual(old.discoveries)
  })
  it('所有房号和旧房址入口归入全景，有实物编号的旧链接仍可定位', () => {
    for (const l of byId.values())
      expect(siteRoute('#settlement/' + l.id)).toMatchObject({ page: 'settlement', place: l.id })
    expect(siteRoute('#field')).toMatchObject({
      page: 'settlement',
      place: 'F3',
      panel: undefined,
      redirect: '#settlement/F3',
    })
    expect(siteRoute('#settlement/houses')).toMatchObject({
      page: 'settlement',
      place: 'F34',
      panel: 'reference',
    })
    expect(siteRoute('#lab/reference/F3/grain/3')).toMatchObject({
      page: 'lab',
      collection: 'reference',
      place: 'F3',
      panel: 'grain',
      arg: '3',
    })
  })
})
