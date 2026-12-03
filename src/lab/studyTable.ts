import type { Specimen } from '../case'
import { getPhotoStudy } from '../model/photoStudy'
import { stride, type MeshCollection, type Vec3 } from '../majiayao/vessel'

// Register the two photographed faces in one atlas. Geometry and normals come directly from the field study.
export async function loadStudyTable(specimens: Specimen[]) {
  const studies = await Promise.all(specimens.map(getPhotoStudy))
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = studies[0].front.width * 2
  const ctx = atlas.getContext('2d')!
  const tile = atlas.width / 2
  const edges: Vec3[][] = []
  const meshes = studies.map((study, slot) => {
    ctx.drawImage(study.front, 0, slot * tile)
    ctx.drawImage(study.back, tile, slot * tile)
    const { vertices: source, indices } = study.mesh
    const vertices = new Float32Array(indices.length * stride)
    const boundary = new Map<number, Vec3>()
    indices.forEach((at, i) => {
      const k = at * 4,
        side = source[k + 3]
      const p: Vec3 = [source[k], source[k + 1], source[k + 2]]
      const inset = side === 2 ? 0.496 : 0.5
      const u = ((side === 1 ? 1 : 0) + 0.5 + p[0] * inset) / 2
      const v = 1 - (slot + 0.5 - p[1] * inset) / 2
      vertices.set(
        [...p, ...study.normals.subarray(at * 3, at * 3 + 3), u, v, side === 2 ? 4 : 0],
        i * stride,
      )
      if (side === 2) boundary.set(at, p)
    })
    edges.push([...boundary.values()])
    return { vertices, center: [0, 0, 0] as Vec3 }
  })
  const model: MeshCollection = { meshes, seams: [] }
  return { atlas, model, edges }
}
