import { type DrawPart, type Mesh, type P, type Scale } from './geometry'
import { catalog, plan } from './plan'

export type Camera = { yaw: number; pitch: number; height: number; span: number; distance: number }
export function cameraFor(
  scale: Scale,
  aspect: number,
  restoration: number,
  yaw: number,
  tilt: number,
  zoom: number,
  jarSize: number,
): Camera {
  const room = scale === 'room',
    jar = scale === 'jar'
  const grainLength = catalog.riceStudy.grain.lengthMm
  const roomDistance = 12,
    finalRoomTarget = 0.5
  const distance = room ? roomDistance : jar ? 3.9 : 2.55 * grainLength
  const height = room ? 0.1 + (finalRoomTarget - 0.1) * restoration : jar ? 0.35 * jarSize : 0
  // At full restoration the observer stands 1.60 m above the ground beside the cut.
  const eyePitch = Math.asin((plan.depthM + 1.6 - finalRoomTarget) / roomDistance)
  const pitch = room ? 1.16 + (eyePitch - 1.16) * restoration : jar ? 0.4 : 0.83
  const span = room
    ? Math.max(4.65 + 2.12 * (1 - restoration), 8 / aspect)
    : jar
      ? Math.max(0.97, 1.08 / aspect) * jarSize
      : grainLength * Math.max(0.82, 1.3 / aspect)
  return {
    yaw,
    pitch: Math.max(-0.8, Math.min(1.44, pitch + tilt)),
    height,
    span: span / zoom,
    distance,
  }
}
function viewPoint(p: P, cam: Camera): P {
  const cy = Math.cos(cam.yaw),
    sy = Math.sin(cam.yaw),
    cp = Math.cos(cam.pitch),
    sp = Math.sin(cam.pitch)
  const z = cy * p[2] - sy * p[0],
    y = p[1] - cam.height
  return [cy * p[0] + sy * p[2], cp * y - sp * z, sp * y + cp * z]
}
export function project(p: P, cam: Camera, w: number, h: number): P {
  const [x, y, z] = viewPoint(p, cam),
    units = h / cam.span / (1 - z / cam.distance)
  return [w / 2 + x * units, h / 2 - y * units, z]
}
const vertex = `
attribute vec3 point, normal, albedo;
attribute float material;
uniform vec3 shift;
uniform vec4 angles;
uniform vec4 lens;
uniform float rise, height, footprintScale;
varying vec3 clay, n, color;
varying float kind;
void main(){
  clay=point;
  vec3 p=point*vec3(footprintScale,rise,footprintScale)+shift;
  p.y-=height;
  float x=angles.x*p.x+angles.y*p.z,z=angles.x*p.z-angles.y*p.x;
  float y=angles.z*p.y-angles.w*z, depth=angles.w*p.y+angles.z*z;
  gl_Position=vec4(x*lens.x,y*lens.y,-depth/lens.z,1.-depth/lens.z);
  n=normal; color=albedo; kind=material;
}`
const fragment = `
precision highp float;
varying vec3 clay,n,color; varying float kind;
uniform float opacity,hasSoil,showGrains;uniform sampler2D soilPhoto;
uniform vec2 seedHalfMm;
float hash(vec3 p){return fract(sin(dot(p,vec3(31.17,81.23,17.89)))*43758.5);}
float noise(vec3 p){
 vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),f.z),
 mix(mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.z),f.y);
}
// Positions here are in millimetres. Grain footprints overlap at different angles in the fused bed.
float packedGrains(vec2 mm){
  vec2 cellSize=vec2(3.8,2.7), cell=floor(mm/cellSize);
  float relief=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    vec2 id=cell+vec2(float(i),float(j));
    vec2 jitter=vec2(hash(vec3(id,1.)),hash(vec3(id,2.)))-.5;
    vec2 d=mm-(id+.5+.68*jitter)*cellSize;
    float a=6.283*hash(vec3(id,3.));
    vec2 q=vec2(d.x*cos(a)+d.y*sin(a),d.y*cos(a)-d.x*sin(a))/seedHalfMm;
    float l=dot(q,q);
    float kernel=(1.-smoothstep(.65,1.,l))*(.68+.22*q.y+.1*hash(vec3(id,4.)));
    relief=max(relief,kernel);
  }
  return relief;
}
void main(){
 vec3 norm=normalize(n), c=color; float broad=noise(clay*8.), speck=noise(clay*145.);
 float sun=max(0.,dot(norm,normalize(vec3(-.53,.8,.37))));
 float light=.67+.47*sun+.07*max(0.,dot(norm,vec3(.7,.2,-.6)));
 if(kind<1.5){
   vec2 uv=abs(norm.y)>.5?clay.xz:vec2(clay.x+clay.z,clay.y);
   float earth=dot(texture2D(soilPhoto,uv*.41).rgb,vec3(.30,.59,.11));
   c*=.86+.19*broad+.09*speck+hasSoil*(earth-.40)*.60;
 }else if(kind<2.5){
   float wheel=sin(clay.y*280.+4.*broad)*.025;
   c*=.79+.23*broad+.15*speck+wheel;
   c+=vec3(.09,.074,.05)*smoothstep(.80,.96,speck);
 }else if(kind<3.5){ c*=.86+.24*noise(vec3(clay.x*22.,clay.y*5.,clay.z*22.)); }
 else if(kind<4.5){
   float fibers=noise(clay*vec3(1.6,8.,9.));
   float lateral=(clay.z-.10*clay.x)*7.;
   float crease=exp(-lateral*lateral)*smoothstep(.25,.60,clay.y);
   c*=.77+.18*fibers+.20*speck-.22*crease;
   c+=vec3(.055,.055,.053)*pow(sun,7.);
 }else if(kind>6.5 && showGrains>.5){
   c*=.70+.73*packedGrains(clay.xz*1000.);
 }else if(kind>5.5){
   c*=.95+.10*broad;
 }
 float alpha=opacity;
 if(kind>4.5 && kind<5.5){alpha*=1.-smoothstep(.22,1.,length(clay.xz/vec2(.42,.35)));light=1.;}
 gl_FragColor=vec4(c*light,alpha);
}`
function webScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s) || '房址材质编译失败')
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('房址材质链接失败')
  gl.useProgram(program)
  const grain = catalog.riceStudy.grain
  gl.uniform2f(gl.getUniformLocation(program, 'seedHalfMm'), grain.lengthMm / 2, grain.widthMm / 2)
  const attr = ['point', 'normal', 'albedo', 'material'].map((n) => gl.getAttribLocation(program, n))
  const loc = Object.fromEntries(
    ['angles', 'lens', 'height', 'shift', 'rise', 'footprintScale', 'opacity', 'hasSoil', 'showGrains'].map(
      (k) => [k, gl.getUniformLocation(program, k)],
    ),
  )
  const buffers = new Map<Mesh, WebGLBuffer>(),
    tex = gl.createTexture()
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
    new Uint8Array([132, 110, 86, 255]),
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  const photo = new Image()
  let last: (() => void) | undefined
  photo.onload = () => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 512
    tile.getContext('2d')!.drawImage(photo, 0, 0, 512, 512)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.uniform1f(loc.hasSoil, 1)
    last?.()
  }
  photo.src = './art/soil.webp'
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    mode: 'webgl',
    draw(parts: DrawPart[], cam: Camera) {
      const render = () => {
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.depthMask(true)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.uniform4f(
          loc.angles,
          Math.cos(cam.yaw),
          Math.sin(cam.yaw),
          Math.cos(cam.pitch),
          Math.sin(cam.pitch),
        )
        gl.uniform4f(loc.lens, ((2 / cam.span) * canvas.height) / canvas.width, 2 / cam.span, cam.distance, 0)
        gl.uniform1f(loc.height, cam.height)
        gl.uniform1f(loc.showGrains, parts.length === 1 ? 1 : 0)
        for (const p of parts) {
          let buffer = buffers.get(p.mesh)
          if (!buffer) {
            buffer = gl.createBuffer()!
            buffers.set(p.mesh, buffer)
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
            gl.bufferData(gl.ARRAY_BUFFER, p.mesh.data, gl.STATIC_DRAW)
          } else gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
          attr.forEach((id, i) => {
            gl.enableVertexAttribArray(id)
            gl.vertexAttribPointer(id, i === 3 ? 1 : 3, gl.FLOAT, false, 40, i * 12)
          })
          gl.depthMask(p.opacity >= 0.99)
          gl.uniform3fv(loc.shift, p.origin)
          gl.uniform1f(loc.rise, p.rise)
          gl.uniform1f(loc.footprintScale, p.footprintScale ?? 1)
          gl.uniform1f(loc.opacity, p.opacity)
          gl.drawArrays(gl.TRIANGLES, 0, p.mesh.data.length / 10)
        }
      }
      last = render
      render()
    },
    dispose() {
      photo.onload = null
      last = undefined
      buffers.forEach((b) => gl.deleteBuffer(b))
      gl.deleteTexture(tex)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
// The same triangles are depth-sorted when the browser has no WebGL context.
function paperScene(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  return {
    mode: 'software',
    draw(parts: DrawPart[], cam: Camera) {
      const w = canvas.width,
        h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const faces: { points: P[]; z: number; color: string }[] = []
      for (const part of parts) {
        const v = part.mesh.data
        const footprint = part.footprintScale ?? 1
        for (let i = 0; i < v.length; i += 30) {
          const points = [i, i + 10, i + 20].map((k) =>
            project(
              [
                v[k] * footprint + part.origin[0],
                v[k + 1] * part.rise + part.origin[1],
                v[k + 2] * footprint + part.origin[2],
              ],
              cam,
              w,
              h,
            ),
          )
          const area =
            (points[1][0] - points[0][0]) * (points[2][1] - points[0][1]) -
            (points[1][1] - points[0][1]) * (points[2][0] - points[0][0])
          if (Math.abs(area) < 0.05) continue
          const light = 0.7 + 0.43 * Math.max(0, -0.53 * v[i + 3] + 0.8 * v[i + 4] + 0.37 * v[i + 5])
          const channels = [6, 7, 8].map((k) =>
            Math.min(255, Math.round(v[i + k] * light * (247 + 6 * Math.sin(i * 1.72)))),
          )
          let opacity = part.opacity
          if (v[i + 9] === 5) {
            const x = (v[i] + v[i + 10] + v[i + 20]) / (3 * 0.42)
            const z = (v[i + 2] + v[i + 12] + v[i + 22]) / (3 * 0.35)
            const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.22) / 0.78))
            opacity *= 1 - t * t * (3 - 2 * t)
          }
          faces.push({
            points,
            z: (points[0][2] + points[1][2] + points[2][2]) / 3,
            color: 'rgba(' + channels.join(',') + ',' + opacity + ')',
          })
        }
      }
      faces.sort((a, b) => a.z - b.z)
      for (const face of faces) {
        const [a, b, c] = face.points
        ctx.fillStyle = face.color
        ctx.strokeStyle = face.color
        ctx.lineWidth = 0.55
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
        ctx.lineTo(c[0], c[1])
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    },
    dispose() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}
export const createScene = (canvas: HTMLCanvasElement) => webScene(canvas) ?? paperScene(canvas)
