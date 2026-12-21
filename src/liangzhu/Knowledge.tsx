import { useEffect, useMemo, useState } from 'react'
import type { ArtifactId } from '../caseCatalog'
import { Icon } from '../icons'
import { scrollToSection } from '../ui'
import { ArtifactHeading } from './ArtifactHeading'
import { validateKnowledge, type KnowledgeData } from './knowledgeTypes'

const BASE = import.meta.env.BASE_URL

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function Knowledge({ caseId = 'liangzhu' }: { caseId?: ArtifactId }) {
  const [data, setData] = useState<KnowledgeData | null>(null)
  const [err, setErr] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [seed, setSeed] = useState(0)
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({})
  const [imgTry, setImgTry] = useState<Record<string, number>>({})

  useEffect(() => {
    setData(null)
    setErr('')
    setAnswers({})
    setSubmitted(false)
    setImgErr({})
    setImgTry({})
    const controller = new AbortController()
    fetch(`${BASE}cases/${caseId}/knowledge.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw Error('知识数据加载失败')
        return r.json()
      })
      .then((d: unknown) => {
        if (validateKnowledge(d)) setData(d)
        else setErr('知识数据格式不正确')
      })
      .catch(() => {
        if (!controller.signal.aborted) setErr('知识数据加载失败')
      })
    return () => controller.abort()
  }, [caseId, attempt])

  const shown = useMemo(() => {
    if (!data) return []
    void seed
    return data.quiz.map((q) => ({ ...q, options: shuffle(q.options) }))
  }, [data, seed])

  function submit() {
    setSubmitted(true)
  }
  function reset() {
    setAnswers({})
    setSubmitted(false)
    setSeed((s) => s + 1)
  }

  const score = shown.filter((q) => answers[q.id] === q.correct).length

  return (
    <main className="wrap lz-main">
      <ArtifactHeading id={caseId} title="文物知识">
        {data && <button onClick={() => {
          scrollToSection('artifact-quiz')
          document.getElementById('artifact-quiz')?.focus({ preventScroll: true })
        }}><Icon name="down" size={17} />知识小测 · {shown.length} 题</button>}
      </ArtifactHeading>

      {!data && !err && <p role="status">正在读取知识卡和小测…</p>}
      {err && (
        <div className="lz-warning" role="alert">
          <span>{err}</span>
          <button className="lz-outline" onClick={() => setAttempt(attempt + 1)}>重新读取</button>
        </div>
      )}

      {data && (
        <>
          <section className="lz-cards" aria-label="知识卡">
            {data.cards.map((c) => (
              <article className="lz-card" key={c.id}>
                {c.image &&
                  (imgErr[c.id] ? (
                    <button
                      type="button"
                      className="lz-card-img lz-card-img-err"
                      title="图片暂不可用，点击重试"
                      onClick={() => {
                        setImgErr((e) => ({ ...e, [c.id]: false }))
                        setImgTry((t) => ({ ...t, [c.id]: (t[c.id] || 0) + 1 }))
                      }}
                    >
                      图片暂不可用，点击重试
                    </button>
                  ) : (
                    <div className="lz-card-art">
                      <img
                        className="lz-card-img"
                        key={imgTry[c.id] || 0}
                        src={`${BASE}cases/${caseId}/${c.image}${imgTry[c.id] ? `?retry=${imgTry[c.id]}` : ''}`}
                        alt=""
                        onError={() => setImgErr((e) => ({ ...e, [c.id]: true }))}
                      />
                    </div>
                  ))}
                <span className="lz-card-theme">{c.theme}</span>
                <h2>{c.title}</h2>
                <p>{c.body}</p>
                <small>来源：{c.sourceRef}</small>
              </article>
            ))}
          </section>

          <section id="artifact-quiz" className="lz-quiz" tabIndex={-1} aria-label="知识小测">
            <div className="lz-quiz-head">
              <div>
                <h2>知识小测（{shown.length} 题）</h2>
                <p className="lz-sub">每题选一项。提交后可查看解析，重做时选项会重新排序。</p>
              </div>
              {submitted && (
                <span className="lz-score">
                  得分 {score} / {shown.length}
                </span>
              )}
            </div>
            {shown.map((q, i) => {
              const chosen = answers[q.id]
              const isRight = chosen === q.correct
              return (
                <div className="lz-q" key={q.id}>
                  <p className="lz-q-title">
                    {i + 1}. {q.q}
                  </p>
                  <div className="lz-q-opts">
                    {q.options.map((o) => {
                      const state = !submitted
                        ? chosen === o.id
                          ? ' chosen'
                          : ''
                        : o.id === q.correct
                          ? ' right'
                          : chosen === o.id
                            ? ' wrong'
                            : ''
                      return (
                        <label key={o.id} className={'lz-q-opt' + state}>
                          <input
                            type="radio"
                            name={caseId + '-' + q.id}
                            checked={chosen === o.id}
                            disabled={submitted}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                          />
                          {o.label}
                        </label>
                      )
                    })}
                  </div>
                  {submitted && (
                    <p className={'lz-q-explain' + (isRight ? ' ok' : ' bad')}>
                      {isRight ? '✓ 正确。' : '✗ 再想想。'} {q.explain}
                    </p>
                  )}
                </div>
              )
            })}
            <div className="lz-quiz-actions">
              {!submitted ? (
                <button className="lz-primary" onClick={submit} disabled={Object.keys(answers).length < shown.length}>
                  提交（已答 {Object.keys(answers).length}/{shown.length}）
                </button>
              ) : (
                <button className="lz-outline" onClick={reset}>
                  重做（选项会重新打乱）
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  )
}