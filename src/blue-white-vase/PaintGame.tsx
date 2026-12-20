import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'

// 青花「绘青花」：盘面拖拽落笔 + 分水浓淡 + 多种传统青花样式（与寓意对应）；入窑后画布作为 3D 盘贴图
const SIZE = 512
const C = SIZE / 2
const R_OUT = 240
const R_RIM_IN = 205
const R_INNER_IN = 110
const COLORS = ['#dbe7f4', '#b6cbe6', '#7ba3cf', '#4a72a0', '#2b4a6e']
const ALPHA = [0.28, 0.45, 0.62, 0.8, 0.95]

type Layer = 'center' | 'inner' | 'rim'
const LAYERS: { id: Layer; name: string; hint: string }[] = [
  { id: 'center', name: '盘心', hint: '画主题花卉' },
  { id: 'inner', name: '内壁', hint: '画缠枝或云纹' },
  { id: 'rim', name: '口沿', hint: '画回纹边饰' },
]

type Ctx = CanvasRenderingContext2D

function petal(ctx: Ctx, len: number, wid: number) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len)
  ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0)
  ctx.closePath()
}

// 宝相花
function baoxiang(ctx: Ctx, cx: number, cy: number, scale: number, dark: string, light: string) {
  const rings = [
    { count: 8, inner: 34, len: 52, wid: 20, rot: 0 },
    { count: 8, inner: 22, len: 34, wid: 14, rot: Math.PI / 8 },
    { count: 8, inner: 10, len: 20, wid: 9, rot: 0 },
  ]
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(ring.rot + (i / ring.count) * Math.PI * 2)
      ctx.translate(0, -ring.inner * scale)
      petal(ctx, ring.len * scale, ring.wid * scale)
      ctx.fillStyle = light
      ctx.globalAlpha = 0.55
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.lineWidth = 3 * scale
      ctx.strokeStyle = dark
      ctx.stroke()
      ctx.restore()
    }
  }
  ctx.beginPath(); ctx.arc(cx, cy, 9 * scale, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill()
  ctx.beginPath(); ctx.arc(cx, cy, 3.5 * scale, 0, Math.PI * 2); ctx.fillStyle = '#fbf8f0'; ctx.fill()
}

