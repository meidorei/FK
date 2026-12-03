import { GRID_W, GRID_H, type Sample } from './brush'
import type { makeSurface } from './closeupPaint'
import { studyMaterial } from '../model/studyMaterial'

type Materials = Awaited<ReturnType<typeof makeSurface>>
const columns = 168,
  rows = 112
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

// The height and texture coordinates use the same site grid as the recorded brush strokes.
function fieldMesh(image: HTMLCanvasElement) {
  const coarse = document.createElement('canvas')
  coarse.width = columns + 1
  coarse.height = rows + 1
  const ctx = coarse.getContext('2d')!
  ctx.drawImage(image, 0, 0, coarse.width, coarse.height)
  const pixels = ctx.getImageData(0, 0, coarse.width, coarse.height).data
  const heights = new Float32Array(coarse.width * coarse.height)
  const vertices = new Float32Array(heights.length * 3)
  const indices = new Uint16Array(columns * rows * 6)
  for (let y = 0, t = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const i = y * coarse.width + x,
        u = x / columns,
        v = y / rows
      const value = (pixels[i * 4] * 0.3 + pixels[i * 4 + 1] * 0.59 + pixels[i * 4 + 2] * 0.11) / 255
      heights[i] = 3.2 + 8.8 * value + 1.5 * Math.sin(u * 23 + 3 * v) + Math.cos(v * 29 - u * 12)
      vertices.set([u, v, heights[i]], i * 3)
      if (x === columns || y === rows) continue
      indices.set([i, i + 1, i + coarse.width, i + 1, i + coarse.width + 1, i + coarse.width], t)
      t += 6
    }
  }
  return { vertices, indices, heights }
}

function interpolate(grid: Float32Array | Uint8Array, w: number, h: number, x: number, y: number) {
  x = clamp(x, 0, w - 1.001)
  y = clamp(y, 0, h - 1.001)
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    n = iy * w + ix
  return (
    (grid[n] * (1 - fx) + grid[n + 1] * fx) * (1 - fy) + (grid[n + w] * (1 - fx) + grid[n + w + 1] * fx) * fy
  )
}

