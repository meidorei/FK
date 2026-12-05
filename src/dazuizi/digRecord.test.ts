import { describe, expect, it } from 'vitest'
import { guidedTrail } from '../excavation/brush'
import { accessibleLocus, applyDig, depthOf, emptyDig, revealed, type DigBook } from './digRecord'
import { byId, distanceToLocus, evidenceFor, loci, portableFind, worldPoint } from './landscape'
import { groundY, hasHouseModel, houseModel } from './siteMesh'
import { screenPoint, groundPoint } from './siteRenderer'
import { blankSurvey, observe } from './record'

function dig(book: DigBook, id: string, key: string) {
  const l = byId.get(id)!,
    f = l.features.find((f) => f.key === key)!
  for (let i = 0; i < 80; i++) {
    const d = depthOf(book.soil[id])
    if (revealed(d, f)) return applyDig(book, { kind: 'register-find', locus: id, feature: key })
    book = applyDig(book, { kind: 'brush-site', locus: id, path: guidedTrail(d, f.surface) })
  }
  throw Error('线索无法揭露 ' + id + '/' + key)
}
describe('1987 年两区原位发掘', () => {
  it('每一个地点都能沿自己实际的土面揭露并登记全部线索', () => {
    let book = emptyDig
    for (const l of loci) for (const feature of l.features) book = dig(book, l.id, feature.key)
    expect(Object.keys(book.soil)).toHaveLength(49)
    expect(book.discoveries).toEqual(loci.flatMap((l) => l.features.map((f) => l.id + '/' + f.key)))
  })
  it('39 座房址、8 个坑及两条选录的石块带均有可清理的地表', () => {
    expect(loci.filter((l) => l.id.startsWith('F')).map((l) => l.id)).toEqual(
      Array.from({ length: 39 }, (_, i) => 'F' + (i + 1)),
    )
    expect(loci.filter((l) => l.area === 2).map((l) => l.id)).toEqual(['F37', 'F38', 'F39', 'H6'])
    expect(loci.filter((l) => l.id.startsWith('H'))).toHaveLength(8)
    expect(loci.filter((l) => l.shape === 'wall')).toHaveLength(2)
    for (const l of loci)
      for (const f of l.features) {
        expect(f.surface.footprint.length).toBeGreaterThan(0)
        expect(f.points.every((p) => p.every((v) => v >= 0 && v <= 1))).toBe(true)
      }
    expect(byId.get('F3')!.features.find((f) => f.key === 'posts')!.points).toHaveLength(5)
    expect(byId.get('F3')!.features.find((f) => f.key === 'grain')!.points).toHaveLength(6)
    expect(byId.get('F16')!.features.map((f) => f.key)).toEqual([
      'outline',
      'stonework',
      'burnt',
      'threshold',
    ])
    expect(byId.get('F9')!.features.map((f) => f.key)).toEqual(['outline', 'mapStones'])
    expect(loci.filter((l) => l.id.startsWith('F')).every((l) => l.features.length >= 2)).toBe(true)
  })
  it('把双圈坑壁、门道、柱洞分布与打破关系追溯到各自的房址记录', () => {
    const span = (a: number[]) => Math.max(...a) - Math.min(...a)
    const house = byId.get('F2')!,
      outer = house.boundary,
      inner = evidenceFor('F2/innerWall')!.points
    for (const [axis, ratio] of [
      [0, 3.15 / 5.1],
      [1, 3.6 / 4.8],
    ] as const)
      expect(span(inner.map((p) => p[axis])) / span(outer.map((p) => p[axis]))).toBeCloseTo(ratio)
    expect(evidenceFor('F2/threshold')!.points.every(([u, v]) => Math.abs(u - 0.5) < 0.1 && v > 0.65)).toBe(
      true,
    )
    expect(evidenceFor('F13/postRing')!.points).toHaveLength(48)
    expect(evidenceFor('F4/postRing')!.points).toHaveLength(8)
    const remnantPosts = evidenceFor('F38/postRing')!.points
    expect(new Set(remnantPosts.map((point) => point.join(','))).size).toBe(8)
    expect(evidenceFor('F4/postRing')!.points.every(([u, v]) => u < 0.5 || v > 0.5)).toBe(true)
    expect(evidenceFor('F18/postRing')!.points.some(([u, v]) => Math.hypot(u - 0.5, v - 0.5) < 0.04)).toBe(
      true,
    )
    expect(evidenceFor('F31/cutEdge')!.source).toMatch(/_1050$/)
    expect(byId.get('F31')!.neighbor).toBe('F30')
    expect(byId.get('F7')!.neighbor).toBe('H1')
    expect(evidenceFor('F9/mapStones')!.source).toContain('sk_0013967')
    for (const id of [
      'F2/innerWall',
      'F31/cutEdge',
      'F4/postRing',
      'F9/mapStones',
      'F20/mapDots',
      'F39/mapEdge',
    ])
      expect(portableFind(evidenceFor(id)!.key)).toBe(false)
  })
  it('建筑示意复用房基尺寸，残弧两端之间不会凭空出现可点选的边', () => {
    const models = loci.filter(hasHouseModel)
    expect(models.length).toBe(30)
    expect(hasHouseModel(byId.get('F39')!)).toBe(false)
    for (const l of models)
      for (const near of [false, true]) {
        const mesh = houseModel(l, near)
        expect(mesh.length).toBeGreaterThan(0)
        expect(mesh.every((face) => face.p.every((p) => p.every(Number.isFinite)))).toBe(true)
      }
    const remnant = byId.get('F39')!,
      p0 = worldPoint(remnant, remnant.boundary[0]),
      p1 = worldPoint(remnant, remnant.boundary.at(-1)!)
    expect(distanceToLocus(remnant, ...p0)).toBeCloseTo(0)
    expect(distanceToLocus(remnant, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)).toBeGreaterThan(0.25)
    expect(distanceToLocus(byId.get('F2')!, ...worldPoint(byId.get('F2')!, [0.5, 0.5]))).toBeLessThan(0.42)
  })
  it('按位置累计清土，拒绝未见的发现，允许先记录一处再引用多处改写用途', () => {
    expect(applyDig(emptyDig, { kind: 'register-find', locus: 'F8', feature: 'spindle' })).toBe(emptyDig)
    let book = dig(emptyDig, 'F8', 'spindle')
    const before = book.soil.F8
    expect(book.discoveries).toEqual(['F8/spindle'])
    book = applyDig(book, {
      kind: 'site-interpretation',
      locus: 'F8',
      text: '这里可能有人纺线。',
      citations: book.discoveries,
    })
    expect(book.hypotheses.F8.text).toContain('纺线')
    expect(
      applyDig(book, { kind: 'site-interpretation', locus: 'site', text: '证据', citations: ['F3/grain'] }),
    ).toBe(book)
    book = dig(JSON.parse(JSON.stringify(book)), 'WA', 'wall')
    expect(book.soil.F8).toBe(before)
    book = applyDig(book, {
      kind: 'site-interpretation',
      locus: 'site',
      text: '墙线与不同活动空间有关。',
      citations: book.discoveries,
    })
    book = applyDig(book, {
      kind: 'site-interpretation',
      locus: 'site',
      text: '仍要追踪墙线。',
      citations: ['WA/wall'],
    })
    expect(book.hypotheses.site).toEqual({ text: '仍要追踪墙线。', citations: ['WA/wall'] })
  })
  it('在同处依次揭露三层，同时保留早先保存的 F3 手记', () => {
    const low = byId.get('F36')!
    expect(accessibleLocus(emptyDig, low).id).toBe('F34')
    expect(applyDig(emptyDig, { kind: 'brush-site', locus: 'F35', path: [[0.5, 0.5]] })).toBe(emptyDig)
    let book = dig(emptyDig, 'F34', 'outline')
    expect(accessibleLocus(book, low).id).toBe('F35')
    book = dig(book, 'F35', 'redPalette')
    expect(accessibleLocus(book, low).id).toBe('F35')
    book = dig(book, 'F35', 'outline')
    expect(accessibleLocus(book, low)).toBe(low)
    const old = { ...blankSurvey(), jars: [0], samples: [0], note: '原有的观察' }
    const next = observe(old, { kind: 'brush-site', locus: 'F1', path: [[0.5, 0.5]] })
    expect(next.samples).toEqual([0])
    expect(next.note).toBe(old.note)
    expect(next.dig?.discoveries).toEqual([])
  })
  it('任意旋转和缩放后，刷子投影回同一地点', () => {
    const l = byId.get('F8')!,
      [x, z] = worldPoint(l, [0.65, 0.38])
    for (const yaw of [-1.2, 0.58, 2.5]) {
      const camera = { x: l.x, y: groundY(l.x, l.z), z: l.z, yaw, pitch: 0.68, scale: 53, w: 900, h: 430 }
      const [u, v] = screenPoint([x, groundY(x, z) + 0.11, z], camera)
      const hit = groundPoint(u, v, camera)
      expect(hit[0]).toBeCloseTo(x, 5)
      expect(hit[1]).toBeCloseTo(z, 5)
    }
  })
})
