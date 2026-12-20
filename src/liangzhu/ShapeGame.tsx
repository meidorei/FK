import { useState } from 'react'
import { zones } from './data'

export default function ShapeGame({ onZone, description }: { onZone: (id: number) => void; description: string }) {
  const [seen, setSeen] = useState<number[]>([])
  const done = seen.length >= zones.length

  function pick(id: number) {
    if (!seen.includes(id)) setSeen((s) => [...s, id])
    onZone(id)
  }
  function reset() {
    setSeen([])
  }

  return (
    <section className="lz-shape" aria-label="形制观察玩法" data-testid="shape-game">
      <div className="lz-craft-head">
        <div>
          <span className="lz-kicker">玩法 B</span>
          <h2>形制观察</h2>
          <p className="lz-sub">点选部位，玉璧会转到相应角度。看过的部位会打勾。</p>
        </div>
        <span className="lz-shape-progress" role="status">已认识 {seen.length} / {zones.length}</span>
      </div>

      {done ? (
        <div className="lz-shape-done" data-testid="shape-done">
          <h3>完成 · 你认识了玉璧的各个部位</h3>
          <p>好肉、外缘、孔沿、背面、厚缘、穿孔、包浆、沁色——你都看过了。可以拖动玉璧对照观察。</p>
          <button className="lz-outline" onClick={reset}>重新观察</button>
        </div>
      ) : (
        <>
          <div className="lz-shape-zone-grid">
            {zones.map((z) => {
              const isSeen = seen.includes(z.id)
              return (
                <button
                  key={z.id}
                  className={'lz-shape-zone' + (isSeen ? ' seen' : '')}
                  aria-pressed={isSeen}
                  onClick={() => pick(z.id)}
                >
                  {isSeen ? '✓ ' : ''}
                  {z.name}
                </button>
              )
            })}
          </div>
          {seen.length > 0 && <p className="lz-shape-detail">{description}</p>}
        </>
      )}
    </section>
  )
}