const lightSpace = `
const vec2 siteSize=vec2(900.,600.);
const vec3 toSun=vec3(-.78,.82,-.54);
vec2 lightUV(vec3 p) {
  return .5 + (p.xz-p.y*toSun.xz/toSun.y)/(siteSize*1.12);
}
float lightDepth(float height) { return .42-height/180.; }
uniform vec4 sherdBounds;
uniform vec3 potterySite;
uniform sampler2D profileMap;
vec4 profileAt(vec2 uv) {
  return texture(profileMap, (uv-sherdBounds.xy)/sherdBounds.zw);
}
float dirtHeight(float top, vec4 profile, float depth) {
  float floorHeight=top-potterySite.z;
  if (profile.a>.8) floorHeight=max(floorHeight,profile.g*128.-97.);
  return mix(top,floorHeight,depth);
}`
const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 vertex;
layout(location=1) in vec3 vertexNormal;
uniform sampler2D brushDepth;
uniform vec2 scale, offset, angle;
uniform int part;
uniform bool lightView;
out vec2 uv;
out vec3 world, clay, smoothNormal;
flat out float side;
${lightSpace}
void main() {
  float height;
  clay=vertex.xyz;
  smoothNormal=vec3(vertexNormal.x,vertexNormal.z,-vertexNormal.y);
  side=vertex.w;
  if (part==0) {
    uv=vertex.xy;
    height=dirtHeight(vertex.z, profileAt(uv), texture(brushDepth,uv).r);
  } else {
    vec2 st=vec2(.5+.5*vertex.x,.5-.5*vertex.y);
    uv=sherdBounds.xy+st*sherdBounds.zw;
    height=potterySite.y+potterySite.x*vertex.z;
  }
  world=vec3((uv.x-.5)*siteSize.x,height,(uv.y-.5)*siteSize.y);
  if (lightView) {
    gl_Position=vec4(lightUV(world)*2.-1.,lightDepth(height)*2.-1.,1.);
    return;
  }
  vec2 projected=vec2(world.x,world.z*angle.x-world.y*angle.y);
  float distanceToLens=world.z*angle.y+world.y*angle.x;
  gl_Position=vec4(projected*scale+offset,-distanceToLens/700.,1.);
}`
const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
in vec3 world, clay, smoothNormal;
flat in float side;
uniform sampler2D brushDepth, loose, subsoil, ceramic, interior, contactMask, sediment;
uniform highp sampler2D shadowMap;
uniform bool lightView,inPlace;
uniform int part;
out vec4 color;
${lightSpace}
#define SAMPLE_CLAY texture
${studyMaterial}
float sunlight(vec3 p, float incidence) {
  vec2 sampleUV=lightUV(p);
  float receiver=lightDepth(p.y)-(.0022+.0026*(1.-incidence));
  float separation=max(0.,receiver-texture(shadowMap,sampleUV).r);
  vec2 footprint=(1.15+min(2.8,separation*29.))/vec2(textureSize(shadowMap,0));
  float visible=0.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
    float nearest=texture(shadowMap,sampleUV+vec2(x,y)*footprint).r;
    float weight=float((2-abs(x))*(2-abs(y)));
    visible+=weight*smoothstep(-.0013,.0013,nearest-receiver);
  }
  return visible/16.;
}
void main() {
  if (lightView) { color=vec4(1.); return; }
  float depth=texture(brushDepth,uv).r;
  vec3 earth=texture(loose,uv).rgb, bed=texture(subsoil,uv).rgb;
  vec4 profile=profileAt(uv);
  vec3 grit=texture(sediment,uv).rgb;
  vec3 normal=part==0 ? normalize(cross(dFdx(world),dFdy(world))) : normalize(smoothNormal);
  if ((part==0||side<.5)&&normal.y<0.) normal=-normal;
  float incidence=max(0.,dot(normal,normalize(toSun)));
  float sun=sunlight(world,incidence);
  float daylight=.62+.55*incidence*(.14+.86*sun);
  vec2 contact=texture(contactMask,uv).rg;
  if (part==0) {
    float ledge=depth-texture(brushDepth,uv-vec2(.010,.013)).r;
    float top=profile.a>.8 ? profile.r*128.-96. : potterySite.y+.07*potterySite.x;
    float seam=inPlace ? dot(contact,vec2(.76,.24))*smoothstep(-.5,3.5,top-world.y) : 0.;
    float worked=smoothstep(.025,.95,depth+.21*(.5-grit.r));
    vec3 soil=mix(earth,bed,worked);
    vec3 grainLeft=texture(loose,uv-vec2(.0014,.0019)).rgb;
    float micro=dot(earth-grainLeft,vec3(.30,.59,.11));
    soil*=1.+clamp(micro*1.15,-.1,.13)*(1.-.45*worked);
    // Sparse islands of remaining soil veil the original surface as its high points emerge.
    if(inPlace && profile.a>.97) {
      float cover=world.y-top + 7.*(grit.r-.5);
      float glimpse=(1.-smoothstep(-1.,4.5,cover))*smoothstep(.09,.32,depth);
      vec2 st=(uv-sherdBounds.xy)/sherdBounds.zw;
      soil=mix(soil,texture(ceramic,st).rgb,.78*glimpse);
    }
    color=vec4(soil*daylight*(1.-.56*seam)*(1.-.23*max(ledge,0.)),1.);
  } else {
    vec3 body=studyClay(clay,side,ceramic,interior);
    float grain=dot(earth,vec3(.299,.587,.114));
    float top=3.2+8.8*grain+1.5*sin(uv.x*23.+3.*uv.y)+cos(uv.y*29.-uv.x*12.);
    float gap=world.y-dirtHeight(top,profile,depth);
    float mantle=1.-smoothstep(-1.,6.,gap-6.*(grit.r-.5));
    float pores=clamp(.85-dot(body,vec3(.30,.59,.11)),.15,.8);
    float fines=smoothstep(.22,.78,grit.r)*(.5+.5*grit.b);
    float inGroove=smoothstep(.24,.82,grit.b)*(.50+.50*pores)*(1.-smoothstep(.68,.99,depth));
    float dust=clamp(mantle*(.38+.6*fines)+(.075+.50*(1.-depth))*fines*(.55+pores)+.38*inGroove,0.,.94);
    color=vec4(mix(body,mix(bed,earth,.74),dust)*daylight,1.);
  }
}`