// 折枝牡丹（一团牡丹 + 枝干 + 叶）
function peony(ctx: Ctx, cx: number, cy: number, scale: number, dark: string, light: string) {
  ctx.strokeStyle = dark
  ctx.lineWidth = 3 * scale
  ctx.beginPath()
  ctx.moveTo(cx - 70 * scale, cy + 60 * scale)
  ctx.quadraticCurveTo(cx - 10 * scale, cy + 20 * scale, cx, cy)
  ctx.stroke()
  const blooms = [
    { x: cx, y: cy, r: 46 },
    { x: cx - 56, y: cy + 34, r: 26 },
    { x: cx + 46, y: cy + 40, r: 24 },
  ]
  for (const b of blooms) {
    const petals = 9
    for (let i = 0; i < petals; i++) {
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate((i / petals) * Math.PI * 2)
      ctx.beginPath()
      ctx.ellipse(0, -b.r * 0.55, b.r * 0.34, b.r * 0.62, 0, 0, Math.PI * 2)
      ctx.fillStyle = light
      ctx.globalAlpha = 0.45
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.lineWidth = 2.2 * scale
      ctx.strokeStyle = dark
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.2, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill()
  }
  // 叶
  for (const t of [-1, 1]) {
    ctx.save()
    ctx.translate(cx + t * 40 * scale, cy + 60 * scale)
    ctx.rotate(t * 0.6)
    ctx.beginPath(); ctx.ellipse(0, 0, 18 * scale, 7 * scale, 0, 0, Math.PI * 2)
    ctx.fillStyle = light; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1
    ctx.lineWidth = 2 * scale; ctx.strokeStyle = dark; ctx.stroke()
    ctx.restore()
  }
}

// 莲池（莲瓣 + 水波）
function lotus(ctx: Ctx, cx: number, cy: number, scale: number, dark: string, light: string) {
  for (let i = 0; i < 10; i++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / 10) * Math.PI * 2)
    ctx.translate(0, -16 * scale); petal(ctx, 58 * scale, 17 * scale)
    ctx.fillStyle = light; ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1
    ctx.lineWidth = 3 * scale; ctx.strokeStyle = dark; ctx.stroke(); ctx.restore()
  }
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / 8) * Math.PI * 2 + 0.2)
    ctx.translate(0, -10 * scale); petal(ctx, 34 * scale, 11 * scale)
    ctx.fillStyle = light; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1
    ctx.lineWidth = 2.4 * scale; ctx.strokeStyle = dark; ctx.stroke(); ctx.restore()
  }
  ctx.beginPath(); ctx.arc(cx, cy, 7 * scale, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill()
  // 水波
  ctx.strokeStyle = dark; ctx.lineWidth = 2.4 * scale
  for (const dy of [42, 56]) {
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const x = cx - 70 * scale + (i / 60) * 140 * scale
      const y = cy + dy * scale + Math.sin(i / 5) * 4 * scale
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

// 松梅（枝干 + 松针 + 梅花）
function pinePlum(ctx: Ctx, cx: number, cy: number, scale: number, dark: string, light: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 3.4 * scale; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 64 * scale, cy + 52 * scale)
  ctx.quadraticCurveTo(cx - 10 * scale, cy + 10 * scale, cx + 52 * scale, cy - 34 * scale)
  ctx.stroke()
  // 松针扇
  for (let i = 0; i < 6; i++) {
    const t = i / 6
    const bx = cx - 64 * scale + t * 100 * scale
    const by = cy + 52 * scale - t * 70 * scale
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.22
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.lineTo(bx + Math.cos(a) * 24 * scale, by + Math.sin(a) * 24 * scale)
      ctx.lineWidth = 1.8 * scale
      ctx.stroke()
    }
  }
  // 梅花
  for (const [mx, my] of [
    [cx + 34, cy - 18],
    [cx - 20, cy - 8],
    [cx + 6, cy + 22],
  ]) {
    for (let p = 0; p < 5; p++) {
      ctx.save(); ctx.translate(mx * 1, my * 1); ctx.rotate((p / 5) * Math.PI * 2)
      ctx.translate(0, -6 * scale)
      ctx.beginPath(); ctx.arc(0, 0, 5 * scale, 0, Math.PI * 2)
      ctx.fillStyle = light; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1
      ctx.lineWidth = 1.6 * scale; ctx.strokeStyle = dark; ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath(); ctx.arc(mx, my, 3 * scale, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill()
  }
}

// 内壁：缠枝莲
function vineBand(ctx: Ctx, radius: number, humps: number, dark: string, light: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2.6
  ctx.beginPath()
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2
    const r = radius + Math.sin(a * humps) * 6
    const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
  }
  ctx.stroke()
  const marks = humps * 2
  for (let i = 0; i < marks; i++) {
    const a = (i / marks) * Math.PI * 2
    const r = radius + (i % 2 === 0 ? -10 : 10)
    const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2)
    if (i % 2 === 0) {
      for (let p = 0; p < 5; p++) {
        ctx.save(); ctx.rotate((p / 5) * Math.PI * 2); ctx.translate(0, -5)
        petal(ctx, 12, 6); ctx.fillStyle = light; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1
        ctx.lineWidth = 1.6; ctx.strokeStyle = dark; ctx.stroke(); ctx.restore()
      }
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2)
      ctx.fillStyle = light; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1
      ctx.lineWidth = 1.6; ctx.strokeStyle = dark; ctx.stroke()
    }
    ctx.restore()
  }
}

// 内壁：如意云
function cloudBand(ctx: Ctx, radius: number, count: number, dark: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2.4
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const x = C + Math.cos(a) * radius, y = C + Math.sin(a) * radius
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2)
    for (let k = 0; k < 3; k++) {
      ctx.beginPath()
      ctx.arc(-6 + k * 6, 0, 7, Math.PI * 0.2, Math.PI * 1.6)
      ctx.stroke()
    }
    ctx.restore()
  }
}

// 内壁：海水波
function waveBand(ctx: Ctx, radius: number, dark: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2.2
  for (let ring = 0; ring < 2; ring++) {
    const r = radius + ring * 10
    ctx.beginPath()
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2
      const rr = r + Math.sin(a * 18) * 4
      const x = C + Math.cos(a) * rr, y = C + Math.sin(a) * rr
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

// 口沿：回纹
function keyFret(ctx: Ctx, radius: number, units: number, dark: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2.4
  for (let i = 0; i < units; i++) {
    const a = (i / units) * Math.PI * 2
    ctx.save()
    ctx.translate(C + Math.cos(a) * radius, C + Math.sin(a) * radius)
    ctx.rotate(a + Math.PI / 2)
    ctx.beginPath(); ctx.rect(-5.5, -7, 11, 14)
    ctx.moveTo(-2, 3); ctx.lineTo(-2, -3); ctx.lineTo(2.5, -3); ctx.lineTo(2.5, 1); ctx.stroke()
    ctx.restore()
  }
}

// 口沿：弦纹
function stringLines(ctx: Ctx, radius: number, dark: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2
  for (const dr of [-6, 0, 6]) {
    ctx.beginPath(); ctx.arc(C, C, radius + dr, 0, Math.PI * 2); ctx.stroke()
  }
}

// 口沿：莲瓣边
function petalRim(ctx: Ctx, radius: number, count: number, dark: string) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    ctx.save()
    ctx.translate(C + Math.cos(a) * radius, C + Math.sin(a) * radius)
    ctx.rotate(a + Math.PI / 2)
    petal(ctx, 12, 7); ctx.stroke(); ctx.restore()
  }
}

