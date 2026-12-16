import { useId, useState } from 'react'
import { boundary, sampleMargin, type UV } from './fieldwork'

// 只截取教学泥壁上清晰的部分。纹理、点选与现场取样共用同一条层界。
const edge = (x: number) => boundary(0.12 + 0.72 * x)
const sand = Array.from({ length: 81 }, (_, i) => (i * 5) + ',' + (160 * edge(i / 80))).join(' ')
const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function SectionReview() {
  const id = useId()
  const [step, setStep] = useState<'edge' | 'sample' | 'done'>('edge')
  const [cursor, setCursor] = useState<UV>()
  const [feedback, setFeedback] = useState('')
  function pick(point: UV) {
    setCursor(point)
    const gap = point.v - edge(point.u)
    if (step === 'edge') {
      if (Math.abs(gap) > 0.08) {
        setFeedback(gap > 0 ? '这里已经有许多砂粒。沿颗粒向上找。' : '这里的细泥还很均匀。向下找成片出现的砂粒。')
        return
      }
      setStep('sample')
      setFeedback('找到了。沿着砂粒连续出现的上缘，可以追踪两层的交界。')
    } else if (Math.abs(gap) < sampleMargin) {
      setFeedback('管口贴着交界，可能混入两层泥。向上移到细泥层内。')
    } else if (gap > 0) {
      setFeedback('这里属于含砂的下层。向上移，找到颗粒细密均匀的位置。')
    } else {
      setStep('done')
      setFeedback('这里在上层内部，管口避开了交界。还要标出取样孔、核对管签，让接收人能找到样品原来的层位。')
    }
  }
  return (
    <details className="nh-review">
      <summary>回看证据 · 选做　没有提示点，能找到层界和取样处吗？</summary>
      <div>
        <button
          className="nh-review-wall"
          aria-label="教学泥壁局部，点选位置"
          aria-describedby={id + '-tip'}
          disabled={step === 'done'}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            pick(e.detail ? {
              u: clamp((e.clientX - box.left) / box.width),
              v: clamp((e.clientY - box.top) / box.height),
            } : cursor ?? { u: 0.5, v: 0.5 })
          }}
          onKeyDown={(e) => {
            const moves: Record<string, [number, number]> = {
              ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05],
            }
            const move = moves[e.key]
            if (!move) return
            e.preventDefault()
            setCursor({ u: clamp((cursor?.u ?? 0.5) + move[0]), v: clamp((cursor?.v ?? 0.5) + move[1]) })
          }}
        >
          <svg viewBox="0 0 400 160" aria-hidden="true">
            <defs>
              <pattern id={id} width="29" height="23" patternUnits="userSpaceOnUse">
                <ellipse cx="6" cy="6" rx="3.2" ry="2.3" fill="#72634d" />
                <circle cx="23" cy="8" r="1.7" fill="#f2deb9" />
                <ellipse cx="17" cy="16" rx="4.1" ry="2.9" fill="#917850" />
                <circle cx="5" cy="19" r="2.2" fill="#f7e0ae" />
                <circle cx="13" cy="3" r="1.3" fill="#b5986e" />
                <circle cx="26" cy="18" r="1.8" fill="#625b4a" />
              </pattern>
            </defs>
            <rect width="400" height="160" fill="#cdb998" />
            <polygon points={sand + ' 400,160 0,160'} fill={'url(#' + id + ')'} />
          </svg>
          {cursor && <i style={{ left: (cursor.u * 100) + '%', top: (cursor.v * 100) + '%' }} />}
        </button>
        <div aria-live="polite">
          <h3>{step === 'edge' ? '① 点出砂粒开始连续出现的上缘。'
            : step === 'sample' ? '② 再点一处能单独取到上层细泥的位置。' : '层界和取样位置都找到了'}</h3>
          {feedback && <p>{feedback}</p>}
          <small id={id + '-tip'}>教学示意。点图作答，或用方向键移动、回车确认。练习不会改动潜水案卷。</small>
          {step === 'done' && (
            <button className="nh-small" onClick={() => {
              setStep('edge')
              setCursor(undefined)
              setFeedback('')
            }}>再试一次</button>
          )}
        </div>
      </div>
    </details>
  )
}