export function createGroundRelief(material: Materials) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true })
  if (!gl) return null
  const gpu = gl
  function compile(type: number, code: string) {
    const shader = gpu.createShader(type)!
    gpu.shaderSource(shader, code)
    gpu.compileShader(shader)
    if (!gpu.getShaderParameter(shader, gpu.COMPILE_STATUS))
      throw Error(gpu.getShaderInfoLog(shader) ?? '土面着色器编译失败')
    return shader
  }
  const program = gpu.createProgram()!
  const vs = compile(gpu.VERTEX_SHADER, vertex),
    fs = compile(gpu.FRAGMENT_SHADER, fragment)
  gpu.attachShader(program, vs)
  gpu.attachShader(program, fs)
  gpu.linkProgram(program)
  gpu.deleteShader(vs)
  gpu.deleteShader(fs)
  if (!gpu.getProgramParameter(program, gpu.LINK_STATUS))
    throw Error(gpu.getProgramInfoLog(program) ?? '土面材质无法链接')
  gpu.useProgram(program)
  const uniform = (name: string) => gpu.getUniformLocation(program, name)
  const u = {
    scale: uniform('scale'),
    offset: uniform('offset'),
    angle: uniform('angle'),
    part: uniform('part'),
    lightView: uniform('lightView'),
    inPlace: uniform('inPlace'),
  }
  const { study, placement } = material
  const { square, unit, base, cutDepth } = placement
  gpu.uniform4f(uniform('sherdBounds'), square.x, square.y, square.w, square.h)
  gpu.uniform3f(uniform('potterySite'), unit, base, cutDepth)
  const mesh = fieldMesh(material.top)
  function buffer(target: number, data: Float32Array<ArrayBufferLike> | Uint16Array<ArrayBufferLike>) {
    const handle = gpu.createBuffer()
    gpu.bindBuffer(target, handle)
    gpu.bufferData(target, data as BufferSource, gpu.STATIC_DRAW)
    return handle
  }
  const points = buffer(gpu.ARRAY_BUFFER, mesh.vertices),
    indices = buffer(gpu.ELEMENT_ARRAY_BUFFER, mesh.indices)
  const potteryPoints = buffer(gpu.ARRAY_BUFFER, study.mesh.vertices)
  const potteryNormals = buffer(gpu.ARRAY_BUFFER, study.normals)
  const potteryIndices = buffer(gpu.ELEMENT_ARRAY_BUFFER, study.mesh.indices)
  gpu.enableVertexAttribArray(0)
  gpu.pixelStorei(gpu.UNPACK_ALIGNMENT, 1)
  const textures: WebGLTexture[] = []
  function texture(slot: number, name: string, image?: HTMLCanvasElement) {
    const tex = gpu.createTexture()!
    textures[slot] = tex
    gpu.activeTexture(gpu.TEXTURE0 + slot)
    gpu.bindTexture(gpu.TEXTURE_2D, tex)
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MIN_FILTER, gpu.LINEAR)
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MAG_FILTER, gpu.LINEAR)
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_S, gpu.CLAMP_TO_EDGE)
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_T, gpu.CLAMP_TO_EDGE)
    gpu.uniform1i(uniform(name), slot)
    if (image) gpu.texImage2D(gpu.TEXTURE_2D, 0, gpu.RGBA, gpu.RGBA, gpu.UNSIGNED_BYTE, image)
    else gpu.texImage2D(gpu.TEXTURE_2D, 0, gpu.R8, GRID_W, GRID_H, 0, gpu.RED, gpu.UNSIGNED_BYTE, null)
  }
  texture(0, 'loose', material.top)
  texture(1, 'subsoil', material.under)
  texture(2, 'ceramic', study.front)
  texture(3, 'brushDepth')
  texture(4, 'contactMask', material.contact)
  texture(6, 'interior', study.back)
  texture(7, 'profileMap', placement.profile)
  texture(8, 'sediment', material.grains)
  const shadowBuffer = gpu.createFramebuffer(),
    shadowTexture = gpu.createTexture()
  const shadowW = 1024,
    shadowH = 768
  gpu.activeTexture(gpu.TEXTURE5)
  gpu.bindTexture(gpu.TEXTURE_2D, shadowTexture)
  gpu.texImage2D(
    gpu.TEXTURE_2D,
    0,
    gpu.DEPTH_COMPONENT24,
    shadowW,
    shadowH,
    0,
    gpu.DEPTH_COMPONENT,
    gpu.UNSIGNED_INT,
    null,
  )
  gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MIN_FILTER, gpu.NEAREST)
  gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MAG_FILTER, gpu.NEAREST)
  gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_S, gpu.CLAMP_TO_EDGE)
  gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_T, gpu.CLAMP_TO_EDGE)
  gpu.bindFramebuffer(gpu.FRAMEBUFFER, shadowBuffer)
  gpu.framebufferTexture2D(gpu.FRAMEBUFFER, gpu.DEPTH_ATTACHMENT, gpu.TEXTURE_2D, shadowTexture, 0)
  gpu.drawBuffers([gpu.NONE])
  gpu.readBuffer(gpu.NONE)
  if (gpu.checkFramebufferStatus(gpu.FRAMEBUFFER) !== gpu.FRAMEBUFFER_COMPLETE) {
    gpu.getExtension('WEBGL_lose_context')?.loseContext()
    throw Error('设备无法创建土面光照缓冲')
  }
  gpu.bindFramebuffer(gpu.FRAMEBUFFER, null)
  gpu.uniform1i(uniform('shadowMap'), 5)
  gpu.enable(gpu.DEPTH_TEST)
  let previousDepth: Uint8Array | undefined,
    previousTaken: boolean | undefined,
    previousView = ''
  function drawSurfaces(taken: boolean) {
    gpu.uniform1i(u.part, 0)
    gpu.disableVertexAttribArray(1)
    gpu.bindBuffer(gpu.ARRAY_BUFFER, points)
    gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER, indices)
    gpu.vertexAttribPointer(0, 3, gpu.FLOAT, false, 0, 0)
    gpu.drawElements(gpu.TRIANGLES, mesh.indices.length, gpu.UNSIGNED_SHORT, 0)
    if (taken) return
    gpu.uniform1i(u.part, 1)
    gpu.bindBuffer(gpu.ARRAY_BUFFER, potteryNormals)
    gpu.enableVertexAttribArray(1)
    gpu.vertexAttribPointer(1, 3, gpu.FLOAT, false, 0, 0)
    gpu.bindBuffer(gpu.ARRAY_BUFFER, potteryPoints)
    gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER, potteryIndices)
    gpu.vertexAttribPointer(0, 4, gpu.FLOAT, false, 0, 0)
    gpu.drawElements(gpu.TRIANGLES, study.mesh.indices.length, gpu.UNSIGNED_SHORT, 0)
  }
  return {
    canvas,
    heightAt(p: Sample, depth: Uint8Array, taken: boolean) {
      const raw = interpolate(mesh.heights, columns + 1, rows + 1, p[0] * columns, p[1] * rows)
      const fraction = interpolate(depth, GRID_W, GRID_H, p[0] * GRID_W - 0.5, p[1] * GRID_H - 0.5) / 255
      const piece = placement.heights(p[0], p[1])
      const bed = Math.max(raw - cutDepth, (piece?.bottom ?? -Infinity) - 1)
      const soil = raw + (bed - raw) * fraction
      return !taken && piece ? Math.max(soil, piece.top) : soil
    },
    render(
      w: number,
      h: number,
      scale: number,
      pan: Sample,
      pitch: number,
      depth: Uint8Array,
      taken: boolean,
    ) {
      if (gpu.isContextLost()) return false
      const density = Math.min(devicePixelRatio, 1.8)
      const width = Math.max(1, Math.round(w * density)),
        height = Math.max(1, Math.round(h * density))
      const view = [width, height, scale, ...pan, pitch, taken].join('/')
      if (previousDepth === depth && previousView === view) return true
      previousView = view
      if (width !== canvas.width || height !== canvas.height) {
        canvas.width = width
        canvas.height = height
      }
      const relight = previousDepth !== depth || taken !== previousTaken
      if (depth !== previousDepth) {
        gpu.activeTexture(gpu.TEXTURE3)
        gpu.bindTexture(gpu.TEXTURE_2D, textures[3])
        gpu.texSubImage2D(
          gpu.TEXTURE_2D,
          0,
          0,
          0,
          GRID_W,
          GRID_H,
          gpu.RED,
          gpu.UNSIGNED_BYTE,
          depth as Uint8Array<ArrayBuffer>,
        )
        previousDepth = depth
      }
      if (relight) {
        // A pan or zoom only moves the observer. A brush stroke or extraction changes the occluders.
        gpu.activeTexture(gpu.TEXTURE5)
        gpu.bindTexture(gpu.TEXTURE_2D, textures[0])
        gpu.bindFramebuffer(gpu.FRAMEBUFFER, shadowBuffer)
        gpu.viewport(0, 0, shadowW, shadowH)
        gpu.clear(gpu.DEPTH_BUFFER_BIT)
        gpu.uniform1i(u.lightView, 1)
        drawSurfaces(taken)
        gpu.bindFramebuffer(gpu.FRAMEBUFFER, null)
        gpu.bindTexture(gpu.TEXTURE_2D, shadowTexture)
        gpu.uniform1i(u.lightView, 0)
        previousTaken = taken
      }
      gpu.viewport(0, 0, width, height)
      gpu.clearColor(0.29, 0.23, 0.16, 1)
      gpu.clear(gpu.COLOR_BUFFER_BIT | gpu.DEPTH_BUFFER_BIT)
      gpu.uniform2f(u.scale, (2 * scale) / w, (-2 * scale) / h)
      gpu.uniform2f(u.offset, (2 * pan[0]) / w, (-2 * pan[1]) / h)
      gpu.uniform2f(u.angle, Math.cos(pitch), Math.sin(pitch))
      gpu.uniform1i(u.inPlace, taken ? 0 : 1)
      drawSurfaces(taken)
      return true
    },
    dispose() {
      textures.forEach((tex) => gpu.deleteTexture(tex))
      gpu.deleteTexture(shadowTexture)
      gpu.deleteFramebuffer(shadowBuffer)
      for (const b of [points, indices, potteryPoints, potteryIndices, potteryNormals]) gpu.deleteBuffer(b)
      gpu.deleteProgram(program)
      gpu.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
