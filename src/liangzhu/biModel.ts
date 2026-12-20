// 良渚玉璧：旋转体（圆盘 + 中孔）网格，喂给马家窑同款自研 WebGL 渲染器
import { type MeshCollection, type Vec3 } from '../majiayao/vessel'

const R = 1.0 // 外半径
const R0 = 0.3 // 内孔半径
const T = 0.09 // 半厚
const SEG = 96 // 环向分段
// 正面原照居中取方图后，玉面略偏右下。贴图止于玉石外缘内侧，避开摄影背景。
const K = 0.411
const PHOTO_U = 0.503
const PHOTO_V = 0.494

type V = number[]
const vtx = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, u: number, v: number): V => [
  px, py, pz, nx, ny, nz, u, v, 0,
]

export function biMesh(): MeshCollection {
  const v: number[] = []
  const tri = (a: V, b: V, c: V) => v.push(...a, ...b, ...c)
  const quad = (a: V, b: V, c: V, d: V) => {
    tri(a, b, c)
    tri(a, c, d)
  }
  const uvOf = (x: number, y: number, mirror: boolean): [number, number] => {
    const u = PHOTO_U + (mirror ? -1 : 1) * (x / R) * K
    return [u, PHOTO_V + (y / R) * K]
  }

  for (let k = 0; k < SEG; k++) {
    const a0 = (k / SEG) * Math.PI * 2
    const a1 = ((k + 1) / SEG) * Math.PI * 2
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)

    // 正面（z=+T，法线 +z）
    {
      const ox0 = R * c0, oy0 = R * s0, ox1 = R * c1, oy1 = R * s1
      const ix0 = R0 * c0, iy0 = R0 * s0, ix1 = R0 * c1, iy1 = R0 * s1
      quad(
        vtx(ox0, oy0, T, 0, 0, 1, ...uvOf(ox0, oy0, false)),
        vtx(ox1, oy1, T, 0, 0, 1, ...uvOf(ox1, oy1, false)),
        vtx(ix1, iy1, T, 0, 0, 1, ...uvOf(ix1, iy1, false)),
        vtx(ix0, iy0, T, 0, 0, 1, ...uvOf(ix0, iy0, false)),
      )
    }
    // 背面（z=-T，法线 -z，UV 镜像）
    {
      const ox0 = R * c0, oy0 = R * s0, ox1 = R * c1, oy1 = R * s1
      const ix0 = R0 * c0, iy0 = R0 * s0, ix1 = R0 * c1, iy1 = R0 * s1
      quad(
        vtx(ox1, oy1, -T, 0, 0, -1, ...uvOf(ox1, oy1, true)),
        vtx(ox0, oy0, -T, 0, 0, -1, ...uvOf(ox0, oy0, true)),
        vtx(ix0, iy0, -T, 0, 0, -1, ...uvOf(ix0, iy0, true)),
        vtx(ix1, iy1, -T, 0, 0, -1, ...uvOf(ix1, iy1, true)),
      )
    }
    // 侧面为教学模拟，沿相同角度取相邻的玉面纹理，避开照片中央的穿孔。
    for (const radius of [R, R0]) {
      const sign = radius === R ? 1 : -1
      const side = (cos: number, sin: number, z: number) => {
        const sample = radius - sign * (T - z) * 0.4
        return vtx(radius * cos, radius * sin, z, sign * cos, sign * sin, 0, ...uvOf(sample * cos, sample * sin, false))
      }
      quad(side(c0, s0, T), side(c1, s1, T), side(c1, s1, -T), side(c0, s0, -T))
    }
  }

  const center: Vec3 = [0, 0, 0]
  return { meshes: [{ vertices: new Float32Array(v), center }], seams: [] }
}

export async function biAtlas(): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = `${import.meta.env.BASE_URL}cases/liangzhu/bi-front.jpg`
  await img.decode()
  const S = 2048
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')!
  ctx.filter = 'brightness(1.06) saturate(1.04)'
  const scale = Math.max(S / img.naturalWidth, S / img.naturalHeight)
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h)
  return c
}