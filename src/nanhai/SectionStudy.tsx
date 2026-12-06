import { useEffect, useRef, useState } from 'react'
import { drawFind } from './scene'

const steps = [
  ['舱内装货', '木隔板之间码放着成摞的瓷器。'],
  ['海泥淤积', '船沉后，泥沙逐渐覆过船货。网坠也能进入松软的淤泥。'],
  ['水下调查', '现代调查器具接触船体，留下了比木板晚得多的痕迹。'],
]
export function SectionStudy() {
  const [step, setStep] = useState(0),
    ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const w = 560,
      h = 146
    ctx.clearRect(0, 0, w, h)
    const water = ctx.createLinearGradient(0, 0, 0, h)
    water.addColorStop(0, '#c6d8ce')
    water.addColorStop(1, '#839d8c')
    ctx.fillStyle = water
    ctx.fillRect(0, 0, w, h)
    function deposit(y: number, amplitude: number, color: string) {
      if (!ctx) return
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 4)
        ctx.lineTo(x, y + amplitude * Math.sin(x * 0.015) + 3 * Math.cos(x * 0.038))
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
    deposit(123, 5, '#837b64')
    ctx.beginPath()
    ctx.moveTo(73, 67)
    ctx.quadraticCurveTo(123, 138, 208, 133)
    ctx.lineTo(348, 133)
    ctx.quadraticCurveTo(445, 130, 486, 63)
    ctx.strokeStyle = '#453f32'
    ctx.lineWidth = 12
    ctx.stroke()
    for (const x of [172, 245, 331, 391]) drawFind(ctx, 'bowls', x, 105 - Math.abs(280 - x) * 0.08, 0.48)
    if (step >= 1) {
      deposit(72, 8, '#726a53ce')
      deposit(49, 5, '#aaa187bb')
      drawFind(ctx, 'weight', 388, 60, 0.19)
    }
    if (step === 2) {
      ctx.save()
      ctx.translate(101, 61)
      ctx.rotate(-0.47)
      drawFind(ctx, 'pin', 0, 0, 0.42)
      ctx.restore()
    }
  }, [step])
  return (
    <section className="nh-chart nh-section-study">
      <header>
        <h2>沉船形成剖面</h2>
        <small>教学示意</small>
      </header>
      <canvas ref={ref} width={560} height={146} role="img" aria-label={steps[step].join('，')} />
      <label>
        <b>{steps[step][0]}</b>
        <input
          type="range"
          aria-label="推演沉船形成过程"
          min={0}
          max={2}
          value={step}
          onChange={(e) => setStep(Number(e.target.value))}
        />
      </label>
      <p>{steps[step][1]}</p>
    </section>
  )
}
