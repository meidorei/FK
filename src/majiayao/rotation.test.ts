import { describe, expect, it } from 'vitest'
import type { Camera } from './render'
import { angleDelta, keepRingsInView, ringPhase, ringShape, turnAround, type Axis } from './rotation'
import { defaultPose, homeView, projectPoint, turnOnTable } from './table'

describe('拼合台的三轴旋转环', () => {
  it.each(['X', 'Y', 'Z'] as const)('%s 环正反向拖动跨过 ±π 时能连续转两圈', (axis) => {
    const { rx, ry } = ringShape(axis, 80)
    const phase = (a: number) => ringPhase(axis, 80, rx * Math.cos(a), ry * Math.sin(a))
    for (const sign of [1, -1]) {
      let previous = phase(0), total = 0
      for (let i = 1; i <= 48; i++) {
        const next = phase(sign * i * Math.PI / 12)
        total += angleDelta(previous, next)
        previous = next
      }
      expect(total).toBeCloseTo(sign * (axis === 'X' ? 1 : -1) * 4 * Math.PI, 8)
    }
  })

  it('经过环心时不跳转半圈', () => {
    const center = ringPhase('Z', 80, 1, -1)
    expect(center).toBeUndefined()
    expect(angleDelta(0, center) + angleDelta(center, Math.PI)).toBe(0)
  })

  it('斜视放大时只平移取景，四角的旋转环和下方按钮均可操作', () => {
    const camera: Camera = { center: [0, 0.42, 0], scale: 0.45, yaw: 2.47, pitch: 0.68 }
    const w = 856, h = 417
    expect(keepRingsInView(camera, camera.center, w, h)).toBe(camera)
    for (const x of [-3.55, 3.55]) for (const z of [-2.05, 2.05]) {
      const view = keepRingsInView(camera, [x, 0.73, z], w, h)
      const [u, v] = projectPoint([x, 0.73, z], view, w, h)
      expect(view).toMatchObject({ scale: camera.scale, yaw: camera.yaw, pitch: camera.pitch })
      expect(Math.min(u, w - u, v, h - v - 34)).toBeGreaterThanOrEqual(66)
    }
  })

  it('X 前后翻、Y 左右转、Z 面内旋转沿用右拖和键盘的屏幕坐标', () => {
    const group = { ids: [1, 2], pose: defaultPose([1, 2]) }
    const forward: Record<Axis, [number, number]> = { X: [0, 1], Y: [1, 0], Z: [0, -1] }
    for (const axis of ['X', 'Y', 'Z'] as const) {
      const [dx, dy] = forward[axis]
      const start = ringPhase(axis, 80, axis === 'Y' ? 0 : 80, axis === 'Y' ? 80 : 0)
      const angle = angleDelta(start, ringPhase(axis, 80, dx * 80, dy * 80))
      expect(angle).toBeCloseTo(Math.PI / 2)
      expect(turnAround(group, homeView, axis, angle)).toEqual(turnOnTable(group, homeView,
        axis === 'Y' ? angle : 0, axis === 'X' ? angle : 0, axis === 'Z' ? angle : 0))
    }
  })
})
