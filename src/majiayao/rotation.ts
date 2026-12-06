import type { Camera } from './render'
import { clamp, projectPoint, turnOnTable, type TableGroup, type ViewAngle } from './table'
import type { Vec3 } from './vessel'

export const axisNames = { X: '前后翻', Y: '左右转', Z: '面内旋转' } as const
export type Axis = keyof typeof axisNames
export type RingFrame = { cx: number; cy: number; radius: number }

export function turnAround(group: TableGroup, view: ViewAngle, axis: Axis, angle: number) {
  return turnOnTable(group, view, axis === 'Y' ? angle : 0, axis === 'X' ? angle : 0, axis === 'Z' ? angle : 0)
}

// 只平移镜头，给三环和下方按钮留出操作空间。保留原有倍率、视角和所有片组的桌面坐标。
export function keepRingsInView(camera: Camera, pivot: Vec3, w: number, h: number): Camera {
  const [x, y] = projectPoint(pivot, camera, w, h)
  const unit = camera.scale * h
  const margin = Math.min(w / 2, (h - 34) / 2, Math.max(66, 0.8 * unit))
  const dx = x - clamp(x, margin, w - margin)
  const dy = y - clamp(y, margin, h - margin - 34)
  if (!dx && !dy) return camera
  const cos = Math.cos(camera.yaw), sin = Math.sin(camera.yaw)
  const depth = dy / Math.sin(camera.pitch)
  const [a, b, c] = camera.center
  return { ...camera, center: [a + (cos * dx - sin * depth) / unit, b, c + (sin * dx + cos * depth) / unit] }
}

// X、Y 轴的圆环略向观察者倾斜，避免正视时投影成两条线。前半环向下、向右分别为正转。
export function ringShape(axis: Axis, radius: number) {
  if (axis === 'X') return { rx: radius * 0.34, ry: radius * 0.84, label: -0.84 }
  if (axis === 'Y') return { rx: radius * 0.84, ry: radius * 0.34, label: 0.62 }
  return { rx: radius, ry: radius, label: -2.36 }
}

export function ringPhase(axis: Axis, radius: number, dx: number, dy: number) {
  const { rx, ry } = ringShape(axis, radius)
  // 贴近圆心时没有稳定的方向。离开后从新的指向继续，避免瞬间翻转半圈。
  if (Math.hypot(dx, dy) < 8) return undefined
  return Math.atan2(dy / ry, dx / rx) * (axis === 'X' ? 1 : -1)
}

export function angleDelta(previous: number | undefined, next: number | undefined) {
  if (previous === undefined || next === undefined) return 0
  const delta = next - previous
  return Math.atan2(Math.sin(delta), Math.cos(delta))
}
