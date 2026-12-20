import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ALL_PARTS, type ObservationState, type PartId, PART_NAMES } from './observation'

const BASE = import.meta.env.BASE_URL

// 2020:31.1 扫描网格的局部坐标。选点仅作教学标注，不代表实物测量值。
const hotspots3D: Record<PartId, [number, number, number]> = {
  spout: [0.737, -0.078, -5.570],
  tail: [-0.799, -0.212, -5.236],
  handle: [-0.342, 0.556, -5.931],
  pillars: [0.073, 0.201, -5.129],
  legs: [-0.601, 0.560, -6.901],
  decor: [-0.158, 0.208, -6.109],
}

const labelOffsets: Record<PartId, [number, number, number]> = {
  spout: [-0.24, 0.14, 0],
  tail: [0.24, 0.14, 0],
  handle: [0.36, 0, 0],
  pillars: [0, 0.18, 0],
  legs: [0.34, -0.06, 0],
  decor: [-0.48, -0.02, 0],
}

function createLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = text.length * 28 + 28
  canvas.height = 48
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(27, 23, 16, 0.92)'
  ctx.beginPath()
  ctx.roundRect(0, 0, canvas.width, canvas.height, 8)
  ctx.fill()
  ctx.fillStyle = '#fff4d8'
  ctx.font = 'bold 28px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, 25)
  const texture = new THREE.CanvasTexture(canvas)
  texture.minFilter = THREE.LinearFilter
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(canvas.width / 220, canvas.height / 220, 1)
  sprite.renderOrder = 1000
  return sprite
}

function JueViewer2D({
  state,
  onIdentify,
}: {
  state: ObservationState
  onIdentify: (part: PartId) => void
}) {
  // 兼容显示对应克利夫兰 1960.78 的完整照片。
  const positions: Record<PartId, [number, number]> = {
    spout: [22, 30],
    tail: [73, 26],
    handle: [73, 47],
    pillars: [40, 24],
    legs: [42, 76],
    decor: [49, 50],
  }
  return (
    <div className="jue-2d" data-testid="jue-3d" data-degraded="true">
      <div className="jue-2d-stage">
        <img src={`${BASE}cases/bronze-jue/1960.78_web.jpg`} alt="商代青铜爵" />
        <div className="jue-2d-hits" aria-label="点击部位标注">
          {ALL_PARTS.map((part) => {
            const identified = state.identified.includes(part)
            return (
              <button
                key={part}
                type="button"
                className={`jue-2d-part ${identified ? 'identified' : ''}`}
                style={{ left: positions[part][0] + '%', top: positions[part][1] + '%' }}
                aria-label={PART_NAMES[part]}
                onClick={() => onIdentify(part)}
              >
                {PART_NAMES[part]}
              </button>
            )
          })}
        </div>
      </div>
      <p className="jue-2d-note">三维暂不可用，已切换到馆藏照片 1960.78。</p>
    </div>
  )
}

