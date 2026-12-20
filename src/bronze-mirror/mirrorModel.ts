// 铜镜：双面圆盘；atlas=1024×512(POT)：左半背面照、右半镜面；外缘取图集左下角铜色
import { type MeshCollection, type Vec3 } from '../majiayao/vessel'

const R = 1
const T = 0.045
const SEG = 96
const KNOB_R = 0.12
const KNOB_H = 0.09

type V = number[]
const vtx = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, u: number, v: number): V => [
  px, py, pz, nx, ny, nz, u, v, 0,
]

// 从背面观察时模型横轴反向。镜钮顶部沿用照片中心，铭文方向与原照一致。
const back = (x: number, y: number, z: number) => vtx(x, y, z, 0, 0, -1, 0.25 - 0.25 * x, 0.5 + 0.5 * y)
const edge = (x: number, y: number, z: number, normal: Vec3) => vtx(x, y, z, ...normal, 0.02, 0.04)

export function mirrorMesh(): MeshCollection {
  const v: number[] = []
  const tri = (a: V, b: V, c: V) => v.push(...a, ...b, ...c)
  const quad = (a: V, b: V, c: V, d: V) => { tri(a, b, c); tri(a, c, d) }

  for (let k = 0; k < SEG; k++) {
    const a0 = (k / SEG) * Math.PI * 2
    const a1 = ((k + 1) / SEG) * Math.PI * 2
    const c0 = Math.cos(a0), s0 = Math.sin(a0)
    const c1 = Math.cos(a1), s1 = Math.sin(a1)
    tri(back(0, 0, -T), back(R * c1, R * s1, -T), back(R * c0, R * s0, -T))
    // 正面：右半 [0.5,1]
    tri(
      vtx(0, 0, T, 0, 0, 1, 0.75, 0.5),
      vtx(R * c0, R * s0, T, 0, 0, 1, 0.75 + 0.25 * c0, 0.5 + 0.5 * s0),
      vtx(R * c1, R * s1, T, 0, 0, 1, 0.75 + 0.25 * c1, 0.5 + 0.5 * s1),
    )
    const n0: [number, number, number] = [c0, s0, 0]
    const n1: [number, number, number] = [c1, s1, 0]
    quad(
      edge(R * c0, R * s0, T, n0),
      edge(R * c1, R * s1, T, n1),
      edge(R * c1, R * s1, -T, n1),
      edge(R * c0, R * s0, -T, n0),
    )
  }

  // 钮：沿 Z 轴在背面中心
  {
    const z0 = -T
    const z1 = -T - KNOB_H
    for (let k = 0; k < 24; k++) {
      const a0 = (k / 24) * Math.PI * 2
      const a1 = ((k + 1) / 24) * Math.PI * 2
      const c0 = Math.cos(a0), s0 = Math.sin(a0)
      const c1 = Math.cos(a1), s1 = Math.sin(a1)
      const n0: [number, number, number] = [c0, s0, 0]
      const n1: [number, number, number] = [c1, s1, 0]
      quad(
        edge(KNOB_R * c0, KNOB_R * s0, z0, n0),
        edge(KNOB_R * c1, KNOB_R * s1, z0, n1),
        edge(KNOB_R * c1, KNOB_R * s1, z1, n1),
        edge(KNOB_R * c0, KNOB_R * s0, z1, n0),
      )
      tri(back(0, 0, z1), back(KNOB_R * c0, KNOB_R * s0, z1), back(KNOB_R * c1, KNOB_R * s1, z1))
    }
  }

  const center: Vec3 = [0, 0, 0]
  return { meshes: [{ vertices: new Float32Array(v), center }], seams: [] }
}