type Style = { id: string; name: string; meaning: string; draw: (ctx: Ctx) => void }
const STYLES: Style[] = [
  {
    id: 'baoxiang', name: '宝相莲', meaning: '宝相花：吉祥圆满，常见于青花盘心的经典团花。',
    draw: (ctx) => { const d = COLORS[4], l = COLORS[1]; keyFret(ctx, R_OUT - 16, 26, d); vineBand(ctx, 172, 6, d, l); baoxiang(ctx, C, C, 1, d, l) },
  },
  {
    id: 'peony', name: '富贵牡丹', meaning: '牡丹：花开富贵，盘心折枝牡丹，寓意富足吉祥。',
    draw: (ctx) => { const d = COLORS[4], l = COLORS[1]; stringLines(ctx, R_OUT - 14, d); vineBand(ctx, 172, 7, d, l); peony(ctx, C, C, 1, d, l) },
  },
  {
    id: 'lotus', name: '清廉莲池', meaning: '莲花：出淤泥而不染，寓意清廉高洁；配水波与莲瓣口沿。',
    draw: (ctx) => { const d = COLORS[4], l = COLORS[1]; petalRim(ctx, R_OUT - 18, 40, d); waveBand(ctx, 172, d); lotus(ctx, C, C, 1, d, l) },
  },
  {
    id: 'pineplum', name: '松梅高洁', meaning: '松梅：岁寒不凋，寓意坚贞高洁；盘心松枝梅花，口沿回纹。',
    draw: (ctx) => { const d = COLORS[4], l = COLORS[1]; keyFret(ctx, R_OUT - 16, 26, d); cloudBand(ctx, 172, 10, d); pinePlum(ctx, C, C, 1, d, l) },
  },
]

// 缩略图和画稿共用纹样，预览固定朝向，不改动学习者的画布。
function PatternPreview({ pattern }: { pattern: Style }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.scale(ctx.canvas.width / SIZE, ctx.canvas.height / SIZE)
    ctx.fillStyle = '#fbf8f0'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.shadowColor = 'rgba(28, 58, 98, .5)'
    ctx.shadowBlur = 1.2
    pattern.draw(ctx)
    ctx.restore()
  }, [pattern])
  return <canvas ref={ref} width="180" height="180" className="bw-pattern" aria-hidden="true" />
}

function LayerMark({ layer }: { layer: Layer }) {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="16" cy="16" r="14" />
      <circle cx="16" cy="16" r="10" />
      <circle cx="16" cy="16" r="5" />
      {layer === 'center' ? <circle cx="16" cy="16" r="5" fill="currentColor" /> :
        <circle cx="16" cy="16" r={layer === 'inner' ? 7.5 : 12} strokeWidth={layer === 'inner' ? 5 : 4} />}
    </svg>
  )
}