export default function JueViewer({
  state,
  onIdentify,
}: {
  state: ObservationState
  onIdentify: (part: PartId) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<{
    updateCamera: () => void
    camera: THREE.PerspectiveCamera
    hotspots: THREE.Mesh[]
  } | null>(null)
  const yaw = useRef(-0.66)
  const pitch = useRef(0.11)
  const distance = useRef(5.7)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const stateRef = useRef(state)
  const [degraded, setDegraded] = useState(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host || degraded) return
    let disposed = false
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      setDegraded(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.35

    const scene = new THREE.Scene()
    scene.background = null
    scene.fog = null
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.04)
    room.dispose()
    scene.environment = environment.texture
    scene.environmentIntensity = 0.9
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40)

    const releaseMeshes = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Line)) return
        obj.geometry.dispose()
        for (const material of [obj.material].flat()) {
          material.map?.dispose()
          material.dispose()
        }
      })
    }
    const hotspots: THREE.Mesh[] = []
    const labels: THREE.Sprite[] = []
    const lines: THREE.Line[] = []
    const loader = new GLTFLoader()
    loader.load(
      `${BASE}cases/bronze-jue/model/2020-31-1_3d.glb`,
      (gltf) => {
        const realModel = gltf.scene
        if (disposed) return releaseMeshes(realModel)

        // 用三足所在平面的法向校正扫描姿态，流与尾确定左右方向。
        const up = new THREE.Vector3(0.232, -0.167, 1).normalize()
        const front = new THREE.Vector3().subVectors(
          new THREE.Vector3(...hotspots3D.tail), new THREE.Vector3(...hotspots3D.spout),
        ).cross(up).normalize()
        const right = new THREE.Vector3().crossVectors(up, front)
        const basis = new THREE.Matrix4().makeBasis(right, up, front)
        realModel.setRotationFromMatrix(basis.clone().transpose())
        const box = new THREE.Box3().setFromObject(realModel, true)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        const scale = 2.3 / Math.max(size.x, size.y, size.z)
        realModel.scale.setScalar(scale)
        realModel.position.set(-center.x * scale, -1.2 - box.min.y * scale, -center.z * scale)

        for (const partId of ALL_PARTS) {
          const pos = new THREE.Vector3(...hotspots3D[partId])
          const geometry = new THREE.SphereGeometry(0.05, 16, 16)
          const material = new THREE.MeshBasicMaterial({
            color: 0xe8a040,
            transparent: true,
            opacity: 0.85,
            depthTest: false,
          })
          const mesh = new THREE.Mesh(geometry, material)
          mesh.position.copy(pos)
          mesh.userData.partId = partId
          mesh.renderOrder = 999
          realModel.add(mesh)
          hotspots.push(mesh)

          const labelPos = new THREE.Vector3(...labelOffsets[partId]).applyMatrix4(basis).add(pos)
          const sprite = createLabelSprite(PART_NAMES[partId])
          sprite.position.copy(labelPos)
          realModel.add(sprite)
          labels.push(sprite)

          const lineGeometry = new THREE.BufferGeometry().setFromPoints([pos, labelPos])
          const lineMaterial = new THREE.LineBasicMaterial({
            color: 0xc6975c,
            transparent: true,
            opacity: 0.5,
            depthTest: false,
          })
          const line = new THREE.Line(lineGeometry, lineMaterial)
          line.renderOrder = 998
          realModel.add(line)
          lines.push(line)
        }

        realModel.traverse((object) => {
          if (object instanceof THREE.Mesh && !object.userData.partId) {
            object.castShadow = true
            object.receiveShadow = true
            const materials = Array.isArray(object.material) ? object.material : [object.material]
            for (const material of materials) {
              if (material instanceof THREE.MeshStandardMaterial) material.envMapIntensity = 1.05
            }
          }
        })
        scene.add(realModel)
        canvas.dataset.model = 'real'
      },
      undefined,
      () => {
        if (!disposed) setDegraded(true)
      },
    )

    const table = new THREE.Mesh(
      new THREE.CircleGeometry(3.3, 64),
      new THREE.MeshStandardMaterial({ color: 0x373126, roughness: 0.92, metalness: 0 }),
    )
    table.rotation.x = -Math.PI / 2
    table.position.y = -1.2
    table.receiveShadow = true
    scene.add(table)

    const hemi = new THREE.HemisphereLight(0xfff4dc, 0x2a2118, 0.7)
    scene.add(hemi)
    const key = new THREE.DirectionalLight(0xffdfae, 2.6)
    key.position.set(-3.6, 5.2, 4.4)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.near = 0.5
    key.shadow.camera.far = 18
    key.shadow.bias = -0.0005
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x8db7d6, 1.1)
    rim.position.set(4.5, 3.2, -3.8)
    scene.add(rim)
    const fill = new THREE.PointLight(0xffc88a, 0.75, 10)
    fill.position.set(0, 1.8, 2.8)
    scene.add(fill)

    const updateCamera = () => {
      const cp = Math.cos(pitch.current)
      camera.position.set(
        Math.sin(yaw.current) * cp * distance.current,
        Math.sin(pitch.current) * distance.current + 0.45,
        Math.cos(yaw.current) * cp * distance.current,
      )
      camera.lookAt(0, 0.05, 0)
    }
    updateCamera()

    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      distance.current = Math.max(2.7, Math.min(7.2, distance.current * (1 + event.deltaY * 0.001)))
      updateCamera()
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    const clock = new THREE.Clock()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    const animate = () => {
      const time = clock.getElapsedTime()
      const current = stateRef.current
      for (let i = 0; i < hotspots.length; i++) {
        const hotspot = hotspots[i]
        const label = labels[i]
        const line = lines[i]
        const partId = hotspot.userData.partId as PartId
        const identified = current.identified.includes(partId)
        const material = hotspot.material as THREE.MeshBasicMaterial
        if (identified) {
          material.color.setHex(0x6b9e3a)
          material.opacity = 0.7
          hotspot.scale.setScalar(1)
          label.visible = false
          line.visible = false
        } else {
          material.color.setHex(0xe8a040)
          material.opacity = 0.85
          const pulse = reduceMotion.matches ? 1 : 1 + Math.sin(time * 3) * 0.15
          hotspot.scale.setScalar(pulse)
          label.visible = true
          line.visible = true
        }
      }
      renderer.render(scene, camera)
      raf = requestAnimationFrame(animate)
    }
    animate()

    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      updateCamera()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    canvas.dataset.renderer = 'webgl'
    sceneRef.current = { updateCamera, camera, hotspots }

    return () => {
      disposed = true
      canvas.removeEventListener('wheel', wheel)
      cancelAnimationFrame(raf)
      observer.disconnect()
      releaseMeshes(scene)
      key.shadow.dispose()
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      sceneRef.current = null
    }
  }, [degraded])

  const pick = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const scene = sceneRef.current
    const canvas = canvasRef.current
    if (!scene || !canvas) return
    const rect = canvas.getBoundingClientRect()
    const raycaster = new THREE.Raycaster()
    const point = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.setFromCamera(point, scene.camera)
    const hit = raycaster.intersectObjects(scene.hotspots, false)[0]
    if (!hit) return
    const partId = hit.object.userData.partId as PartId | undefined
    if (partId) onIdentify(partId)
  }

  if (degraded) return <JueViewer2D state={state} onIdentify={onIdentify} />

  return (
    <div className="jue-viewer" ref={hostRef}>
      <canvas
        ref={canvasRef}
        className="jue-canvas"
        data-testid="jue-3d"
        tabIndex={0}
        aria-label="可拖动旋转、缩放观察的真实青铜爵三维模型；点击热点标注部位"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, moved: false }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const current = drag.current
          if (!current) return
          const dx = event.clientX - current.x
          const dy = event.clientY - current.y
          if (Math.abs(dx) + Math.abs(dy) > 4) current.moved = true
          if (current.moved) {
            yaw.current += dx * 0.009
            pitch.current = Math.max(-0.15, Math.min(1.25, pitch.current + dy * 0.008))
            current.x = event.clientX
            current.y = event.clientY
            sceneRef.current?.updateCamera()
          }
        }}
        onPointerUp={(event) => {
          const current = drag.current
          drag.current = null
          if (current && !current.moved) pick(event)
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onPointerCancel={() => { drag.current = null }}
        onKeyDown={(event) => {
          const step = 0.12
          if (event.key === 'ArrowLeft') yaw.current -= step
          else if (event.key === 'ArrowRight') yaw.current += step
          else if (event.key === 'ArrowUp') pitch.current = Math.max(-0.15, pitch.current - 0.08)
          else if (event.key === 'ArrowDown') pitch.current = Math.min(1.25, pitch.current + 0.08)
          else return
          event.preventDefault()
          sceneRef.current?.updateCamera()
        }}
      />
      <p className="jue-viewer-hint">
        {state.identified.length === ALL_PARTS.length
          ? '全部部位已识别 · 拖动旋转观察'
          : `拖动旋转 · 滚轮缩放 · 点击热点标注（${state.identified.length}/${ALL_PARTS.length}）`}
      </p>
    </div>
  )
}
