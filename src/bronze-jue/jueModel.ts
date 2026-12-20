import {
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
export type FanId = 'outer-1' | 'outer-2' | 'outer-3' | 'outer-4' | 'core'
export type OuterFanId = Exclude<FanId, 'core'>
export type FanMesh = Mesh<BufferGeometry, MeshStandardMaterial>

export type JueModel = {
  vessel: Group
  core: Mesh<BufferGeometry, MeshStandardMaterial>
  fans: Record<OuterFanId, FanMesh>
  fanHomes: Record<OuterFanId, Vector3>
  fanSlots: Record<OuterFanId, Vector3>
  coreHome: Vector3
  coreSlot: Vector3
}

const bronze = new MeshStandardMaterial({ color: 0x9b6a35, metalness: 0.78, roughness: 0.4 })
const darkBronze = new MeshStandardMaterial({ color: 0x6f4c26, metalness: 0.7, roughness: 0.5 })
const clay = new MeshStandardMaterial({ color: 0xa77b51, metalness: 0.02, roughness: 0.96 })
const clayDark = new MeshStandardMaterial({ color: 0x886446, metalness: 0.02, roughness: 0.98 })
const coreMaterial = new MeshStandardMaterial({ color: 0x7b5b3f, metalness: 0.02, roughness: 0.95 })

function makeBronzeTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 512)
  gradient.addColorStop(0, '#c1955c')
  gradient.addColorStop(0.42, '#93683a')
  gradient.addColorStop(1, '#624629')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 2200; i++) {
    const green = i % 4 === 0
    ctx.fillStyle = green ? 'rgba(74, 96, 57, 0.32)' : 'rgba(49, 34, 20, 0.3)'
    const size = 1 + Math.random() * 3
    ctx.fillRect(Math.random() * 512, Math.random() * 512, size, size)
  }
  ctx.strokeStyle = 'rgba(52, 38, 20, 0.46)'
  ctx.lineWidth = 3
  for (let row = 0; row < 4; row++) {
    const y = 70 + row * 112
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 24) {
      const offset = Math.floor(x / 24) % 2 === 0 ? 0 : 9
      if (x === 0) ctx.moveTo(x, y + offset)
      else ctx.lineTo(x, y + offset)
    }
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(224, 173, 100, 0.2)'
  ctx.lineWidth = 1
  for (let x = 22; x < 512; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 512)
    ctx.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(2, 2)
  return texture
}

function makeClayTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, '#b48a60')
  gradient.addColorStop(1, '#785637')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(53, 37, 22, 0.28)' : 'rgba(206, 166, 116, 0.22)'
    const size = 1 + Math.random() * 2
    ctx.fillRect(Math.random() * 256, Math.random() * 256, size, size)
  }
  ctx.strokeStyle = 'rgba(57, 40, 24, 0.35)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 6; i++) {
    const y = 24 + i * 38
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(256, y + 3)
    ctx.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  return texture
}

