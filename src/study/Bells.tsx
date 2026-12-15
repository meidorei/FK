import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { bells, frequencies, melody, noteName, strike, type ActivityProps } from './rules'

// A short attack and differently decaying partials create a bell-like strike locally.
function ring(audio: AudioContext, hz: number) {
  const now = audio.currentTime
  for (const [ratio, gain, length] of [[1, .16, 2.5], [2.01, .07, 1.4], [2.74, .046, .8], [4.18, .028, .5], [6.2, .012, .18]]) {
    const osc = audio.createOscillator(), amp = audio.createGain()
    osc.frequency.value = hz * ratio
    amp.gain.setValueAtTime(.0001, now)
    amp.gain.exponentialRampToValueAtTime(gain, now + .008)
    amp.gain.exponentialRampToValueAtTime(.0001, now + length)
    osc.connect(amp).connect(audio.destination)
    osc.start(now)
    osc.stop(now + length + .02)
  }
}

export function Bells({ book, change }: ActivityProps) {
  const [active, setActive] = useState(-1)
  const [pulse, setPulse] = useState(0)
  const [silent, setSilent] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [miss, setMiss] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const timers = useRef<number[]>([])
  const ready = book.heard.length === 6
  function stop() {
    timers.current.forEach(timer => window.clearTimeout(timer))
    timers.current = []
  }
  useEffect(() => () => { stop(); void audio.current?.close() }, [])
  function sound(note: number) {
    setActive(note)
    setPulse(n => n + 1)
    try {
      const context = audio.current ??= new AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => setSilent(true))
      ring(context, frequencies[note])
    } catch {
      setSilent(true)
    }
  }
  function play(notes: number[]) {
    stop()
    setPlaying(true)
    notes.forEach((note, i) => {
      if (!i) sound(note)
      else timers.current.push(window.setTimeout(() => sound(note), i * 700))
    })
    timers.current.push(window.setTimeout(() => { setActive(-1); setPlaying(false) }, notes.length * 700))
  }
  function hit(note: number) {
    stop()
    setPlaying(false)
    sound(note)
    setMiss(ready && book.matched < 4 && melody[book.matched] !== note)
    change(b => strike(b, note))
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') ||
          (e.target as HTMLElement)?.matches('input, textarea, select, [contenteditable]')) return
      if (/^[1-6]$/.test(e.key)) hit(Number(e.key) - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return <>
    <section className="field-art bell-stage" aria-label="三口编钟">
      <div className="beam" />
      <div className="bell-rack">
        {bells.map((name, i) => <div key={name} className="bell-slot">
          <div className="bell-hanger" />
          <div className={'bell-object' + (Math.floor(active / 2) === i ? ' ringing' : '')}>
            <img src="./cases/bianzhong/bell.webp" alt="" draggable={false}/>
            {['正鼓', '侧鼓'].map((part, j) => {
              const n = i * 2 + j
              return <button key={part} aria-label={name + '钟' + part} title={name + '钟' + part + ' · 数字键 ' + (n + 1)}
                className={'hit hit-' + j + (book.heard.includes(n) ? ' heard' : '') + (active === n ? ' sounding' : '')}
                onClick={() => hit(n)}><span>{n + 1}</span>{active === n && <i key={pulse} aria-hidden="true"/>}</button>
            })}
          </div>
          <div className="bell-tag">{name}钟</div>
        </div>)}
      </div>
      <div className="study-tools">
        <span>○ 正鼓　◇ 侧鼓</span>
        <button onClick={() => play(book.recent)} disabled={!book.recent.length || playing}><Icon name="play" size={16}/>回听敲击</button>
      </div>
    </section>
    <aside className="field-panel">
      <div className="step-line">01　测音记录 <b>{book.heard.length} / 6</b></div>
      <p>点击钟身的数字，试敲同一口钟的两个位置。</p>
      <table className="tones">
        <thead><tr><th>钟位</th><th>正鼓 Hz</th><th>侧鼓 Hz</th></tr></thead>
        <tbody>{bells.map((name, i) => <tr key={name}><th>{name}</th>{[2*i, 2*i+1].map(n =>
          <td key={n} className={active === n ? 'audible' : ''}>{book.heard.includes(n) ? frequencies[n].toFixed(2) : '—'}</td>)}</tr>)}</tbody>
      </table>
      <div className="step-line">02　复奏短句 <b>{book.matched} / 4</b></div>
      <div className="tune">{melody.map((n, i) =>
        <span key={i} className={book.matched > i ? 'solved' : ready && book.matched === i ? 'next' : ''}>{noteName(n)}</span>)}</div>
      <p role="status">{playing ? '播放中，跟着亮起的钟位辨认音高。' : !ready ? '测完六处后，按上面的顺序敲击。' :
        book.matched === 4 ? '四个音均已复奏，可以自由演奏。' : (miss ? '再试一次。' : '') + '下一音敲' + noteName(melody[book.matched]) + '鼓，数字键 ' + (melody[book.matched]+1) + '。'}</p>
      {silent && <p>声音不可用，可观察频率和亮起的钟位。</p>}
      <button className="study-action" onClick={() => play(melody)} disabled={playing}><Icon name="play"/>听示范</button>
    </aside>
  </>
}
