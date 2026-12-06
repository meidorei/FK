import { museum, photo } from './catalog'
import { footUV, outerRadius, radiusAt, stride, vessel, type MeshCollection, type Seam, type Vec3 } from './vessel'
import { basis, clamp, identity, type TablePose } from './table'
import { softwarePottery } from './softwarePottery'

export type Camera = { center: Vec3; yaw: number; pitch: number; scale: number }
export type Placement = { ids: number[]; pose?: TablePose }
export type Frame = { camera: Camera; parts: Placement[]; lines?: Seam[] }
const turn = Math.PI * 2
// 标定值采用 468 × 624 馆藏图版的像素坐标。
const centers = [224, 225, 235, 233],
  bases = [518, 517, 516, 518],
  rims = [169, 168, 168, 169]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function smoothStep(low: number, high: number, value: number) {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}
function photoY(view: number, t: number, radius: number, facing: number) {
  // 在接近底边时逐渐避开台面的接触阴影，让不同高度仍然采到不同的陶面。
  const footInset = 7 * (1 - smoothStep(0, 0.09, t))
  return mix(bases[view], rims[view], t) + radius * 22 * facing - footInset
}
// 四面原照的侧光方向相同。按高度从各角度取较亮陶胎的分位数，减少黑彩和零星反光对曝光估计的影响。
const exposureStep = 0.2
function measureExposure(images: ImageData[], low: number, high: number) {
  const levels = Array.from({ length: 9 }, (_, col) => {
    const values: number[] = []
    for (let row = 0; row < 24; row++) {
      const t = mix(low, high, (row + 0.5) / 24)
      const radius = radiusAt(t)
      for (const offset of [-0.05, 0, 0.05]) {
        const side = (col - 4) * exposureStep + offset
        const facing = Math.sqrt(1 - side * side)
        images.forEach((img, k) => {
          const x = Math.floor((centers[k] + radius * 174 * side) * img.width / 468)
          const y = Math.floor(photoY(k, t, radius, facing) * img.height / 624)
          const i = 4 * (y * img.width + x)
          values.push(0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2])
        })
      }
    }
    values.sort((a, b) => a - b)
    return values[Math.floor(values.length * 0.78)]
  })
  const reference = (levels[2] + levels[3]) / 2
  return levels.map((level, i) => {
    const average = (4 * level + (levels[i - 1] ?? level) + (levels[i + 1] ?? level)) / 6
    return clamp(reference / Math.max(1, average), 0.65, 1.8)
  })
}
function addBilinearSample(img: ImageData, fx: number, fy: number, weight: number, rgb: number[]) {
  const ix = Math.floor(fx), iy = Math.floor(fy), dx = fx - ix, dy = fy - iy
  const top = 4 * (iy * img.width + ix), bottom = top + 4 * img.width
  for (let ch = 0; ch < 3; ch++) {
    const a = mix(img.data[top + ch], img.data[top + 4 + ch], dx)
    const b = mix(img.data[bottom + ch], img.data[bottom + 4 + ch], dx)
    rgb[ch] += weight * mix(a, b, dy)
  }
}
function blendFootTexture(atlas: ImageData) {
  const { width, height, data } = atlas
  const band = 0.035, color = [0, 0, 0]
  // 平底用平面坐标，侧壁用环向坐标。在最低约 1.2 cm 将两者接起来。
  // 平面取样区始终位于过渡带之上，因此读到的都是原来的素胎纹理。
  for (let y = Math.floor(height * (1 - band)); y < height; y++) {
    const t = 1 - (y + 0.5) / height, side = smoothStep(0, band, t)
    for (let x = 0; x < width; x++) {
      const angle = (x + 0.5) / width * turn, radius = outerRadius(t, angle)
      const [u, v] = footUV(radius * Math.sin(angle), radius * Math.cos(angle))
      color.fill(0)
      addBilinearSample(atlas, u * width - 0.5, (1 - v) * height - 0.5, 1, color)
      const at = 4 * (y * width + x)
      for (let ch = 0; ch < 3; ch++) data[at + ch] = mix(color[ch], data[at + ch], side)
    }
  }
}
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
    const bands = [
      { t: 0.18, gain: measureExposure(images, 0.045, 0.18) },
      { t: 0.5, gain: measureExposure(images, 0.46, 0.68) },
      { t: 0.78, gain: measureExposure(images, 0.73, 0.81) },
      { t: 0.92, gain: measureExposure(images, 0.86, 0.96) },
    ]
    const columns = Array.from({ length: c.width }, (_, i) =>
      images.map((img, k) => {
        const angle = ((i + 0.5) / c.width - k / 4) * turn
        const facing = Math.cos(angle)
        return {
          img, k, side: Math.sin(angle), facing,
          bare: smoothStep(0.46, 0.87, facing),
          painted: smoothStep(0.64, 0.78, facing),
        }
      }).filter((view) => view.bare > 0),
    )
    const rgb = [0, 0, 0]
    for (let j = 0; j < c.height; j++) {
      const t = 1 - (j + 0.5) / c.height,
        radius = radiusAt(t)
      const upper = bands.findIndex((band) => band.t >= t)
      const hi = upper < 0 ? bands.length - 1 : Math.max(1, upper)
      const lowerBand = bands[hi - 1], upperBand = bands[hi]
      const blend = smoothStep(lowerBand.t, upperBand.t, t)
      const gain = lowerBand.gain.map((g, k) => mix(g, upperBand.gain[k], blend))
      // 素胎采用较宽的融合带，彩绘处收窄，保留笔画边缘。
      const paint = smoothStep(0.19, 0.27, t)
      for (let i = 0; i < c.width; i++) {
        rgb.fill(0)
        let weight = 0
        for (const { img, k, side, facing, bare, painted } of columns[i]) {
          const w = mix(bare, painted, paint)
          if (w === 0) continue
          const offset = radius * 174 * side, px = centers[k] + offset, py = photoY(k, t, radius, facing)
          const sample = (x: number, amount: number) => {
            const col = clamp((x - centers[k]) / (radius * 174 * exposureStep) + 4, 0, gain.length - 1)
            const index = Math.min(Math.floor(col), gain.length - 2)
            addBilinearSample(img, x * img.width / 468, py * img.height / 624,
              w * amount * mix(gain[index], gain[index + 1], col - index), rgb)
          }
          // 正对镜头的环耳挡住一小块器腹，用两侧仍可见的陶面平滑过渡。
          const shift = k % 2 === 1
            ? 36 * smoothStep(344, 371, py) * (1 - smoothStep(435, 458, py))
              * (1 - smoothStep(23, 45, Math.abs(offset)))
            : 0
          if (shift > 0) {
            const right = smoothStep(-16, 16, offset)
            sample(px - shift, 1 - right)
            sample(px + shift, right)
          } else sample(px, 1)
          weight += w
        }
        // 三个色道共用高光压缩比例，避免亮斑在校正后偏色。
        const peak = Math.max(rgb[0], rgb[1], rgb[2]) / weight
        const excess = Math.max(0, peak - 210)
        const highlight = excess > 0 ? (210 + 45 * excess / (45 + excess)) / peak : 1
        const n = (j * c.width + i) * 4
        for (let ch = 0; ch < 3; ch++) dst.data[n + ch] = rgb[ch] * highlight / weight
        dst.data[n + 3] = 255
      }
    }
    blendFootTexture(dst)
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
