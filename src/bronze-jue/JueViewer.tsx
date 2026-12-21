import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Icon } from '../icons'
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

type ViewerProps = {
  state: ObservationState
  onIdentify: (part: PartId) => void
}

type Point = { id: PartId; x: number; y: number }

// 照片 1960.78 在正方形观察窗内的教学标注，坐标单位为百分比。
const photoPoints: Point[] = [
  { id: 'spout', x: 26, y: 21 },
  { id: 'tail', x: 73, y: 19 },
  { id: 'handle', x: 75, y: 41 },
  { id: 'pillars', x: 54, y: 13 },
  { id: 'legs', x: 43, y: 76 },
  { id: 'decor', x: 58, y: 45 },
]

// 按投影位置分到两侧，各列自上而下排开。文字和可触控区域始终保持屏幕尺寸。
function labelPositions(points: Point[]) {
  const ordered = [...points].sort((a, b) => a.x - b.x)
  const labels = new Map<PartId, { x: number; y: number }>()
  const middle = Math.ceil(ordered.length / 2)
  for (const [side, column] of [ordered.slice(0, middle), ordered.slice(middle)].entries()) {
    let next = 11
    column.sort((a, b) => a.y - b.y).forEach(({ id, y }, i) => {
      const beforeNext = column[i + 1] ? column[i + 1].y - 15 : 89
      const top = Math.max(next, Math.min(y, beforeNext, 89 - 18 * (column.length - 1 - i)))
      labels.set(id, { x: side ? 87 : 13, y: top })
      next = top + 18
    })
  }
  return labels
}

function Markers({ points, state, onIdentify }: ViewerProps & { points: Point[] }) {
  const labels = labelPositions(points)
  const status = (id: PartId) => state.selected === id ? 'selected' : state.identified.includes(id) ? 'identified' : ''
  return (
    <div className="jue-markers" role="group" aria-label="器物标注">
      <svg width="100%" height="100%" aria-hidden="true">
        {points.map(({ id, x, y }) => {
          const label = labels.get(id)!
          return (
            <g key={id} className={status(id)}>
              <line x1={x + '%'} y1={y + '%'} x2={label.x + '%'} y2={label.y + '%'} />
              <circle cx={x + '%'} cy={y + '%'} r={state.selected === id ? 7 : 5} />
            </g>
          )
        })}
      </svg>
      {points.map(({ id }) => {
        const label = labels.get(id)!
        return (
          <button
            key={id}
            className={status(id)}
            style={{ left: label.x + '%', top: label.y + '%' }}
            aria-pressed={state.selected === id}
            onClick={() => onIdentify(id)}
          >
            <span>{PART_NAMES[id]}</span>
          </button>
        )
      })}
    </div>
  )
}

const initialView = { yaw: -0.66, pitch: 0.11, distance: 5.7 }

