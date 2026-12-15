import { useRef, useState } from 'react'
import { inOrder, slips, swap, type ActivityProps } from './rules'

export function Slips({ book, change, pending }: ActivityProps) {
  const [picked, setPicked] = useState<number | null>(null)
  const [tip, setTip] = useState('')
  const [over, setOver] = useState(-1)
  const origin = useRef<{ x: number; y: number; slot: number; id: number } | null>(null)
  const moved = useRef(false)
  function exchange(from: number, to: number) {
    setPicked(null)
    setTip('')
    if (from !== to) change(old => swap(old, from, to))
  }
  function check() {
    if (!inOrder(book)) {
      const i = book.order.findIndex((v, k) => v !== k)
      setTip(i === 0 ? '最右边要先放月初的库存记录。' : '从右数第 ' + (i + 1) + ' 枚的日期对不上，再看看。')
      return
    }
    setPicked(null)
    setTip('')
    change(b => inOrder(b) ? { ...b, bound: true } : b)
  }
  const item = picked === null ? null : slips[book.order[picked]]
  const slotAt = (x: number, y: number) => Number(document.elementFromPoint(x, y)?.closest('[data-slot]')?.getAttribute('data-slot') ?? -1)
  return <>
    <section className="field-art slip-stage" aria-label="木简编联台">
      <div className="slip-line">
        {book.order.map((id, slot) => {
          const [name, text] = slips[id]
          const restored = book.balance === 30 && id === 4
          const writing = restored ? text.replace('□', '卅') : text
          // Keep the slot fixed under the pointer while the two inscriptions exchange places.
          return <button key={slot} disabled={pending} className={'slip' + (over === slot ? ' target' : '')} aria-pressed={slot === picked}
            data-slot={slot} aria-label={name + '简 ' + writing} onPointerDown={e => {
              if (e.button !== 0 || !e.isPrimary || book.bound) return
              moved.current = false
              origin.current = { x: e.clientX, y: e.clientY, slot, id: e.pointerId }
              e.currentTarget.setPointerCapture(e.pointerId)
            }} onPointerMove={e => {
              const p = origin.current
              if (!p || p.id !== e.pointerId) return
              if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7) {
                moved.current = true
                setOver(slotAt(e.clientX, e.clientY))
                setPicked(slot)
              }
            }} onPointerUp={e => {
              if (origin.current?.id !== e.pointerId) return
              const to = slotAt(e.clientX, e.clientY)
              if (moved.current && to >= 0) exchange(origin.current.slot, to)
              setOver(-1)
              origin.current = null
            }} onPointerCancel={() => { origin.current = null; setOver(-1); moved.current = false }}
            onClick={e => {
              if (e.detail && moved.current) { moved.current = false; return }
              if (slot === picked) setPicked(null)
              else if (picked === null || book.bound) setPicked(slot)
              else exchange(picked, slot)
            }}>
            <img src={'./cases/juyan/strip' + id + '.webp'} alt="" draggable={false}/>
            <span className="ink-text">{Array.from(writing).map((char, i) =>
              <span className={id === 4 && i === 4 ? 'restored' : ''} key={i}>{char}</span>)}</span>
            <span className="slip-name">{name}简</span>
          </button>
        })}
        {book.bound && <><div className="rope"/><div className="rope lower"/></>}
      </div>
      <div className="study-tools"><span>{book.bound ? '已编联 · 点简查看释文' : '拖动或依次点选两枚木简互换'}</span><span>末　←　起</span></div>
    </section>
    <aside className="field-panel">
      <div className="step-line">01　编联散简 <b>{book.bound ? '已编联' : '共五枚'}</b></div>
      <p>月初在最右，月末在最左。对照日期，把出入账排成一册。</p>
      <div className="slip-note" aria-live="polite">
        <b>{item ? item[0] + '简 · 释文' : '读简提示'}</b>
        <p>{item ? (book.balance === 30 && item === slips[4] ? '月末，余粟三十石。' : item[2]) : '点击一枚木简查看释文。「卅」读作 sà，表示三十。'}</p>
      </div>
      {!book.bound && <button className="study-action" disabled={pending} onClick={check}>核对简序并编联</button>}
      {tip && <p role="status">{tip}</p>}
      <div className="step-line">02　补写残字 <b>{book.balance === 30 ? '已补写' : '月末结余'}</b></div>
      <p>{book.bound ? '算一算，最后一枚简上的「□」应当补哪个字？' : '编联后，按出入记录推算余粟。'}</p>
      <div className="options">{[20, 30, 40].map((value, i) => <button key={value} className="study-action"
        aria-pressed={book.balance === value} disabled={pending || !book.bound || book.balance === 30}
        onClick={() => change(b => ({ ...b, balance: value }))}>{'廿卅卌'[i]} · {value}</button>)}</div>
      {book.balance > 0 && <p role="status">{book.balance === 30 ? '月初与月末相等，入仓和两次出仓正好抵消。' : '再核一遍。入粟加上，出粟和又出粟都要减去。'}</p>}
    </aside>
  </>
}
