import { useId, useState } from 'react'
import './evidenceQuestion.css'

type Answer = { label: string; reason: string; correct?: boolean }

// 自测只用于回看证据。切换答案、退回案卷都不会写进田野记录。
export function EvidenceQuestion({ question, options }: { question: string; options: Answer[] }) {
  const title = useId()
  const [answer, setAnswer] = useState<number>()
  const picked = answer === undefined ? null : options[answer]
  return (
    <section className="evidence-question" aria-labelledby={title}>
      <small>回看证据 · 选做</small>
      <h3 id={title}>{question}</h3>
      <div className="evidence-options">
        {options.map((option, i) => (
          <button key={option.label} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>
            {option.label}
          </button>
        ))}
      </div>
      <div className="evidence-reason" aria-live="polite">
        {picked && <><strong>{picked.correct ? '有依据。' : '再想一想。'}</strong>{picked.reason}</>}
      </div>
    </section>
  )
}