export default function JueViewer({ state, onIdentify }: ViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const renderRef = useRef<(() => void) | null>(null)
  const view = useRef({ ...initialView })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [degraded, setDegraded] = useState(false)
  const [showLabels, setShowLabels] = useState(true)
  const [points, setPoints] = useState<Point[] | null>(null)

  function resetView() {
    view.current = { ...initialView }
    renderRef.current?.()
  }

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
    renderer.shadowMap.type = THREE.PCFShadowMap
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
        if (!(obj instanceof THREE.Mesh)) return
        obj.geometry.dispose()
        for (const material of [obj.material].flat()) {
          material.map?.dispose()
          material.dispose()
        }
      })
    }
    let model: THREE.Object3D | undefined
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

        realModel.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            // 扫描文件未带法线，用相邻三角面计算光照，保留原顶点、贴图和教学坐标。
            if (!object.geometry.hasAttribute('normal')) object.geometry.computeVertexNormals()
            object.castShadow = true
            object.receiveShadow = true
            const materials = Array.isArray(object.material) ? object.material : [object.material]
            for (const material of materials) {
              if (material instanceof THREE.MeshStandardMaterial) {
                material.flatShading = false
                material.envMapIntensity = 1.15
              }
            }
          }
        })
        scene.add(realModel)
        model = realModel
        updateCamera()
        canvas.dataset.model = 'real'
      },
      undefined,
      () => {
        if (!disposed) setDegraded(true)
      },
    )

    const table = new THREE.Mesh(
      new THREE.CircleGeometry(3.3, 64),
      new THREE.ShadowMaterial({ color: 0x070905, opacity: 0.32 }),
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
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.radius = 5
    key.shadow.normalBias = 0.008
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

    // 镜头、尺寸或模型变更时才重绘，标注和点击使用同一组屏幕坐标。
    function updateCamera() {
      if (!model) return
      const { yaw, pitch, distance } = view.current
      const cp = Math.cos(pitch)
      camera.position.set(
        Math.sin(yaw) * cp * distance,
        Math.sin(pitch) * distance + 0.45,
        Math.cos(yaw) * cp * distance,
      )
      camera.lookAt(0, 0.05, 0)
      renderer.render(scene, camera)
      const world = model.matrixWorld
      setPoints(ALL_PARTS.map(id => {
        const p = new THREE.Vector3(...hotspots3D[id]).applyMatrix4(world).project(camera)
        return { id, x: (p.x + 1) * 50, y: (1 - p.y) * 50 }
      }).filter(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 100))
    }

    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      view.current.distance = THREE.MathUtils.clamp(view.current.distance * (1 + event.deltaY * 0.001), 2.7, 7.2)
      updateCamera()
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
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
    renderRef.current = updateCamera

    return () => {
      disposed = true
      canvas.removeEventListener('wheel', wheel)
      observer.disconnect()
      releaseMeshes(scene)
      key.shadow.dispose()
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderRef.current = null
    }
  }, [degraded])

  function pick(event: React.PointerEvent, targets: Point[]) {
    if (!showLabels) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    let nearest: PartId | undefined
    let radius = 22
    for (const point of targets) {
      const distance = Math.hypot(point.x * rect.width / 100 - x, point.y * rect.height / 100 - y)
      if (distance < radius) {
        nearest = point.id
        radius = distance
      }
    }
    if (nearest) onIdentify(nearest)
  }

  return (
    <div className="jue-stage-panel">
      <div className="lz-3d jue-viewer" ref={hostRef}>
        {degraded ? (
          <div className="jue-photo" data-testid="jue-3d" data-degraded="true">
            <img src={`${BASE}cases/bronze-jue/1960.78_web.jpg`} alt="克利夫兰艺术博物馆藏青铜爵 1960.78" />
            <div className="jue-photo-hits" onPointerUp={event => pick(event, photoPoints)} />
            {showLabels && <Markers points={photoPoints} state={state} onIdentify={onIdentify} />}
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              data-testid="jue-3d"
              tabIndex={0}
              aria-label="青铜爵扫描模型。拖动或用方向键旋转，滚轮缩放，点选标注查看部位。"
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
                  view.current.yaw += dx * 0.009
                  view.current.pitch = Math.max(-0.15, Math.min(1.25, view.current.pitch + dy * 0.008))
                  current.x = event.clientX
                  current.y = event.clientY
                  renderRef.current?.()
                }
              }}
              onPointerUp={(event) => {
                const current = drag.current
                drag.current = null
                if (current && !current.moved) pick(event, points ?? [])
                event.currentTarget.releasePointerCapture(event.pointerId)
              }}
              onPointerCancel={() => { drag.current = null }}
              onKeyDown={(event) => {
                const step = 0.12
                if (event.key === 'ArrowLeft') view.current.yaw -= step
                else if (event.key === 'ArrowRight') view.current.yaw += step
                else if (event.key === 'ArrowUp') view.current.pitch = Math.max(-0.15, view.current.pitch - 0.08)
                else if (event.key === 'ArrowDown') view.current.pitch = Math.min(1.25, view.current.pitch + 0.08)
                else return
                event.preventDefault()
                renderRef.current?.()
              }}
            />
            {!points && <span className="jue-loading" role="status">正在载入三维扫描模型…</span>}
            {showLabels && points && <Markers points={points} state={state} onIdentify={onIdentify} />}
          </>
        )}
      </div>
      <div className="jue-toolbar">
        {degraded ? (
          <span role="status">三维暂不可用，改用馆藏照片 1960.78</span>
        ) : (
          <span><span>三维扫描 2020:31.1　</span>拖动旋转<span> · 滚轮缩放</span></span>
        )}
        <button type="button" aria-pressed={showLabels} onClick={() => setShowLabels(!showLabels)}>
          <Icon name="pin" size={17} />标注
        </button>
        {!degraded && (
          <button type="button" onClick={resetView} aria-label="复位视角">
            <Icon name="target" size={17} />复位
          </button>
        )}
      </div>
    </div>
  )
}
