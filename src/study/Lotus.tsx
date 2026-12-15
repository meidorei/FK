import { useRef, useState, type PointerEvent } from 'react'
import { Icon } from '../icons'
import { aligned, layers, rotate, type ActivityProps } from './rules'

const degrees = 45 / 8
const radii = [37.5, 29, 16.5]

export function Lotus({ book, change }: ActivityProps) {
  const [selected, setSelected] = useState(0)
  const [preview, setPreview] = useState(false)
  const [offset, setOffset] = useState(0)
  const drag = useRef<{ id: number; last: number; total: number; layer: number } | null>(null)
  function position(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2
    return { angle: Math.atan2(y, x) * 180 / Math.PI, r: Math.hypot(x, y) * 100 / box.width }
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (preview || !e.isPrimary || e.button !== 0) return
    const { angle, r } = position(e)
    if (r > radii[0]) return
    const layer = r <= radii[2] ? 2 : r <= radii[1] ? 1 : 0
    drag.current = { id: e.pointerId, last: angle, total: 0, layer }
    setSelected(layer)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const { angle } = position(e)
    d.total += ((angle - d.last + 540) % 360) - 180
    d.last = angle
    setOffset(d.total)
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const n = Math.round(d.total / degrees)
    if (n && e.type === 'pointerup') change(b => rotate(b, d.layer, n))
    drag.current = null
    setOffset(0)
  }
  const turn = (n: number) => { if (!preview) change(b => rotate(b, selected, n)) }
  return <>
    <section className="field-art lotus-stage" aria-label="藻井复原台">
      <div className="lotus" role="group" aria-label="拖动圈层或按左右方向键旋转" tabIndex={0}
        onPointerDown={start} onPointerMove={move} onPointerCancel={end} onPointerUp={end}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            turn(e.key === 'ArrowLeft' ? -1 : 1)
          }
        }}>
        <img src="./cases/dunhuang/lotus.webp" alt="方井中央的八瓣莲花" draggable={false}/>
        {!preview && radii.map((r, i) => <img key={i} src="./cases/dunhuang/lotus.webp" alt="" draggable={false}
          style={{ clipPath: 'circle(' + r + '%)', transform: 'rotate(' + (book.turns[i] * degrees + (i === selected ? offset : 0)) + 'deg)' }}/>)}
        {!preview && !book.turns.every(aligned) && <span className="active-ring" style={{ inset: (50-radii[selected]) + '%' }}/>}
      </div>
      <div className="study-tools">
        <span>{preview ? '参考图 · 仅供比对' : '沿圆周拖动花瓣'}</span>
        <button aria-pressed={preview} onClick={() => setPreview(!preview)}><Icon name="compare" size={16}/>{preview ? '返回复原' : '查看参考图'}</button>
      </div>
    </section>
    <aside className="field-panel">
      <div className="step-line">选择圈层 <b>{book.turns.filter(aligned).length} / 3</b></div>
      <p>找到金色虚线边缘，转动圈内的花瓣，让两侧的线条连起来。</p>
      <div className="layer-picks">{layers.map((name, i) =>
        <button key={i} disabled={preview} aria-pressed={selected === i} onClick={() => setSelected(i)}>
          <span className={'ring-symbol ring-' + i}/>{name}
          <small className={aligned(book.turns[i]) ? 'solved' : ''}>{aligned(book.turns[i]) ? '已对齐' : '待接合'}</small>
        </button>)}</div>
      <div className="step-line">微调{layers[selected]} <b>1 格 = 5.625°</b></div>
      <div className="spin-tools">
        <button className="study-action" disabled={preview} onClick={() => turn(-1)}><Icon name="rotate"/>左转一格</button>
        <button className="study-action" disabled={preview} onClick={() => turn(1)}><Icon name="rotate" style={{transform:'scaleX(-1)'}}/>右转一格</button>
      </div>
      <p role="status">{preview ? '正在比对完整纹样。返回复原后可以继续旋转。' : book.turns.every(aligned) ?
        '花瓣已经连成一体，看看有哪些纹样反复出现。' : aligned(book.turns[selected]) ? '这一圈已对齐，请选择下一处接缝。' : '观察朱红色花瓣边缘，试着让金线向花心延伸。'}</p>
    </aside>
  </>
}
