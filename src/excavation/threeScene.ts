import * as THREE from 'three'
import { cameraY, viewScale, type Model } from './terrain'
import { earthMaterial } from './earthMaterial'

export function openScene(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
  const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 65)
  const scene = new THREE.Scene()
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 fieldPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfieldPosition = position;',
      )
    shader.fragmentShader =
      'varying vec3 fieldPosition;\n' +
      earthMaterial +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= pow(soilTone(fieldPosition),2.0);',
      )
  }
  const lineMaterial = new THREE.LineBasicMaterial({ vertexColors: true })
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material)
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMaterial)
  scene.add(mesh, lines)
  let last: Model | undefined
  function render(model: Model, w: number, h: number, angle: number) {
    if (model !== last) {
      last = model
      const vertices: number[] = [],
        colors: number[] = [],
        edges: number[] = [],
        inks: number[] = []
      for (const t of model.triangles) {
        const col = new THREE.Color('rgb(' + t.color.join(',') + ')')
        for (const pt of t.p) {
          vertices.push(...pt)
          colors.push(col.r, col.g, col.b)
        }
      }
      for (const e of model.threads) {
        const col = new THREE.Color(e.color)
        edges.push(...e.a, ...e.b)
        inks.push(col.r, col.g, col.b, col.r, col.g, col.b)
      }
      const geo = (p: number[], c: number[]) => {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
        return g
      }
      mesh.geometry.dispose()
      lines.geometry.dispose()
      mesh.geometry = geo(vertices, colors)
      lines.geometry = geo(edges, inks)
    }
    const scale = viewScale(w, h)
    Object.assign(camera, {
      left: -w / (2 * scale),
      right: w / (2 * scale),
      top: h / (2 * scale),
      bottom: -h / (2 * scale),
    })
    camera.position.set(16 * Math.cos(angle), cameraY + 16 / Math.sqrt(2), 16 * Math.sin(angle))
    camera.lookAt(0, cameraY, 0)
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    renderer.render(scene, camera)
  }
  return {
    render,
    dispose() {
      mesh.geometry.dispose()
      lines.geometry.dispose()
      material.dispose()
      lineMaterial.dispose()
      renderer.dispose()
    },
  }
}
