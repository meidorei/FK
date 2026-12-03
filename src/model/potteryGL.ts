import { makePottery } from './pottery'
import { studyScale, type Study } from './photoStudy'
import { studyMaterial } from './studyMaterial'

const vs = `attribute vec4 point;
attribute vec3 vertexNormal;
uniform vec2 angles;
uniform vec2 scale;
varying vec3 clay; varying vec3 world; varying vec3 smoothNormal; varying float side;
void main(){
  float a=angles.x,b=angles.y;
  float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
  vec3 p=point.xyz;
  float x=ca*p.x+sa*p.z,z=-sa*p.x+ca*p.z;
  vec3 v=vec3(x,cb*p.y-sb*z,sb*p.y+cb*z);
  float tilt=-0.17;
  v.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*v.xy;
  vec3 n=vertexNormal;
  float nz=-sa*n.x+ca*n.z;
  n=vec3(ca*n.x+sa*n.z,cb*n.y-sb*nz,sb*n.y+cb*nz);
  n.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*n.xy;
  smoothNormal=n;
  clay=p;world=v;side=point.w;
  gl_Position=vec4(v.x*scale.x,v.y*scale.y,-v.z*0.2,1.0-v.z*0.07);
}`
const fs = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 clay;varying vec3 world;varying vec3 smoothNormal;varying float side;
uniform vec2 angles;
uniform sampler2D surface;
uniform sampler2D interior;
uniform bool hasSurface;
uniform bool isStudy;
#define SAMPLE_CLAY texture2D
${studyMaterial}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);}
float mark(vec2 p){
  vec2 q=mat2(0.93,0.37,-0.37,0.93)*p;
  float band=q.y*7.0+noise(p*3.5)*0.24;
  float row=floor(band);
  float slant=mix(-1.0,1.0,mod(row,2.0));
  float tracks=q.x*32.0+slant*q.y*25.0+noise(p*27.0)*0.33;
  float edge=smoothstep(0.06,0.24,fract(band))*(1.0-smoothstep(0.78,0.98,fract(band)));
  return edge*pow(max(0.0,0.5+0.5*cos(6.283*tracks)),1.8);
}
void main(){
  vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
  if(normal.z<0.0)normal=-normal;
  if(isStudy){
    normal=normalize(smoothNormal);
    if(normal.z<0.)normal=-normal;
    float sun=max(0.,dot(normal,normalize(vec3(-.55,.70,.67))));
    gl_FragColor=vec4(studyClay(clay,side,surface,interior)*(.71+.42*sun),1.);
    return;
  }
  vec2 uv=clay.xy;
  float grain=noise(uv*180.0),sand=noise(uv*76.0),mottle=noise(uv*8.0);
  float patina=noise(uv*17.0+noise(uv*4.0)*2.0);
  vec3 base; float relief=0.0;
  if(side<0.5){
    float r=mark(uv);
    float wear=smoothstep(0.12,0.55,patina);
    vec2 slope=vec2(mark(uv+vec2(0.002,0))-r,mark(uv+vec2(0,0.002))-r);
    vec3 groove=vec3(-slope.x*cos(angles.x),-slope.y*cos(angles.y),0.0);
    normal=normalize(normal+groove*(hasSurface?0.78:1.75)*wear);
    relief=r*wear;
    base=mix(vec3(0.37,0.207,0.105),vec3(0.77,0.49,0.235),0.25+0.6*mottle);
    if(hasSurface){
      vec2 st=uv*0.5+0.5;
      vec2 bottom=mix(vec2(0.36,0.73),vec2(0.695,0.79),st.x);
      vec2 top=mix(vec2(0.54,0.22),vec2(0.91,0.15),st.x);
      vec3 fired=texture2D(surface,mix(bottom,top,st.y)).rgb;
      base=mix(base,fired,0.83);
    }
  }else if(side<1.5){
    float wheel=sin((uv.y+0.12*uv.x*uv.x)*146.0)*0.035;
    base=mix(vec3(0.29,0.169,0.098),vec3(0.66,0.445,0.27),mottle)+wheel;
  }else{
    vec2 broken=vec2(uv.x+uv.y,clay.z)*110.0;
    grain=noise(broken);
    base=mix(vec3(0.23,0.136,0.085),vec3(0.81,0.57,0.34),grain*0.66+0.17*patina);
  }
  float grit=0.68+0.3*grain+0.21*sand+0.10*mottle-0.16*relief;
  vec3 light=normalize(vec3(-0.65,0.86,0.62));
  float diff=max(dot(normal,light),0.0);
  float glint=pow(max(dot(normal,normalize(light+vec3(0,0,1))),0.0),23.0)*0.045;
  vec3 c=base*grit*(0.42+1.02*diff)+vec3(0.12,0.087,0.052)*smoothstep(0.8,0.99,grain)+glint;
  gl_FragColor=vec4(pow(c,vec3(0.88)),1.0);
}`
export function potteryRenderer(canvas: HTMLCanvasElement, study?: Study) {
  const context = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
  if (!context || !context.getExtension('OES_standard_derivatives')) return null
  const gl: WebGLRenderingContext = context
  const shader = (type: number, src: string) => {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh) || 'Shader compilation')
    return sh
  }
  const v = shader(gl.VERTEX_SHADER, vs),
    f = shader(gl.FRAGMENT_SHADER, fs),
    program = gl.createProgram()!
  gl.attachShader(program, v)
  gl.attachShader(program, f)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('陶片材质无法载入')
  const mesh = study?.mesh ?? makePottery(),
    pos = gl.createBuffer(),
    ind = gl.createBuffer()
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, pos)
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'point')
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0)
  const normalBuffer = study ? gl.createBuffer() : null
  if (study) {
    const attrNormal = gl.getAttribLocation(program, 'vertexNormal')
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, study.normals as Float32Array<ArrayBuffer>, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(attrNormal)
    gl.vertexAttribPointer(attrNormal, 3, gl.FLOAT, false, 0, 0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ind)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  const ang = gl.getUniformLocation(program, 'angles'),
    scale = gl.getUniformLocation(program, 'scale')
  const textured = gl.getUniformLocation(program, 'hasSurface'),
    tex = gl.createTexture(),
    image = new Image()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([164, 110, 63]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let inner: WebGLTexture | null = null
  if (study) {
    gl.uniform1i(gl.getUniformLocation(program, 'isStudy'), 1)
    gl.uniform1i(textured, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, study.front)
    gl.activeTexture(gl.TEXTURE1)
    inner = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, inner)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, study.back)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.uniform1i(gl.getUniformLocation(program, 'interior'), 1)
    gl.activeTexture(gl.TEXTURE0)
  }
  let alive = true
  let last: [number, number, number] = [-0.38, 0.22, 1]
  function render(yaw: number, pitch: number, zoom: number) {
    last = [yaw, pitch, zoom]
    const dpr = Math.min(devicePixelRatio, 1.65),
      w = Math.round(canvas.clientWidth * dpr),
      h = Math.round(canvas.clientHeight * dpr)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const size = (study ? studyScale(study, w, h) : Math.min(w * 0.47, h * 0.46)) * zoom
    gl.uniform2f(scale, (2 * size) / w, (2 * size) / h)
    gl.uniform2f(ang, yaw, pitch)
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0)
  }
  image.onload = () => {
    if (!alive) return
    gl.useProgram(program)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    gl.uniform1i(textured, 1)
    render(...last)
  }
  if (!study) image.src = './art/hero.jpg'
  return {
    render,
    dispose() {
      alive = false
      image.onload = null
      gl.deleteTexture(inner)
      gl.deleteTexture(tex)
      gl.deleteBuffer(pos)
      gl.deleteBuffer(ind)
      gl.deleteBuffer(normalBuffer)
      gl.deleteProgram(program)
      gl.deleteShader(v)
      gl.deleteShader(f)
    },
  }
}
