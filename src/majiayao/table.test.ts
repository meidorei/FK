import { describe, expect, it } from 'vitest'
import {
  defaultPose, fitDistance, homeView, identity, moveOnTable, nearestFit, orientOnTable,
  placeAtPointer, placementPose, projectPoint, snapRadii, transform, turnOnTable, type TableGroup, type TablePose,
} from './table'
import { centroid, rotate, sharedSeam, type Seam, type Vec3 } from './vessel'

const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const turned = (p: Vec3, pose: TablePose) => rotate(p, pose.yaw, pose.pitch, pose.roll)
function expectVector(actual: Vec3, expected: Vec3) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 8))
}
function expectOrientation(actual: TablePose, expected: TablePose) {
  for (const axis of axes) expectVector(turned(axis, actual), turned(axis, expected))
}
function expectTableCenter(group: TableGroup, pose: TablePose) {
  const center = centroid(group.ids), before = transform(center, group.pose), after = transform(center, pose)
  expect(after[0]).toBeCloseTo(before[0], 8)
  expect(after[2]).toBeCloseTo(before[2], 8)
}

describe('从标本盘上桌', () => {
  it('第一片居中，其余七片依次避开占用位置，收回后可以复用空位', () => {
    const groups: TableGroup[] = []
    for (const id of [4, 1, 0, 2, 3, 5, 6, 7]) {
      const ids = [id], pose = placementPose({ ids, pose: defaultPose(ids) }, groups)
      const center = transform(centroid(ids), pose)
      if (!groups.length) expect(Math.hypot(center[0], center[2])).toBeCloseTo(0)
      for (const g of groups) {
        const other = transform(centroid(g.ids), g.pose)
        expect(Math.hypot(other[0] - center[0], other[2] - center[2])).toBeGreaterThan(1.6)
      }
      groups.push({ ids, pose })
    }
    const [removed] = groups.splice(2, 1)
    expect(placementPose(removed, groups)).toEqual(removed.pose)
  })
  it.each([homeView, { yaw: 2.12, pitch: 0.65 }])('随视角在松手位置放下片组 $yaw', (view) => {
    const ids = [1, 2], group = { ids, pose: defaultPose(ids) }
    const camera = { ...view, center: [0.2, 0.42, -0.15] as Vec3, scale: 0.33 }
    const pose = placeAtPointer(group, camera, 840, 440, 490, 181)
    const [x, y] = projectPoint(transform(centroid(ids), pose), camera, 840, 440)
    expect(x).toBeCloseTo(490)
    expect(y).toBeCloseTo(181)
    expectOrientation(pose, group.pose)
  })
})

describe('拼合台的旋转和摆正', () => {
  it.each([homeView, { yaw: Math.PI + 0.21, pitch: 1.27 }])('在镜头 $yaw / $pitch 下按屏幕轴转动', (view) => {
    const ids = [2, 3], group = { ids, pose: defaultPose(ids) }
    for (const [yaw, pitch, roll] of [[0.32, 0, 0], [0, -0.27, 0], [0, 0, 0.26], [0.28, 0.41, 0]]) {
      const pose = turnOnTable(group, view, yaw, pitch, roll)
      for (const axis of axes) {
        const before = rotate(turned(axis, group.pose), view.yaw, view.pitch)
        const after = rotate(turned(axis, pose), view.yaw, view.pitch)
        expectVector(after, rotate(before, yaw, pitch, roll))
      }
      expectTableCenter(group, pose)
    }
  })
  it.each([Math.PI / 2, -Math.PI / 2])('竖直朝向 %s 附近也能继续微调', (pitch) => {
    const view = { yaw: 0, pitch: 0 }
    const group = { ids: [0], pose: { ...identity, yaw: 0.61, pitch, roll: -0.8 } }
    expectOrientation(turnOnTable(group, view, 0, 0), group.pose)
    const next = turnOnTable(group, view, 0.18, 0)
    expectOrientation(turnOnTable({ ids: group.ids, pose: next }, view, -0.18, 0), group.pose)
  })
  it.each([[1], [2, 3]].map((ids) => ({ ids })))('移动过的 $ids 连翻两次复原，摆正时留在当前桌位', ({ ids }) => {
    const initial = defaultPose(ids), view = { yaw: 2.9, pitch: 0.65 }
    const moved = moveOnTable({ ids, pose: initial }, 0.6, -0.4, view)
    const group = { ids, pose: turnOnTable({ ids, pose: moved }, view, 0.8, 1.1, -0.4) }
    const flipped = turnOnTable(group, view, 0, Math.PI)
    const back = turnOnTable({ ids, pose: flipped }, view, 0, Math.PI)
    expectOrientation(back, group.pose)
    expectVector(back.offset, group.pose.offset)
    const reset = orientOnTable(group, initial)
    expectOrientation(reset, initial)
    expectTableCenter(group, reset)
  })
})

describe('断缘吸附范围', () => {
  const view = { yaw: 0, pitch: 0 }
  const seam: Seam = { a: 0, b: 1, lines: new Float32Array([0, 0, 0, 0, 0.5, 0, 0, 0.5, 0, 0, 1, 0]) }
  const offset = (x: number, depth = 0): TablePose => ({ ...identity, offset: [x, 0, depth] })
  it.each([80, 150])('缩放为每单位 %s CSS 像素时仍按输入设备的屏幕距离吸附', (unit) => {
    for (const touch of [false, true]) {
      const { enter, leave } = snapRadii(unit, touch), pixels = touch ? 48 : 40
      const gap = (n: number, tolerance: number) => fitDistance(seam, identity, offset(n / unit), view, tolerance)
      expect(gap(pixels - 0.1, enter)).toBeCloseTo((pixels - 0.1) / unit)
      expect(gap(pixels + 0.1, enter)).toBe(Infinity)
      expect(gap(pixels + 7.9, leave)).toBeCloseTo((pixels + 7.9) / unit)
      expect(gap(pixels + 8.1, leave)).toBe(Infinity)
    }
  })
  it('新记录校验真实三维间距，旧记录沿用原来的加权距离和 0.34 容差', () => {
    const distant = offset(0, 1.35), side = offset(0.37)
    expect(fitDistance(seam, identity, distant, view, 0.48)).toBe(Infinity)
    expect(fitDistance(seam, identity, distant, view)).toBeCloseTo(1.35 * 0.22)
    expect(fitDistance(seam, identity, side, view)).toBe(Infinity)
    expect(fitDistance(seam, identity, side, view, 0.4)).toBeCloseTo(0.37)
  })
  it('保持已显示的断缘，离开后换到另一条，屏幕上重合的非邻片不参与', () => {
    const moving = { ids: [1], pose: identity }, first = { ids: [2], pose: offset(0.44) }
    const other = { ids: [0], pose: identity }, radii = snapRadii(100, false)
    const shown = nearestFit(moving, [moving, first], view, radii)!
    expect(shown.seam).toBe(sharedSeam([1], [2]))
    // 这两条真实断缘移开到约 41 像素。新接近时尚未亮起，已亮起时则保持原目标。
    const near = { ...first, pose: offset(0.50) }
    expect(nearestFit(moving, [moving, near], view, radii)).toBeUndefined()
    expect(nearestFit(moving, [moving, near, other], view, radii)?.target).toBe(other)
    expect(nearestFit(moving, [moving, near, other], view, radii, shown)?.target).toBe(near)
    expect(nearestFit(moving, [moving, { ...first, pose: offset(0.60) }, other], view, radii, shown)?.target).toBe(other)
    expect(nearestFit(other, [other, { ids: [5], pose: other.pose }], view, radii)).toBeUndefined()
  })
})
