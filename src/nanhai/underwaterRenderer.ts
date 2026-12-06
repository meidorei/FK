import { camera, focalRatio, visibility, type Pose, type WorldPoint } from './dive'
import { softwareRenderer, world } from './diveScene'
import { face, seeded, type Face, type Tape } from './diveMesh'
import { instruments, tapeFaces } from './instruments'
import { lineEnds } from './baseline'
import { visibleBaseline } from './fieldwork'
import type { Work } from './fieldwork'

const vertex = `
attribute vec3 aPos, aNormal, aColor;
attribute float aMat;
uniform vec3 eye;
uniform vec4 angles;
uniform float aspect;
varying vec3 pos, normal, colour;
varying float mat;
void main(){
  vec3 d=aPos-eye;
  float along=d.x*angles.x+d.z*angles.y;
  float side=d.x*angles.y-d.z*angles.x;
  float up=d.y*angles.w-along*angles.z;
  float depth=d.y*angles.z+along*angles.w;
  gl_Position=vec4(side*1.88/aspect,up*1.88,depth*1.004-0.082,depth);
  pos=aPos; normal=aNormal; colour=aColor; mat=aMat;
}`
const fragment = `
precision highp float;
uniform vec3 eye;
uniform vec4 angles;
uniform vec2 viewport;
uniform sampler2D noiseMap, mudMap;
uniform float lamp, rake, waterVis;
varying vec3 pos, normal, colour;
varying float mat;
float noiseAt(vec2 uv){return texture2D(noiseMap,uv).r;}
void main(){
  vec2 uv=pos.xz;
  vec2 frag=(gl_FragCoord.xy-viewport*0.5)/viewport.y;
  vec3 N=normalize(normal);
  vec3 V=normalize(eye-pos);
  if(dot(N,V)<0.0) N=-N;
  vec3 C=colour;
  float n=noiseAt(uv*0.43);
  float fine=noiseAt((uv+pos.y*0.91)*3.4);
  float rough=0.94;
  if(mat>0.5 && mat<1.5){
    float v=pos.z-pos.x*0.14;
    float warp=0.009*sin(pos.x*18.0+v*9.0)+0.002*sin(pos.x*48.0);
    float longGrain=noiseAt(vec2(pos.x*0.034,(v+warp)*0.91));
    float ridges=noiseAt(vec2(pos.x*0.17,(v+warp)*3.75));
    float split=smoothstep(0.55,0.81,longGrain)*smoothstep(0.4,0.73,ridges);
    C*=vec3(0.77,0.81,0.79)*(0.65+0.43*ridges+0.37*longGrain+0.16*n-0.41*split);
    C=mix(C,vec3(0.28,0.275,0.205),0.21*smoothstep(0.44,0.75,n));
    vec2 entry=(uv-vec2(1.13,1.68))/vec2(.049,.028);
    C*=1.0-0.64*exp(-dot(entry,entry));
    N=normalize(N+vec3(0.03*(n-.5),0.01,0.31*(ridges-0.5)-0.17*split));
  }else if(mat>1.5 && mat<2.5){
    C*=0.94+0.12*n;
    rough=0.16;
    N=normalize(N+0.032*vec3(fine-0.5,0.0,n-0.5));
  }else if(mat>2.5 && mat<3.5){
    float oxide=noiseAt((pos.xz+pos.y*0.61)*4.0);
    C=mix(C*0.88,vec3(0.32,0.216,0.135),smoothstep(0.36,0.76,oxide)*0.82);
    rough=0.49;
  }else if(mat>3.5 && mat<4.5){
    C*=0.86+0.16*sin(pos.y*680.0+pos.x*480.0)+0.12*n;
  }else if(mat>6.5 && mat<7.5){
    vec2 cut=vec2(pos.z-1.67,(pos.y+0.14)*1.28);
    float rings=sin(length(cut)*820.0+2.0*noiseAt(cut*0.38));
    float pores=noiseAt(pos.yz*3.9);
    C*=0.88+0.13*rings+0.24*pores;
    N=normalize(N+vec3(0.0,(pores-.5)*0.19,rings*0.08));
  }else if(mat>7.5){
    float pore=noiseAt((pos.xz+pos.y*0.81)*2.7);
    C*=1.03-0.30*smoothstep(0.60,0.88,pore);
  }else if(mat>4.5 || mat<0.5){
    vec2 grainUV=abs(N.z)>0.5?pos.xy:pos.xz;
    float g=noiseAt(grainUV*(mat>5.5?3.0:1.8));
    float m=noiseAt(grainUV*0.83);
    vec2 soilUV=grainUV*vec2(0.77,0.92)+vec2(0.14,0.57);
    float s=texture2D(mudMap,soilUV).g;
    float s2=texture2D(mudMap,mat2(.71,.71,-.71,.71)*soilUV*1.96).g;
    float grit=(s*.68+s2*.32)-.44;
    float ripple=sin(uv.y*41.0+uv.x*9.0+4.0*noiseAt(uv*0.027));
    C*=0.83+0.20*n+0.15*g+0.027*ripple+0.88*grit;
    N=normalize(N+vec3((m-0.5)*0.12+grit*.10,(fine-0.5)*0.07,(g-0.5)*0.15));
    if(mat>5.5) C+=vec3(0.12,0.11,0.075)*smoothstep(0.62,0.84,g);
    if(mat<0.5 && pos.y<0.018){
      vec2 t=(uv-vec2(1.02,1.64))/vec2(0.50,0.19), b=(uv-vec2(-0.52,0.09))/vec2(0.29,0.24);
      C*=1.0-0.40*exp(-dot(t,t))-0.27*exp(-dot(b,b));
    }
  }
  vec3 right=vec3(angles.y,0.0,-angles.x);
  vec3 lightPos=eye+right*mix(-0.12,-0.69,rake)+vec3(0.,mix(0.12,-0.20,rake),0.);
  vec3 L=normalize(lightPos-pos);
  float dist=length(eye-pos), beam=exp(-2.25*dot(frag-vec2(-0.04-rake*0.13,-0.04),frag-vec2(-0.04-rake*0.13,-0.04)));
  float lit=lamp*(0.20+1.19*beam)/(1.0+dist*dist*0.13);
  // Project the steel shank onto the local receiving height from the actual lamp.
  if(mat<2.5 && pos.y<0.425 && lightPos.y>0.46 && length(pos.xz-vec2(1.13,1.68))<1.0){
    vec3 base=vec3(1.13,0.124,1.68), tip=vec3(1.29,0.45,1.78);
    base=mix(base,tip,clamp((pos.y-base.y)/(tip.y-base.y),0.0,1.0));
    vec2 a=lightPos.xz+(base.xz-lightPos.xz)*(lightPos.y-pos.y)/(lightPos.y-base.y);
    vec2 b=lightPos.xz+(tip.xz-lightPos.xz)*(lightPos.y-pos.y)/(lightPos.y-tip.y);
    vec2 ab=b-a;
    float f=clamp(dot(uv-a,ab)/max(.00001,dot(ab,ab)),0.0,1.0);
    float penumbra=mix(0.006,0.033,f);
    lit*=0.37+0.63*smoothstep(0.012,0.015+penumbra,length(uv-a-f*ab));
  }
  vec3 litC=C*(vec3(0.30,0.44,0.39)+vec3(1.26,1.17,0.99)*lit*(0.30+0.77*max(dot(L,N),0.0)));
  float gloss=pow(max(0.0,dot(N,normalize(L+V))),mix(62.0,8.0,rough));
  litC+=vec3(1.0,0.93,0.70)*gloss*lit*(1.0-rough)*0.68;
  float transmission=exp(-max(0.0,dist-0.19)/(waterVis*0.82));
  vec3 fog=vec3(0.065,0.172,0.173)+vec3(0.017,0.038,0.031)*beam;
  vec3 result=mix(fog,litC,transmission);
  result*=1.0-0.23*smoothstep(0.26,1.05,length(frag));
  gl_FragColor=vec4(result,1.0);
}`
function pack(faces: Face[]) {
  const values: number[] = []
  for (const f of faces) {
    const a = f.points[0]
    for (let j = 1; j + 1 < f.points.length; j++) {
      const b = f.points[j],
        c = f.points[j + 1]
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2]
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx,
        len = Math.hypot(nx, ny, nz) || 1
      for (const p of [a, b, c])
        values.push(
          ...p,
          nx / len,
          ny / len,
          nz / len,
          ...f.color.map((k) => k / 255),
          f.timber ? 1 : (f.material ?? 0),
        )
    }
  }
  return new Float32Array(values)
}
function ground() {
  const faces: Face[] = []
  const height = (x: number, z: number) =>
    -0.011 + 0.007 * Math.sin(x * 3.9 + z * 5) + 0.004 * Math.cos(z * 8 - x * 4)
  for (let z = -7; z < 10; z += 0.5)
    for (let x = -7; x < 7; x += 0.5) {
      const pt = (a: number, b: number): WorldPoint => [a, height(a, b), b]
      faces.push(face([pt(x, z), pt(x, z + 0.5), pt(x + 0.5, z + 0.5), pt(x + 0.5, z)], [132, 130, 103]))
    }
  return faces
}
function gpu(c: HTMLCanvasElement) {
  const gl = c.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: false })
  if (!gl) return null
  function shader(type: number, source: string) {
    const s = gl!.createShader(type)!
    gl!.shaderSource(s, source)
    gl!.compileShader(s)
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
      const msg = gl!.getShaderInfoLog(s)
      gl!.deleteShader(s)
      throw Error(msg ?? '水下着色器编译失败')
    }
    return s
  }
  const program = gl.createProgram()!,
    vs = shader(gl.VERTEX_SHADER, vertex),
    fs = shader(gl.FRAGMENT_SHADER, fragment)
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('水下场景材质未能连接')
  gl.useProgram(program)
  const uniforms = Object.fromEntries(
    ['eye', 'angles', 'aspect', 'viewport', 'lamp', 'rake', 'waterVis'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  )
  const attrs = ['aPos', 'aNormal', 'aColor', 'aMat'].map((k) => gl.getAttribLocation(program, k))
  const fixed = gl.createBuffer()!,
    changing = gl.createBuffer()!,
    texture = gl.createTexture()!
  const full = pack([...ground(), ...world])
  gl.bindBuffer(gl.ARRAY_BUFFER, fixed)
  gl.bufferData(gl.ARRAY_BUFFER, full, gl.STATIC_DRAW)
  const random = seeded(8591),
    pixels = Uint8Array.from({ length: 256 * 256 }, () => random() * 255)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const mudTexture = gl.createTexture()!,
    photo = new Image()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, mudTexture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([114, 114, 114]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.uniform1i(gl.getUniformLocation(program, 'mudMap'), 1)
  photo.onload = () => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 1024
    tile.getContext('2d')!.drawImage(photo, 0, 0, 1024, 1024)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, mudTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tile)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
  photo.src = './art/soil.webp'
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0.069, 0.183, 0.183, 1)
  function triangles(buf: WebGLBuffer, size: number) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf)
    for (let i = 0; i < 4; i++) {
      gl!.enableVertexAttribArray(attrs[i])
      gl!.vertexAttribPointer(attrs[i], i === 3 ? 1 : 3, gl!.FLOAT, false, 40, i * 12)
    }
    gl!.drawArrays(gl!.TRIANGLES, 0, size / 10)
  }
  let lastWork: Work | undefined,
    lastFoot: number | undefined,
    lastRise = -1,
    count = 0
  return {
    draw(p: Pose, w: Work, tape: Tape | null, rise: number) {
      if (gl.isContextLost()) throw Error('水下场景图形上下文中断')
      gl.viewport(0, 0, c.width, c.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform3f(uniforms.eye, p.x, p.h, p.z)
      gl.uniform4f(uniforms.angles, Math.sin(p.yaw), Math.cos(p.yaw), Math.sin(p.pitch), Math.cos(p.pitch))
      gl.uniform1f(uniforms.aspect, c.width / c.height)
      gl.uniform2f(uniforms.viewport, c.width, c.height)
      gl.uniform1f(uniforms.lamp, +p.lamp)
      gl.uniform1f(uniforms.rake, p.sideLight ? 1 : 0)
      gl.uniform1f(uniforms.waterVis, visibility(p))
      triangles(fixed, full.length)
      if (
        lastWork !== w ||
        lastFoot !== tape?.foot ||
        lastRise !== rise ||
        w.recovery === 'packed' ||
        w.relaying === 'orient' ||
        (w.baseline && !w.baseline.b)
      ) {
        const data = pack([...instruments(w, p, rise), ...tapeFaces(tape)])
        gl.bindBuffer(gl.ARRAY_BUFFER, changing)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
        lastWork = w
        lastFoot = tape?.foot
        lastRise = rise
        count = data.length
      }
      triangles(changing, count)
    },
    dispose() {
      photo.onload = null
      gl.deleteBuffer(fixed)
      gl.deleteBuffer(changing)
      gl.deleteTexture(texture)
      gl.deleteTexture(mudTexture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
const random = seeded(371),
  particles = Array.from({ length: 440 }, () => [
    random() * 7 - 3.5,
    random() * 4,
    random() * 9 - 2.8,
    random(),
  ])
export function underwaterRenderer(canvas: HTMLCanvasElement) {
  const surface = document.createElement('canvas'),
    ctx = canvas.getContext('2d', { alpha: false })!
  let device: ReturnType<typeof gpu> = null
  try {
    device = gpu(surface)
  } catch {
    /* The same geometry runs through Canvas on unsupported devices. */
  }
  let fallback: ReturnType<typeof softwareRenderer> | undefined
  let previous: Work['recovery'] | undefined,
    releaseAt = 0
  return {
    draw(p: Pose, w: Work, tape: Tape | null, time: number) {
      if (w.recovery === 'sent' && previous !== 'sent') releaseAt = previous ? time : time - 8
      previous = w.recovery
      const rise = w.recovery === 'sent' ? Math.min(3.1, (time - releaseAt) * 0.73) : 0
      if (device) {
        if (surface.width !== canvas.width || surface.height !== canvas.height) {
          surface.width = canvas.width
          surface.height = canvas.height
        }
        try {
          device.draw(p, w, tape, rise)
        } catch {
          device.dispose()
          device = null
        }
      }
      canvas.dataset.renderer = device ? 'webgl' : 'canvas'
      if (!device) {
        ;(fallback ??= softwareRenderer(canvas))(p, w, tape, time, rise)
        return
      }
      const width = canvas.width,
        height = canvas.height
      ctx.drawImage(surface, 0, 0)
      const view = camera(p),
        vis = visibility(p),
        lens = height * focalRatio
      for (const [x, y, z, k] of particles) {
        const v = view([
          x + 0.046 * Math.sin(time * 0.32 + k * 20),
          y + 0.035 * Math.cos(time * 0.22 + k * 14),
          z,
        ])
        if (v.depth < 0.12 || v.depth > vis * 1.48) continue
        const px = width * 0.5 + (lens * v.across) / v.depth,
          py = height * 0.5 - (lens * v.up) / v.depth
        if (px < 0 || px > width || py < 0 || py > height) continue
        ctx.fillStyle = 'rgba(214,225,198,' + (p.lamp ? 0.14 : 0.04) * (0.5 + k) * (1 + p.silt) + ')'
        ctx.beginPath()
        ctx.arc(px, py, Math.min(2.7, Math.max(0.6, (lens * 0.0012) / v.depth)), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const [end, label] of lineEnds(visibleBaseline(w))) {
        const v = view([end.east, 0.175, end.north])
        if (v.depth < 0.18 || v.depth > vis * 1.04) continue
        const x = width / 2 + (lens * v.across) / v.depth,
          y = height / 2 - (lens * v.up) / v.depth,
          size = Math.min(34, (lens * 0.047) / v.depth)
        ctx.fillStyle = '#a7a68a'
        ctx.fillRect(x - size * 1.55, y - size * 0.67, size * 3.1, size * 1.34)
        ctx.fillStyle = '#283f38'
        ctx.font = 'bold ' + size + 'px monospace'
        ctx.fillText(label, x, y)
      }
    },
    dispose() {
      device?.dispose()
    },
  }
}
