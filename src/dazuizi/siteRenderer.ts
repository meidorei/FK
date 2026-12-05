import { groundY, type Mesh, type V3 } from './siteMesh'
import { earthMaterial } from '../excavation/earthMaterial'

export interface SiteCamera {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  scale: number
  w: number
  h: number
}
export function screenPoint([x, y, z]: V3, c: SiteCamera): V3 {
  const dx = x - c.x,
    dz = z - c.z,
    dy = y - c.y,
    cs = Math.cos(c.yaw),
    sn = Math.sin(c.yaw)
  const forward = dz * cs - dx * sn,
    cp = Math.cos(c.pitch),
    sp = Math.sin(c.pitch)
  return [
    c.w / 2 + (dx * cs + dz * sn) * c.scale,
    c.h / 2 + (forward * sp - dy * cp) * c.scale,
    dy * sp + forward * cp,
  ]
}
export function groundPoint(x: number, y: number, c: SiteCamera): [number, number] {
  const xx = (x - c.w / 2) / c.scale,
    yy = (y - c.h / 2) / c.scale,
    cs = Math.cos(c.yaw),
    sn = Math.sin(c.yaw)
  let dx = c.x,
    dz = c.z
  for (let i = 0; i < 4; i++) {
    const forward = (yy + (groundY(dx, dz) + 0.11 - c.y) * Math.cos(c.pitch)) / Math.sin(c.pitch)
    dx = c.x + xx * cs - forward * sn
    dz = c.z + xx * sn + forward * cs
  }
  return [dx, dz]
}
const water = 0x83a99f
interface Painter {
  mode: 'webgl' | 'software'
  draw: (meshes: Mesh[], c: SiteCamera, background?: number) => void
  dispose: () => void
}
function resize(canvas: HTMLCanvasElement, c: SiteCamera) {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.65),
    width = Math.max(1, Math.round(c.w * ratio)),
    height = Math.max(1, Math.round(c.h * ratio))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  return ratio
}
// The cut, cover and finds intersect at shallow angles. A per-pixel depth buffer also
// preserves their order in classrooms where a WebGL context cannot be created.
function software(canvas: HTMLCanvasElement, specimen: boolean): Painter {
  const ctx = canvas.getContext('2d', { alpha: specimen })
  if (!ctx) throw Error('当前浏览器无法绘制遗址')
  let frame: ImageData | undefined,
    zBuffer = new Float32Array(0),
    texture: Uint8Array | undefined
  let repaint: (() => void) | undefined
  const photo = new Image()
  photo.onload = () => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 128
    const material = tile.getContext('2d')
    if (!material) return
    material.drawImage(photo, 0, 0, 128, 128)
    const rgba = material.getImageData(0, 0, 128, 128).data
    texture = Uint8Array.from(
      { length: 128 * 128 },
      (_, i) => 0.3 * rgba[i * 4] + 0.58 * rgba[i * 4 + 1] + 0.12 * rgba[i * 4 + 2],
    )
    repaint?.()
  }
  if (!specimen) photo.src = './art/soil.webp'
  const grain = specimen
    ? Float32Array.from({ length: 16384 }, (_, i) => {
        const v = (Math.imul(i ^ (i >>> 6), 1597334677) >>> 0) / 4294967296
        return 0.955 + v * 0.09 + (v > 0.973 ? 0.14 : v < 0.018 ? -0.13 : 0)
      })
    : undefined
  const packed = (r: number, g: number, b: number) =>
    0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)
  return {
    mode: 'software',
    dispose() {
      photo.onload = null
      repaint = undefined
    },
    draw(meshes, c, background = water) {
      repaint = () => this.draw(meshes, c, background)
      const ratio = Math.min(devicePixelRatio || 1, 1.25, 1000 / c.w, 680 / c.h)
      const width = Math.max(1, Math.round(c.w * ratio)),
        height = Math.max(1, Math.round(c.h * ratio))
      if (!frame || frame.width !== width || frame.height !== height) {
        canvas.width = width
        canvas.height = height
        frame = ctx.createImageData(width, height)
        zBuffer = new Float32Array(width * height)
      }
      const pixels = new Uint32Array(frame.data.buffer)
      pixels.fill(specimen ? 0 : packed(background >> 16, (background >> 8) & 255, background & 255))
      zBuffer.fill(-Infinity)
      const projectedCamera = { ...c, w: width, h: height, scale: c.scale * ratio }
      const textureScale = 128 / 3
      for (const mesh of meshes)
        for (const face of mesh) {
          const [p, q, r] = face.p,
            [a, b, d] = face.p.map((v) => screenPoint(v, projectedCamera))
          const minX = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]) - 0.5)),
            maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], d[0]) - 0.5))
          const minY = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]) - 0.5)),
            maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], d[1]) - 0.5))
          if (minX > maxX || minY > maxY) continue
          const bx = b[0] - a[0],
            by = b[1] - a[1],
            dx = d[0] - a[0],
            dy = d[1] - a[1],
            det = bx * dy - by * dx
          if (Math.abs(det) < 1e-7) continue
          const duX = dy / det,
            duY = -dx / det,
            dvX = -by / det,
            dvY = bx / det
          const dzU = b[2] - a[2],
            dzV = d[2] - a[2]
          const red = face.color >> 16,
            green = (face.color >> 8) & 255,
            blue = face.color & 255,
            color = packed(red, green, blue)
          const textured = texture && meshes.length > 1 && p[1] > 1.8 && red > blue * 1.1
          const colors = face.vertexColors
          const duR = colors ? (colors[1] >> 16) - red : 0,
            dvR = colors ? (colors[2] >> 16) - red : 0
          const duG = colors ? ((colors[1] >> 8) & 255) - green : 0,
            dvG = colors ? ((colors[2] >> 8) & 255) - green : 0
          const duB = colors ? (colors[1] & 255) - blue : 0,
            dvB = colors ? (colors[2] & 255) - blue : 0
          for (let y = minY; y <= maxY; y++) {
            const atX = minX + 0.5 - a[0],
              atY = y + 0.5 - a[1]
            let u = atX * duX + atY * duY,
              v = atX * dvX + atY * dvY
            for (let x = minX, k = y * width + x; x <= maxX; x++, k++, u += duX, v += dvX) {
              if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue
              const z = a[2] + u * dzU + v * dzV
              if (z < zBuffer[k] - 0.00001) continue
              zBuffer[k] = z
              if (colors || specimen) {
                let shade = 1
                if (grain) {
                  const xx = p[0] + u * (q[0] - p[0]) + v * (r[0] - p[0]),
                    yy = p[1] + u * (q[1] - p[1]) + v * (r[1] - p[1])
                  const zz = p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2])
                  shade =
                    grain[
                      (Math.floor((xx + 0.7 * yy) * 116) & 127) +
                        ((Math.floor((zz - 0.53 * yy) * 116) & 127) << 7)
                    ]
                }
                pixels[k] = packed(
                  (red + u * duR + v * dvR) * shade,
                  (green + u * duG + v * dvG) * shade,
                  (blue + u * duB + v * dvB) * shade,
                )
              } else if (textured) {
                const tx = Math.floor((p[0] + u * (q[0] - p[0]) + v * (r[0] - p[0])) * textureScale) & 127
                const tz = Math.floor((p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2])) * textureScale) & 127
                const relief = 0.82 + texture![tz * 128 + tx] * 0.0017
                pixels[k] = packed(red * relief, green * relief, blue * relief)
              } else pixels[k] = color
            }
          }
        }
      ctx.putImageData(frame, 0, 0)
    },
  }
}
export function siteRenderer(canvas: HTMLCanvasElement, forceSoftware = false, specimen = false): Painter {
  const gl = forceSoftware
    ? null
    : canvas.getContext('webgl', { alpha: specimen, antialias: true, preserveDrawingBuffer: false })
  if (!gl) return software(canvas, specimen)
  function shader(type: number, source: string) {
    const s = gl!.createShader(type)!
    gl!.shaderSource(s, source)
    gl!.compileShader(s)
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) throw Error(gl!.getShaderInfoLog(s) || '着色程序失败')
    return s
  }
  const vertex = shader(
    gl.VERTEX_SHADER,
    `
    attribute vec3 position,color;uniform vec3 center;uniform vec4 angle;uniform vec2 scale;
    varying vec3 paint,world;
    void main(){world=position;vec3 p=position-center;float z=p.z*angle.x-p.x*angle.y;
      gl_Position=vec4((p.x*angle.x+p.z*angle.y)*scale.x,(p.y*angle.z-z*angle.w)*scale.y,-(p.y*angle.w+z*angle.z)/400.,1.);
      paint=color;}`,
  )
  const fragment = shader(
    gl.FRAGMENT_SHADER,
    `
    precision highp float;varying vec3 paint,world;uniform sampler2D soil;uniform float textured;
    ${earthMaterial}
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      ${specimen ? 'float detail=hash(floor((world.xz+vec2(.7,-.53)*world.y)*116.));gl_FragColor=vec4(paint*(.955+.09*detail+.14*step(.973,detail)-.13*step(detail,.018)),1.);return;' : ''}
      float grit=hash(floor(world.xz*108.));float relief=1.+(grit-.5)*.040;
      if(world.y>1.8 && paint.r>paint.b*1.10){
        float earth=dot(texture2D(soil,world.xz/3.).rgb,vec3(.30,.58,.12));
        float broad=soilNoise(world*.49)+.5*soilNoise(world*1.85);
        relief*=.91+.135*broad+textured*(earth-.42)*.57;
      } else if(world.y<0. && paint.g>paint.r){relief*=.94+.09*soilNoise(vec3(world.x*.8,0.,world.z*2.9));}
      gl_FragColor=vec4(paint*relief,1.);}`,
  )
  const program = gl.createProgram()!
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('遗址绘制程序未能连接')
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  const attrs = ['position', 'color'].map((n) => gl.getAttribLocation(program, n)),
    uniforms = ['center', 'angle', 'scale'].map((n) => gl.getUniformLocation(program, n))
  const buffers = new Map<Mesh, WebGLBuffer>()
  const tex = gl.createTexture(),
    hasTexture = gl.getUniformLocation(program, 'textured'),
    photo = new Image()
  let ready = false,
    repaint: (() => void) | undefined
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([110, 110, 110, 255]),
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  photo.onload = () => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 512
    const brush = tile.getContext('2d')
    if (!brush) return
    brush.drawImage(photo, 0, 0, 512, 512)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    ready = true
    repaint?.()
  }
  if (!specimen) photo.src = './art/soil.webp'
  return {
    mode: 'webgl',
    dispose() {
      photo.onload = null
      repaint = undefined
      for (const b of buffers.values()) gl.deleteBuffer(b)
      gl.deleteTexture(tex)
      gl.deleteProgram(program)
      queueMicrotask(() => {
        if (!canvas.isConnected && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      })
    },
    draw(meshes, c, background = water) {
      repaint = () => this.draw(meshes, c, background)
      resize(canvas, c)
      gl.viewport(0, 0, canvas.width, canvas.height)
      if (specimen) gl.clearColor(0, 0, 0, 0)
      else
        gl.clearColor((background >> 16) / 255, ((background >> 8) & 255) / 255, (background & 255) / 255, 1)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.useProgram(program)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1f(hasTexture, ready && meshes.length > 1 ? 1 : 0)
      gl.uniform3f(uniforms[0], c.x, c.y, c.z)
      gl.uniform4f(uniforms[1], Math.cos(c.yaw), Math.sin(c.yaw), Math.cos(c.pitch), Math.sin(c.pitch))
      gl.uniform2f(uniforms[2], (2 * c.scale) / c.w, (2 * c.scale) / c.h)
      const active = new Set(meshes)
      for (const [mesh, buffer] of buffers)
        if (!active.has(mesh)) {
          gl.deleteBuffer(buffer)
          buffers.delete(mesh)
        }
      for (const mesh of meshes) {
        if (!mesh.length) continue
        let buf = buffers.get(mesh)
        if (!buf) {
          buf = gl.createBuffer()!
          buffers.set(mesh, buf)
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          const data = new Float32Array(mesh.length * 18)
          let i = 0
          for (const f of mesh) {
            for (let j = 0; j < 3; j++) {
              const p = f.p[j],
                col = f.vertexColors?.[j] ?? f.color
              data[i++] = p[0]
              data[i++] = p[1]
              data[i++] = p[2]
              data[i++] = (col >> 16) / 255
              data[i++] = ((col >> 8) & 255) / 255
              data[i++] = (col & 255) / 255
            }
          }
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
        } else gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        attrs.forEach((a, i) => {
          gl.enableVertexAttribArray(a)
          gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, i * 12)
        })
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length * 3)
      }
    },
  }
}
