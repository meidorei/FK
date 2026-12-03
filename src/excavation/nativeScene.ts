import { cameraY, viewScale, type Model } from './terrain'
import { earthMaterial } from './earthMaterial'

// The same teaching mesh can be rendered on installations with just a WebGL2 browser.
export function openScene(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const shader = (type: number, src: string) => {
    const item = gl.createShader(type)!
    gl.shaderSource(item, src)
    gl.compileShader(item)
    if (!gl.getShaderParameter(item, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(item) || '地层着色器编译失败')
    return item
  }
  const vs = shader(
    gl.VERTEX_SHADER,
    `#version 300 es
in vec3 point;in vec3 ink;out vec3 color;out vec3 ground;uniform vec2 size;uniform float angle;uniform float center;
void main(){float c=cos(angle),s=sin(angle);float depth=c*point.x+s*point.z;
vec2 pos=vec2(s*point.x-c*point.z,(point.y-center)*0.81649658-depth*0.57735027);
gl_Position=vec4(pos*size,-(depth+point.y*0.70710678)/20.0,1);color=ink;ground=point;}`,
  )
  const fs = shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
precision highp float;in vec3 color;in vec3 ground;out vec4 outputColor;
${earthMaterial}
void main(){outputColor=vec4(color*soilTone(ground),1);}`,
  )
  const program = gl.createProgram()!
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('地层材质无法载入')
  const coords = gl.createBuffer(),
    attr = gl.getAttribLocation(program, 'point'),
    ink = gl.getAttribLocation(program, 'ink')
  const size = gl.getUniformLocation(program, 'size'),
    angleLoc = gl.getUniformLocation(program, 'angle'),
    center = gl.getUniformLocation(program, 'center')
  let last: Model | undefined,
    faces = 0,
    edges = 0
  return {
    render(model: Model, w: number, h: number, angle: number) {
      const dpr = Math.min(devicePixelRatio, 1.7),
        cw = Math.round(w * dpr),
        ch = Math.round(h * dpr)
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw
        canvas.height = ch
      }
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, coords)
      if (model !== last) {
        const raw: number[] = []
        for (const tri of model.triangles)
          for (const p of tri.p) raw.push(...p, ...tri.color.map((x) => x / 255))
        faces = raw.length / 6
        for (const line of model.threads) {
          const color = [1, 3, 5].map((i) => parseInt(line.color.slice(i, i + 2), 16) / 255)
          for (const p of [line.a, line.b]) raw.push(...p, ...color)
        }
        edges = raw.length / 6 - faces
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(raw), gl.STATIC_DRAW)
        last = model
      }
      gl.viewport(0, 0, cw, ch)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.enableVertexAttribArray(attr)
      gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, 24, 0)
      gl.enableVertexAttribArray(ink)
      gl.vertexAttribPointer(ink, 3, gl.FLOAT, false, 24, 12)
      const scale = viewScale(w, h)
      gl.uniform2f(size, (2 * scale) / w, (2 * scale) / h)
      gl.uniform1f(angleLoc, angle)
      gl.uniform1f(center, cameraY)
      gl.drawArrays(gl.TRIANGLES, 0, faces)
      gl.drawArrays(gl.LINES, faces, edges)
    },
    dispose() {
      gl.deleteBuffer(coords)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    },
  }
}