export default function PaintGame({ onFinish }: { onFinish: (c: HTMLCanvasElement) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [layer, setLayer] = useState<Layer>('center')
  const [density, setDensity] = useState(3)
  const [painting, setPainting] = useState(false)
  const [strokes, setStrokes] = useState(0)
  const [guides, setGuides] = useState(true)
  const [styleId, setStyleId] = useState<string | null>(null)

  function baseline() {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.fillStyle = '#f2efe6'; ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.beginPath(); ctx.arc(C, C, R_OUT, 0, Math.PI * 2); ctx.fillStyle = '#fbf8f0'; ctx.fill()
    ctx.lineWidth = 2; ctx.strokeStyle = '#d9d2c2'; ctx.stroke()
    setStrokes(0); setStyleId(null)
  }

  useEffect(() => { baseline() }, [])

  function inLayer(r: number): boolean {
    if (layer === 'center') return r <= R_INNER_IN
    if (layer === 'inner') return r > R_INNER_IN && r <= R_RIM_IN
    return r > R_RIM_IN && r <= R_OUT
  }

  function paintAt(clientX: number, clientY: number) {
    const cv = ref.current
    if (!cv) return
    const rect = cv.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * SIZE
    const y = ((clientY - rect.top) / rect.height) * SIZE
    const r = Math.hypot(x - C, y - C)
    if (r > R_OUT || !inLayer(r)) return
    const ctx = cv.getContext('2d')!
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2)
    ctx.fillStyle = COLORS[density - 1]; ctx.globalAlpha = ALPHA[density - 1]; ctx.fill(); ctx.globalAlpha = 1
    setStrokes((s) => s + 1)
  }

  function applyStyle(style: Style) {
    const cv = ref.current
    if (!cv) return
    baseline()
    const ctx = cv.getContext('2d')!
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.save()
    ctx.translate(C, C)
    ctx.rotate(Math.random() * Math.PI * 2)
    ctx.translate(-C, -C)
    style.draw(ctx)
    ctx.restore()
    setStyleId(style.id)
  }
  function randomStyle() {
    const s = STYLES[Math.floor(Math.random() * STYLES.length)]
    applyStyle(s)
  }
  const current = STYLES.find((s) => s.id === styleId)
  const active = LAYERS.find((l) => l.id === layer)!

  return (
    <section className="bw-studio" aria-label="绘青花玩法" data-testid="bw-paint">
      <div className="bw-controls">
        <h2>画笔分区</h2>
        <div className="bw-layers" role="group" aria-label="画笔分区">
          {LAYERS.map((l) => (
            <button key={l.id} className="lz-zone" aria-pressed={layer === l.id} onClick={() => setLayer(l.id)}>
              <LayerMark layer={l.id} />{l.name}
            </button>
          ))}
        </div>
        <div className="bw-density">
          <label htmlFor="bw-density">分水浓淡</label>
          <input
            id="bw-density" type="range" min={1} max={5} step={1} value={density}
            aria-valuetext={`第 ${density} 档，共 5 档`} onChange={(e) => setDensity(Number(e.target.value))}
            style={{ backgroundImage: `linear-gradient(to right, ${COLORS.join(',')})` }}
          />
          <span className="bw-swatch" style={{ background: COLORS[density - 1] }} />
          <span className="mono">{density} / 5</span>
        </div>
        <div className="bw-pattern-heading">
          <h2>传统样式</h2>
          <button className="bw-tool" onClick={randomStyle}><Icon name="rotate" size={16} />随机样式</button>
        </div>
        <p className="lz-shape-hint">套用样式会重绘整盘，之后可继续手绘。</p>
        <div className="bw-patterns" role="group" aria-label="传统样式">
          {STYLES.map((s) => (
            <button key={s.id} className="lz-zone" aria-pressed={styleId === s.id} onClick={() => applyStyle(s)}>
              <PatternPreview pattern={s} />{s.name}
            </button>
          ))}
        </div>
        {current && <p className="bw-meaning" role="status">{current.meaning}</p>}
      </div>

      <div className="bw-paint-stage">
        <div className="bw-disc">
          <canvas
            ref={ref} width={SIZE} height={SIZE} className="bw-paint-canvas" data-testid="bw-paint-canvas" aria-label="青花瓷盘绘画区"
            onPointerDown={(e) => { setPainting(true); e.currentTarget.setPointerCapture(e.pointerId); paintAt(e.clientX, e.clientY) }}
            onPointerMove={(e) => { if (painting) paintAt(e.clientX, e.clientY) }}
            onPointerUp={() => setPainting(false)}
            onPointerCancel={() => setPainting(false)}
            onPointerLeave={() => setPainting(false)}
          />
          {guides && (
            <svg className="bw-paint-guide" viewBox="0 0 512 512" fill="none" strokeDasharray="5 5" aria-hidden="true">
              <circle cx={C} cy={C} r={R_INNER_IN} className={layer === 'rim' ? '' : 'active'} />
              <circle cx={C} cy={C} r={R_RIM_IN} className={layer === 'center' ? '' : 'active'} />
              {layer === 'rim' && <circle cx={C} cy={C} r={R_OUT - 1} className="active" />}
            </svg>
          )}
        </div>
        <div className="bw-canvas-tools">
          <span><Icon name="brush" size={17} />在{active.name}按住拖动，{active.hint}</span>
          <button className="bw-tool" aria-pressed={guides} onClick={() => setGuides(!guides)}>
            <Icon name={guides ? 'check' : 'target'} size={16} />分区线
          </button>
          <button className="bw-tool" onClick={baseline}><Icon name="rotate" size={16} />清空</button>
        </div>
      </div>

      <div className="bw-paint-actions">
        <span className="lz-shape-hint">{current && !strokes ? '已套用纹样' : `已落笔 ${strokes} 下`}</span>
        <button className="lz-primary" onClick={() => { const cv = ref.current; if (cv) onFinish(cv) }}>
          入窑烧成 · 看 3D 瓷盘 <Icon name="arrow" size={17} />
        </button>
      </div>
    </section>
  )
}
