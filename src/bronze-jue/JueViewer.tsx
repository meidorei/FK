import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ALL_PARTS, type ObservationState, type PartId, PART_NAMES } from './observation'

const BASE = import.meta.env.BASE_URL

const HOTSPOT_RATIOS: Record<PartId, [number, number, number]> = {
  spout: [0, 0.56, 0.7],
  tail: [0, 0.56, -0.7],
  handle: [0.85, 0.0, 0],
  pillars: [0, 0.9, 0.3],
  legs: [0, -0.8, 0],
  decor: [0, -0.16, 0],
}

const LABEL_OFFSET_RATIOS: Record<PartId, [number, number, number]> = {
  spout: [0, 0.18, 0.28],
  tail: [0, 0.18, -0.28],
  handle: [0.35, 0.08, 0],
  pillars: [0.18, 0.28, 0.05],
  legs: [0, -0.22, 0.18],
  decor: [-0.35, 0, 0],
}

function createLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 36
  const ctx = canvas.getContext('2d')!
  const radius = 6
  ctx.fillStyle = 'rgba(27, 23, 16, 0.85)'
  ctx.beginPath()
  ctx.moveTo(radius, 0)
  ctx.lineTo(128 - radius, 0)
  ctx.quadraticCurveTo(128, 0, 128, radius)
  ctx.lineTo(128, 36 - radius)
  ctx.quadraticCurveTo(128, 36, 128 - radius, 36)
  ctx.lineTo(radius, 36)
  ctx.quadraticCurveTo(0, 36, 0, 36 - radius)
  ctx.lineTo(0, radius)
  ctx.quadraticCurveTo(0, 0, radius, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(220, 184, 121, 0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#f3e6cd'
  ctx.font = 'bold 16px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 64, 18)
  const texture = new THREE.CanvasTexture(canvas)
  texture.minFilter = THREE.LinearFilter
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(0.5, 0.14, 1)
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
  const positions: Record<PartId, string> = {
    spout: 'left: 28%; top: 30%',
    tail: 'right: 25%; top: 30%',
    handle: 'right: 8%; top: 55%',
    pillars: 'left: 38%; top: 12%',
    legs: 'left: 50%; top: 85%; transform: translate(-50%, -50%)',
    decor: 'left: 50%; top: 52%; transform: translate(-50%, -50%)',
  }
  return (
    <div className="jue-2d" data-testid="jue-3d" data-degraded="true">
      <div className="jue-2d-stage">
        <img src={`${BASE}cases/bronze-jue/cover.jpg`} alt="商代青铜爵" />
        <div className="jue-2d-hits" aria-label="点击部位标注">
          {ALL_PARTS.map((part) => {
            const identified = state.identified.includes(part)
            return (
              <button
                key={part}
                type="button"
                className={`jue-2d-part ${identified ? 'identified' : ''}`}
                style={{ position: 'absolute', ...positions[part].split(';').reduce((acc, s) => {
                  const [k, v] = s.split(':').map((t) => t.trim())
                  acc[k] = v
                  return acc
                }, {} as Record<string, string>) }}
                aria-label={PART_NAMES[part]}
                onClick={() => onIdentify(part)}
              >
                {PART_NAMES[part]}
              </button>
            )
          })}
        </div>
      </div>
      <p className="jue-2d-note">当前浏览器不支持三维显示，已切换为兼容显示。</p>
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
    renderer: THREE.WebGLRenderer
    camera: THREE.PerspectiveCamera
    hotspots: THREE.Mesh[]
  } | null>(null)
  const yaw = useRef(0.15)
  const pitch = useRef(0.24)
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
    if (!canvas || !host) return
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
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = environment.texture
    scene.environmentIntensity = 0.9
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40)

    let realModel: THREE.Object3D | null = null
    const hotspots: THREE.Mesh[] = []
    const labels: THREE.Sprite[] = []
    const lines: THREE.Line[] = []
    const loader = new GLTFLoader()
    loader.load(
      `${BASE}cases/bronze-jue/model/2020-31-1_3d.glb`,
      (gltf) => {
        realModel = gltf.scene

        const rawBox = new THREE.Box3().setFromObject(realModel)
        const rawCenter = new THREE.Vector3()
        const rawSize = new THREE.Vector3()
        rawBox.getCenter(rawCenter)
        rawBox.getSize(rawSize)
        canvas.dataset.rawSize = `${rawSize.x.toFixed(2)},${rawSize.y.toFixed(2)},${rawSize.z.toFixed(2)}`

        for (const partId of ALL_PARTS) {
          const ratio = HOTSPOT_RATIOS[partId]
          const pos = new THREE.Vector3(
            rawCenter.x + ratio[0] * rawSize.x * 0.5,
            rawCenter.y + ratio[1] * rawSize.y * 0.5,
            rawCenter.z + ratio[2] * rawSize.z * 0.5,
          )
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

          const labelRatio = LABEL_OFFSET_RATIOS[partId]
          const labelPos = new THREE.Vector3(
            pos.x + labelRatio[0] * rawSize.x * 0.5,
            pos.y + labelRatio[1] * rawSize.y * 0.5,
            pos.z + labelRatio[2] * rawSize.z * 0.5,
          )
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

        realModel.rotation.set(-Math.PI / 2, 0, 0)
        realModel.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.castShadow = true
            object.receiveShadow = true
            const materials = Array.isArray(object.material) ? object.material : [object.material]
            for (const material of materials) {
              if (material instanceof THREE.MeshStandardMaterial) material.envMapIntensity = 1.05
            }
          }
        })
        const box = new THREE.Box3().setFromObject(realModel)
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)
        canvas.dataset.modelSize = `${size.x.toFixed(2)},${size.y.toFixed(2)},${size.z.toFixed(2)}`
        const scale = 2.3 / Math.max(size.x, size.y, size.z)
        realModel.scale.setScalar(scale)
        realModel.position.set(-center.x * scale, -0.95 - box.min.y * scale, -center.z * scale)
        scene.add(realModel)
        canvas.dataset.model = 'real'
      },
      undefined,
      () => {
        setDegraded(true)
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

    const clock = new THREE.Clock()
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
          const pulse = 1 + Math.sin(time * 3) * 0.15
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
    sceneRef.current = { renderer, camera, hotspots }

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      if (realModel) scene.remove(realModel)
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
            const scene = sceneRef.current
            if (scene) {
              const cp = Math.cos(pitch.current)
              scene.camera.position.set(
                Math.sin(yaw.current) * cp * distance.current,
                Math.sin(pitch.current) * distance.current + 0.45,
                Math.cos(yaw.current) * cp * distance.current,
              )
              scene.camera.lookAt(0, 0.05, 0)
            }
          }
        }}
        onPointerUp={(event) => {
          const current = drag.current
          drag.current = null
          if (current && !current.moved) pick(event)
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onWheel={(event) => {
          event.preventDefault()
          distance.current = Math.max(2.7, Math.min(7.2, distance.current * (1 + event.deltaY * 0.001)))
          const scene = sceneRef.current
          if (scene) {
            const cp = Math.cos(pitch.current)
            scene.camera.position.set(
              Math.sin(yaw.current) * cp * distance.current,
              Math.sin(pitch.current) * distance.current + 0.45,
              Math.cos(yaw.current) * cp * distance.current,
            )
            scene.camera.lookAt(0, 0.05, 0)
          }
        }}
        onKeyDown={(event) => {
          const step = 0.12
          if (event.key === 'ArrowLeft') yaw.current -= step
          else if (event.key === 'ArrowRight') yaw.current += step
          else if (event.key === 'ArrowUp') pitch.current = Math.max(-0.15, pitch.current - 0.08)
          else if (event.key === 'ArrowDown') pitch.current = Math.min(1.25, pitch.current + 0.08)
          else return
          event.preventDefault()
          const scene = sceneRef.current
          if (scene) {
            const cp = Math.cos(pitch.current)
            scene.camera.position.set(
              Math.sin(yaw.current) * cp * distance.current,
              Math.sin(pitch.current) * distance.current + 0.45,
              Math.cos(yaw.current) * cp * distance.current,
            )
            scene.camera.lookAt(0, 0.05, 0)
          }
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