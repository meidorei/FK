// Node 24 reads the same authored mesh as the browser. Export a self-contained glTF 2.0 model.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { makePottery } from '../src/model/pottery.ts'

const { vertices, indices } = makePottery()
const count = vertices.length / 4
const positions = new Float32Array(count * 3)
const normals = new Float32Array(count * 3)
const texcoords = new Float32Array(count * 2)
const bounds = [
  [Infinity, Infinity, Infinity],
  [-Infinity, -Infinity, -Infinity],
]
for (let i = 0; i < count; i++) {
  const [x, y, z] = vertices.subarray(i * 4, i * 4 + 3)
  positions.set([x, y, z], i * 3)
  for (let a = 0; a < 3; a++) {
    bounds[0][a] = Math.min(bounds[0][a], positions[i * 3 + a])
    bounds[1][a] = Math.max(bounds[1][a], positions[i * 3 + a])
  }
  const t = (x + 1) / 2,
    v = (y + 1) / 2
  const lerp = (a, b, n) => a * (1 - n) + b * n
  texcoords.set(
    [lerp(lerp(0.36, 0.695, t), lerp(0.54, 0.91, t), v), lerp(lerp(0.73, 0.79, t), lerp(0.22, 0.15, t), v)],
    i * 2,
  )
}
const parts = [[], [], []]
for (let i = 0; i < indices.length; i += 3) {
  const ids = Array.from(indices.subarray(i, i + 3))
  const [a, b, c] = ids.map((id) => positions.subarray(id * 3, id * 3 + 3))
  const u = b.map((n, j) => n - a[j]),
    v = c.map((n, j) => n - a[j])
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  for (const id of ids) for (let j = 0; j < 3; j++) normals[id * 3 + j] += normal[j]
  parts[vertices[ids[0] * 4 + 3]].push(...ids)
}
for (let i = 0; i < count; i++) {
  const n = normals.subarray(i * 3, i * 3 + 3),
    length = Math.hypot(...n) || 1
  for (let j = 0; j < 3; j++) n[j] /= length
}
const views = [],
  accessors = [],
  chunks = []
let length = 0
function bufferView(array, target) {
  const raw = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
  const view = { buffer: 0, byteOffset: length, byteLength: raw.length }
  if (target) view.target = target
  views.push(view)
  chunks.push(raw)
  length += raw.length
  const pad = (4 - (length % 4)) % 4
  if (pad) {
    chunks.push(Buffer.alloc(pad))
    length += pad
  }
  return views.length - 1
}
function accessor(array, type, componentType, size, target, extend = {}) {
  accessors.push({
    bufferView: bufferView(array, target),
    componentType,
    type,
    count: array.length / size,
    ...extend,
  })
  return accessors.length - 1
}
const attributes = {
  POSITION: accessor(positions, 'VEC3', 5126, 3, 34962, { min: bounds[0], max: bounds[1] }),
  NORMAL: accessor(normals, 'VEC3', 5126, 3, 34962),
  TEXCOORD_0: accessor(texcoords, 'VEC2', 5126, 2, 34962),
}
const primitives = parts.map((p, i) => ({
  attributes,
  indices: accessor(new Uint16Array(p), 'SCALAR', 5123, 1, 34963),
  material: i,
}))
const texture = await readFile(new URL('../public/art/hero.jpg', import.meta.url))
const imageView = bufferView(texture)
const model = {
  asset: { version: '2.0', generator: 'Tanfang teaching reconstruction' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ name: 'Cord-marked teaching sherd', primitives }],
  materials: [
    {
      name: 'Cord-marked exterior',
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, roughnessFactor: 0.95, metallicFactor: 0 },
    },
    {
      name: 'Inner ceramic wall',
      pbrMetallicRoughness: {
        baseColorFactor: [0.34, 0.18, 0.095, 1],
        roughnessFactor: 1,
        metallicFactor: 0,
      },
    },
    {
      name: 'Fracture',
      pbrMetallicRoughness: {
        baseColorFactor: [0.26, 0.145, 0.075, 1],
        roughnessFactor: 1,
        metallicFactor: 0,
      },
    },
  ],
  images: [{ mimeType: 'image/jpeg', bufferView: imageView }],
  textures: [{ source: 0 }],
  accessors,
  bufferViews: views,
  buffers: [{ byteLength: length }],
  extras: { purpose: 'Original teaching reconstruction. Illustrative form and scale.', case: 'H690' },
}
const json = Buffer.from(JSON.stringify(model))
const jsonSize = Math.ceil(json.length / 4) * 4
const head = Buffer.alloc(20)
head.writeUInt32LE(0x46546c67)
head.writeUInt32LE(2, 4)
head.writeUInt32LE(20 + jsonSize + 8 + length, 8)
head.writeUInt32LE(jsonSize, 12)
head.writeUInt32LE(0x4e4f534a, 16)
const bin = Buffer.alloc(8)
bin.writeUInt32LE(length)
bin.writeUInt32LE(0x004e4942, 4)
const dir = new URL('../public/cases/h690/models/', import.meta.url)
await mkdir(dir, { recursive: true })
await writeFile(
  new URL('cord-marked-sherd.glb', dir),
  Buffer.concat([head, json, Buffer.alloc(jsonSize - json.length, 32), bin, ...chunks]),
)
console.log(count + ' vertices, ' + indices.length / 3 + ' triangles, three ceramic surfaces.')
