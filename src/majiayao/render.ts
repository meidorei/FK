import { museum, photo } from './catalog'
import { radiusAt, stride, vessel, type MeshCollection, type Seam, type Vec3 } from './vessel'
import { basis, identity, type TablePose } from './table'
import { softwarePottery } from './softwarePottery'

export type Camera = { center: Vec3; yaw: number; pitch: number; scale: number }
export type Placement = { ids: number[]; pose?: TablePose }
export type Frame = { camera: Camera; parts: Placement[]; lines?: Seam[] }
const turn = Math.PI * 2
let atlasPromise: Promise<HTMLCanvasElement> | undefined
// Reproject the four catalogue views onto the body of revolution. Rim interior and breaks are teaching surfaces.
export function paintedAtlas(): Promise<HTMLCanvasElement> {
  if (atlasPromise) return atlasPromise
  atlasPromise = (async () => {
    const images = await Promise.all(
      museum.photos.map(async (id) => {
        const image = new Image()
        image.src = photo(id)
        await image.decode()
        const c = document.createElement('canvas')
        c.width = image.naturalWidth
        c.height = image.naturalHeight
        const ctx = c.getContext('2d')!
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, c.width, c.height)
      }),
    )
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const ctx = c.getContext('2d')!,
      dst = ctx.createImageData(c.width, c.height)
    const centers = [224, 225, 235, 233],
      bases = [518, 517, 516, 518],
      rims = [169, 168, 168, 169]
    for (let j = 0; j < c.height; j++) {
      const t = 1 - (j + 0.5) / c.height,
        radius = radiusAt(t)
      for (let i = 0; i < c.width; i++) {
        const angle = ((i + 0.5) / c.width) * turn
        let weight = 0,
          red = 0,
          green = 0,
          blue = 0
        for (let k = 0; k < 4; k++) {
          const delta = angle - (k * Math.PI) / 2,
            facing = Math.cos(delta)
          if (facing < 0.57) continue
          const sine = Math.sin(delta),
            px = centers[k] + radius * 174 * sine
          let py = bases[k] - (bases[k] - rims[k]) * t + radius * 22 * facing
          py = Math.max(rims[k] + 1.4, Math.min(bases[k] - 0.4, py))
          // On the two end-on views a loop handle occludes a small patch of belly.
          const ramp = (v: number) => Math.max(0, Math.min(1, v))
          const underHandle =
            k % 2 === 1
              ? ramp((py - 344) / 27) * ramp((458 - py) / 23) * ramp((45 - Math.abs(px - centers[k])) / 22)
              : 0
          const sx = px + Math.sign(sine || 1) * underHandle * 36
          const img = images[k],
            fx = (sx / 468) * img.width,
            fy = (py / 624) * img.height
          const x = Math.floor(fx),
            y = Math.floor(fy),
            dx = fx - x,
            dy = fy - y
          // A narrow feather at the camera bisector preserves one painted stroke instead of averaging two edges.
          const w = Math.max(0, Math.min(1, (facing - .63) / .15)) ** 3
          const light = (1 + 0.085 * sine) * w
          for (const [offset, f] of [
            [0, (1 - dx) * (1 - dy)],
            [4, dx * (1 - dy)],
            [img.width * 4, (1 - dx) * dy],
            [(img.width + 1) * 4, dx * dy],
          ]) {
            const p = (y * img.width + x) * 4 + offset,
              amount = f * light
            red += img.data[p] * amount
            green += img.data[p + 1] * amount
            blue += img.data[p + 2] * amount
          }
          weight += w
        }
        const n = (j * c.width + i) * 4
        dst.data.set([red / weight, green / weight, blue / weight, 255], n)
      }
    }
    ctx.putImageData(dst, 0, 0)
    return c
  })().catch((error) => {
    atlasPromise = undefined
    throw error
  })
  return atlasPromise
}
const vs = `
attribute vec3 pos, norm; attribute vec2 uv; attribute float kind;
uniform mat3 rotation, camera; uniform vec3 offset, center; uniform vec2 scale;
uniform float line; varying vec2 tex; varying vec3 normal, local; varying float material;
void main(){
  vec3 v=camera*(rotation*pos+offset-center);
  gl_Position=vec4(v.xy*scale,-v.z*.12-line*.00055,1.);
  normal=camera*rotation*norm; local=pos; tex=uv; material=kind;
}`
const fs = `
precision highp float;
varying vec2 tex; varying vec3 normal,local; varying float material;
uniform sampler2D painted; uniform float line;
float hash(vec3 v){return fract(sin(dot(v,vec3(63.31,17.17,91.7)))*22601.3);}
void main(){
  if(line>.5){gl_FragColor=vec4(.99,.82,.46,1.);return;}
  vec3 n=normalize(normal);
  float grit=hash(floor(local*480.)), patch=hash(floor(local*71.));
  vec3 clay;
  if(material<.5)clay=texture2D(painted,tex).rgb;
  else if(material<1.5)clay=mix(vec3(.46,.29,.184),vec3(.68,.47,.31),.38*grit+.2*patch+.2+.09*sin(local.y*98.));
  else if(material<2.5)clay=mix(vec3(.33,.21,.15),vec3(.81,.61,.425),.55*grit+.26*patch);
  else if(material<3.5){
    vec3 handle=texture2D(painted,vec2(.32+.15*tex.y,.06+.14*tex.x)).rgb;
    vec2 rootUV=vec2(atan(local.x,local.z)/6.2831853,.5+.5*local.y);
    float neck=smoothstep(.06,.24,min(tex.x,1.-tex.x));
    clay=mix(texture2D(painted,rootUV).rgb,handle,neck)*(.96+.07*grit);
  }
  else clay=texture2D(painted,tex).rgb*vec3(.95,.91,.86)*(.80+.23*grit+.09*patch);
  float light=.65+.45*max(0.,dot(n,normalize(vec3(-.59,.65,.72))))+.085*max(0.,dot(n,vec3(.8,.2,-.5)));
  if(material>.5 && material<1.5)light*=.54+.34*clamp(local.y*.5+.5,0.,1.);
  gl_FragColor=vec4(clay*light,1.);
}`
function gpu(canvas: HTMLCanvasElement, atlas: HTMLCanvasElement, model: MeshCollection) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || '陶器着色器编译失败')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('陶器着色器链接失败')
  gl.useProgram(program)
  const attribute = (name: string) => gl.getAttribLocation(program, name)
  const attributes = ['pos', 'norm', 'uv', 'kind'].map(attribute)
  const u = Object.fromEntries(
    ['rotation', 'camera', 'offset', 'center', 'scale', 'line', 'painted'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  )
  const buffer = (array: Float32Array) => {
    const b = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW)
    return b
  }
  const meshes = model.meshes.map((m) => buffer(m.vertices))
  const lines = new Map<Seam, WebGLBuffer>(model.seams.map((s) => [s, buffer(s.lines)]))
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(u.painted, 0)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  function place(p: Placement) {
    const pose = p.pose ?? identity
    gl!.uniformMatrix3fv(u.rotation, false, basis(pose.yaw, pose.pitch, pose.roll))
    gl!.uniform3fv(u.offset, pose.offset)
  }
  return {
    mode: 'webgl',
    draw({ camera, parts, lines: show = [] }: Frame) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(u.camera, false, basis(camera.yaw, camera.pitch))
      gl.uniform3fv(u.center, camera.center)
      gl.uniform2f(u.scale, (camera.scale * 2 * canvas.height) / canvas.width, camera.scale * 2)
      gl.uniform1f(u.line, 0)
      for (const p of parts) {
        place(p)
        for (const id of p.ids) {
          gl.bindBuffer(gl.ARRAY_BUFFER, meshes[id])
          for (let j = 0; j < 4; j++) {
            gl.enableVertexAttribArray(attributes[j])
            gl.vertexAttribPointer(
              attributes[j],
              [3, 3, 2, 1][j],
              gl.FLOAT,
              false,
              stride * 4,
              [0, 3, 6, 8][j] * 4,
            )
          }
          gl.drawArrays(gl.TRIANGLES, 0, model.meshes[id].vertices.length / stride)
        }
      }
      for (const seam of show)
        for (const p of parts) {
          if (!p.ids.includes(seam.a) && !p.ids.includes(seam.b)) continue
          place(p)
          gl.uniform1f(u.line, 1)
          gl.bindBuffer(gl.ARRAY_BUFFER, lines.get(seam)!)
          attributes.slice(1).forEach((a) => gl.disableVertexAttribArray(a))
          gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 0, 0)
          gl.drawArrays(gl.LINES, 0, seam.lines.length / 3)
        }
    },
    dispose() {
      for (const b of [...meshes, ...lines.values()]) gl.deleteBuffer(b)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
export const makeRenderer = (canvas: HTMLCanvasElement, atlas: HTMLCanvasElement, model: MeshCollection = vessel()) =>
  gpu(canvas, atlas, model) ?? softwarePottery(canvas, atlas, model)