function addMesh(group: Group, geometry: BufferGeometry, material: MeshStandardMaterial) {
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

export function buildJueModel(): JueModel {
  const vessel = new Group()
  vessel.name = 'bronze-jue-vessel'
  const texture = makeBronzeTexture()
  const clayTexture = makeClayTexture()
  bronze.map = texture
  bronze.needsUpdate = true
  darkBronze.map = texture
  darkBronze.needsUpdate = true
  clay.map = clayTexture
  clay.needsUpdate = true
  clayDark.map = clayTexture
  clayDark.needsUpdate = true
  coreMaterial.map = clayTexture
  coreMaterial.needsUpdate = true

  const bodyProfile = [
    new Vector2(0.22, -0.55),
    new Vector2(0.29, -0.4),
    new Vector2(0.42, -0.2),
    new Vector2(0.5, 0.05),
    new Vector2(0.46, 0.28),
    new Vector2(0.53, 0.5),
    new Vector2(0.6, 0.6),
  ]
  addMesh(vessel, new LatheGeometry(bodyProfile, 56), bronze)

  const rim = addMesh(vessel, new TorusGeometry(0.595, 0.028, 8, 56), darkBronze)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.6

  const spout = addMesh(vessel, new CylinderGeometry(0.09, 0.36, 0.9, 4, 1, true), bronze)
  spout.rotation.x = -Math.PI / 2
  spout.position.set(0, 0.39, 0.82)
  spout.scale.set(1.8, 1, 0.48)

  const tail = addMesh(vessel, new ConeGeometry(0.24, 0.65, 4, 1, true), bronze)
  tail.rotation.x = Math.PI / 2
  tail.position.set(0, 0.38, -0.7)
  tail.scale.set(1.2, 1, 0.65)

  const handle = addMesh(vessel, new TorusGeometry(0.34, 0.06, 8, 32, Math.PI * 1.35), darkBronze)
  handle.rotation.y = Math.PI / 2
  handle.rotation.z = -0.25
  handle.position.set(0, 0.3, -0.58)

  for (const [x, z] of [[-0.5, 0.32], [0.5, 0.32], [0, -0.52]]) {
    const leg = addMesh(vessel, new CylinderGeometry(0.04, 0.085, 0.92, 8), bronze)
    leg.position.set(x, -0.9, z)
    leg.rotation.z = x * 0.18
    leg.rotation.x = z < 0 ? 0.12 : -0.08
  }

  for (const x of [-0.22, 0.22]) {
    const post = addMesh(vessel, new CylinderGeometry(0.03, 0.04, 0.24, 8), darkBronze)
    post.position.set(x, 0.75, 0.16)
    const cap = addMesh(vessel, new SphereGeometry(0.07, 12, 8), darkBronze)
    cap.position.set(x, 0.89, 0.16)
  }

  const band = addMesh(vessel, new TorusGeometry(0.51, 0.02, 6, 56), darkBronze)
  band.rotation.x = Math.PI / 2
  band.position.y = 0.06
  const band2 = addMesh(vessel, new TorusGeometry(0.49, 0.015, 6, 56), darkBronze)
  band2.rotation.x = Math.PI / 2
  band2.position.y = 0.34

  for (const x of [-0.5, 0.5]) {
    const flange = addMesh(vessel, new CylinderGeometry(0.035, 0.035, 0.48, 4), darkBronze)
    flange.position.set(x, 0.2, 0)
    flange.rotation.z = Math.PI / 2
  }

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    const stud = addMesh(vessel, new SphereGeometry(0.035, 8, 6), darkBronze)
    stud.position.set(Math.cos(angle) * 0.48, 0.21, Math.sin(angle) * 0.48)
  }

  vessel.position.y = 0.12
  vessel.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })

  const fanHomes: Record<OuterFanId, Vector3> = {
    'outer-1': new Vector3(-2.25, 0.06, 1.9),
    'outer-2': new Vector3(2.25, 0.06, 1.8),
    'outer-3': new Vector3(2.15, 0.06, -1.85),
    'outer-4': new Vector3(-2.2, 0.06, -1.9),
  }
  const fanSlots: Record<OuterFanId, Vector3> = {
    'outer-1': new Vector3(0, 0.06, 0),
    'outer-2': new Vector3(0, 0.06, 0),
    'outer-3': new Vector3(0, 0.06, 0),
    'outer-4': new Vector3(0, 0.06, 0),
  }
  const fans = {} as Record<OuterFanId, FanMesh>
  const fanIds: OuterFanId[] = ['outer-1', 'outer-2', 'outer-3', 'outer-4']
  fanIds.forEach((id, index) => {
    const geometry = new CylinderGeometry(0.55, 0.62, 0.82, 36, 1, true, index * Math.PI / 2, Math.PI / 2)
    const material = index % 2 === 0 ? clay : clayDark
    const mesh = new Mesh(geometry, material)
    mesh.name = id
    mesh.userData.fanId = id
    mesh.userData.home = fanHomes[id].clone()
    mesh.userData.slot = fanSlots[id].clone()
    mesh.position.copy(fanHomes[id])
    mesh.rotation.y = index * 0.38
    mesh.castShadow = true
    mesh.receiveShadow = true
    fans[id] = mesh
  })

  const core = new Mesh(new CylinderGeometry(0.4, 0.33, 0.95, 32), coreMaterial)
  core.name = 'core'
  core.castShadow = true
  core.receiveShadow = true
  const coreHome = new Vector3(0, 0.08, 2.5)
  const coreSlot = new Vector3(0, 0.08, 0)
  core.position.copy(coreHome)

  return { vessel, core, fans, fanHomes, fanSlots, coreHome, coreSlot }
}