import { expect, it } from 'vitest'
import { stride } from '../majiayao/vessel'
import { mirrorMesh } from '../bronze-mirror/mirrorModel'
import { biMesh } from './biModel'

it('玉璧正反面、孔壁和侧缘只取照片中玉石所在的圆环', () => {
  const { vertices } = biMesh().meshes[0]
  const distances: number[] = []
  // 在正面原照的居中方图上，玉石外径约占边长的 83%，中孔约占 14%。
  for (let i = 0; i < vertices.length; i += stride) {
    distances.push(Math.hypot(vertices[i + 6] - 0.503, vertices[i + 7] - 0.494))
  }
  expect(Math.min(...distances)).toBeGreaterThan(0.07)
  expect(Math.max(...distances)).toBeGreaterThan(0.40)
  expect(Math.max(...distances)).toBeLessThan(0.416)
})

it('铜镜背面与钮顶按正读方向贴图，镜缘和钮侧避开照镜画面', () => {
  const { vertices } = mirrorMesh().meshes[0]
  const faces = new Set<number>()
  for (let i = 0; i < vertices.length; i += stride) {
    const x = vertices[i], y = vertices[i + 1], nz = vertices[i + 5]
    const u = vertices[i + 6], v = vertices[i + 7]
    faces.add(nz)
    if (nz === 1) {
      expect(u).toBeGreaterThanOrEqual(0.5)
    } else if (nz === -1) {
      // 翻到镜背后，朝向屏幕右侧的点在模型坐标中 x 为负。
      expect((u - 0.25) * 4).toBeCloseTo(-x)
      expect((v - 0.5) * 2).toBeCloseTo(y)
    } else {
      expect(u).toBeLessThan(0.5)
      expect(Math.hypot((u - 0.25) * 4, (v - 0.5) * 2)).toBeGreaterThan(1)
    }
  }
  expect(faces).toEqual(new Set([-1, 0, 1]))
})
